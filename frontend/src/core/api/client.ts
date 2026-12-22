import { isSupabaseConfigured, supabase } from '../supabase';

const DEFAULT_TIMEOUT_MS = 15_000;

export class ApiNetworkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApiNetworkError';
  }
}

export function isApiNetworkError(err: unknown): boolean {
  return (
    err instanceof ApiNetworkError ||
    (err instanceof ApiError && (err.code === 'NETWORK_ERROR' || err.code === 'TIMEOUT'))
  );
}

export type ApiEnvelope<T, M = unknown> = {
  data: T;
  meta: M | null;
  error:
    | {
        message?: string;
        code?: string;
        fields?: Record<string, string>;
      }
    | string
    | null;
};

export class ApiError extends Error {
  status: number;
  code?: string;
  fields?: Record<string, string>;

  constructor(
    message: string,
    status: number,
    options?: { code?: string; fields?: Record<string, string> },
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = options?.code;
    this.fields = options?.fields;
  }
}

type TokenProvider = () => Promise<string | null> | string | null;

let customTokenProvider: TokenProvider | null = null;
let unauthorizedHandler: (() => void) | null = null;
let inFlightRefresh: Promise<string | null> | null = null;

export function setAuthTokenProvider(provider: TokenProvider | null) {
  customTokenProvider = provider;
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export function getApiBaseUrl(): string {
  return (process.env.EXPO_PUBLIC_API_URL?.trim() ?? '').replace(/\/+$/, '');
}

export function isApiConfigured(): boolean {
  return getApiBaseUrl().length > 0;
}

async function resolveAccessToken(explicitToken?: string): Promise<string | null> {
  if (explicitToken && explicitToken.trim()) {
    return explicitToken.trim();
  }
  if (customTokenProvider) {
    const provided = await customTokenProvider();
    if (provided && provided.trim()) {
      return provided.trim();
    }
  }
  if (!isSupabaseConfigured) {
    return null;
  }
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

async function refreshAccessToken(): Promise<string | null> {
  if (!isSupabaseConfigured) {
    return null;
  }
  if (inFlightRefresh) {
    return inFlightRefresh;
  }
  inFlightRefresh = (async () => {
    try {
      const { data: current } = await supabase.auth.getSession();
      if (!current.session?.refresh_token) {
        return current.session?.access_token ?? null;
      }
      const { data, error } = await supabase.auth.refreshSession();
      if (error || !data.session?.access_token) {
        return null;
      }
      return data.session.access_token;
    } catch {
      return null;
    } finally {
      inFlightRefresh = null;
    }
  })();
  return inFlightRefresh;
}

export type RequestOptions = {
  signal?: AbortSignal;
  timeoutMs?: number;
  headers?: Record<string, string>;
  skipAuth?: boolean;
  token?: string;
  query?: Record<string, string | number | boolean | undefined | null>;
};

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    throw new ApiError(
      'EXPO_PUBLIC_API_URL belum diatur. Periksa berkas .env aplikasi.',
      0,
      { code: 'API_NOT_CONFIGURED' },
    );
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${baseUrl}${normalizedPath}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

async function sendHttpRequest(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  url: string,
  headers: Record<string, string>,
  requestBody: BodyInit | undefined,
  options: RequestOptions,
): Promise<Response> {
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onCallerAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) {
      clearTimeout(timer);
      controller.abort();
    } else {
      options.signal.addEventListener('abort', onCallerAbort, { once: true });
    }
  }

  try {
    return await fetch(url, {
      method,
      headers,
      body: requestBody,
      signal: controller.signal,
    });
  } catch (err) {
    if (timedOut) {
      throw new ApiError(
        'Permintaan ke server melebihi batas waktu. Periksa koneksi lalu coba lagi.',
        408,
        { code: 'TIMEOUT' },
      );
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw err;
    }
    const detail = err instanceof Error ? err.message : String(err);
    let targetHost = url;
    try {
      targetHost = new URL(url).origin;
    } catch {
      // Gunakan URL mentah jika gagal parse
    }
    throw new ApiError(
      `Tidak dapat terhubung ke server PlantLog (${targetHost}). ${detail}`,
      0,
      { code: 'NETWORK_ERROR' },
    );
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', onCallerAbort);
  }
}

async function executeRequest<T, M = unknown>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
  options: RequestOptions = {},
): Promise<ApiEnvelope<T, M>> {
  const url = buildUrl(path, options.query);
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...options.headers,
  };

  let usedToken: string | null = null;
  if (!options.skipAuth) {
    usedToken = await resolveAccessToken(options.token);
    if (usedToken) {
      headers.Authorization = `Bearer ${usedToken}`;
    }
  }

  let requestBody: BodyInit | undefined;
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined) {
    if (isFormData) {
      requestBody = body;
    } else {
      headers['Content-Type'] = 'application/json';
      requestBody = JSON.stringify(body);
    }
  }

  let response = await sendHttpRequest(method, url, headers, requestBody, options);

  // If the server returned 401 on an authenticated request, try refreshing the
  // Supabase session once and retry before treating it as unauthorized.
  if (response.status === 401 && !options.skipAuth) {
    const refreshedToken = await refreshAccessToken();
    if (refreshedToken && refreshedToken !== usedToken) {
      const retryHeaders = {
        ...headers,
        Authorization: `Bearer ${refreshedToken}`,
      };
      response = await sendHttpRequest(method, url, retryHeaders, requestBody, options);
      usedToken = refreshedToken;
    }
  }

  let payload: ApiEnvelope<T, M> | null = null;
  try {
    payload = (await response.json()) as ApiEnvelope<T, M>;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    if (response.status === 401 && !options.skipAuth && usedToken && unauthorizedHandler) {
      unauthorizedHandler();
    }

    const errField = payload?.error;
    const message =
      typeof errField === 'string'
        ? errField
        : errField?.message ?? `Permintaan gagal dengan kode ${response.status}.`;
    const code = typeof errField === 'object' && errField !== null ? errField.code : undefined;
    const fields =
      typeof errField === 'object' && errField !== null ? errField.fields : undefined;

    throw new ApiError(message, response.status, { code, fields });
  }

  if (!payload || typeof payload !== 'object' || !('data' in payload)) {
    throw new ApiError('Respons server tidak sesuai format API PlantLog.', response.status);
  }

  return payload;
}

export const api = {
  async get<T>(path: string, options?: RequestOptions): Promise<T> {
    const res = await executeRequest<T>('GET', path, undefined, options);
    return res.data;
  },

  async getWithMeta<T, M = unknown>(path: string, options?: RequestOptions): Promise<ApiEnvelope<T, M>> {
    return executeRequest<T, M>('GET', path, undefined, options);
  },

  async post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    const res = await executeRequest<T>('POST', path, body, options);
    return res.data;
  },

  async put<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    const res = await executeRequest<T>('PUT', path, body, options);
    return res.data;
  },

  async patch<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    const res = await executeRequest<T>('PATCH', path, body, options);
    return res.data;
  },

  async delete<T = { deleted: boolean }>(path: string, options?: RequestOptions): Promise<T> {
    const res = await executeRequest<T>('DELETE', path, undefined, options);
    return res.data;
  },

  async upload<T>(path: string, formData: FormData, options?: RequestOptions): Promise<T> {
    const res = await executeRequest<T>('POST', path, formData, {
      timeoutMs: 30_000,
      ...options,
    });
    return res.data;
  },
};

export type ApiResponse<T> = ApiEnvelope<T, unknown>;

export function getApiUrl(): string {
  return getApiBaseUrl();
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    token?: string;
    skipAuth?: boolean;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const res = await executeRequest<T>(options.method ?? 'GET', path, options.body, {
    token: options.token,
    skipAuth: options.skipAuth,
    signal: options.signal,
  });
  return res.data;
}
