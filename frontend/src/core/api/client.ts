const DEFAULT_API_URL = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '') ?? '';

export class ApiNetworkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApiNetworkError';
  }
}

export function isApiNetworkError(err: unknown): boolean {
  return err instanceof ApiNetworkError;
}

export type ApiResponse<T> = {
  data: T;
  meta: unknown;
  error: { message?: string } | string | null;
};

export function getApiUrl(): string {
  return DEFAULT_API_URL;
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    token?: string;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  if (!DEFAULT_API_URL) {
    throw new ApiNetworkError('EXPO_PUBLIC_API_URL belum dikonfigurasi.');
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${DEFAULT_API_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Gagal terhubung ke server.';
    throw new ApiNetworkError(`Tidak dapat terhubung ke server (${reason}).`);
  }

  let payload: ApiResponse<T>;
  try {
    payload = (await response.json()) as ApiResponse<T>;
  } catch {
    throw new Error('Respons server bukan JSON yang valid.');
  }

  if (!response.ok) {
    const message =
      typeof payload.error === 'string'
        ? payload.error
        : payload.error?.message ?? `Permintaan gagal (HTTP ${response.status}).`;
    throw new Error(message);
  }

  return payload.data;
}
