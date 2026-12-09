import type { Plant } from '../types';

type CatalogResponse = {
  data: Plant[];
  error: { message?: string } | string | null;
};

export async function fetchCatalog(
  apiUrl: string,
  search: string,
  signal: AbortSignal,
): Promise<Plant[]> {
  const query = new URLSearchParams({ search, page: '1', limit: '50' });
  const response = await fetch(`${apiUrl.replace(/\/+$/, '')}/tanaman?${query}`, {
    signal,
    headers: { Accept: 'application/json' },
  });

  let payload: CatalogResponse;
  try {
    payload = (await response.json()) as CatalogResponse;
  } catch {
    throw new Error('Respons katalog dari server bukan JSON yang valid.');
  }

  if (!response.ok) {
    const message =
      typeof payload.error === 'string'
        ? payload.error
        : payload.error?.message ?? 'Katalog gagal dimuat.';
    throw new Error(message);
  }
  if (!Array.isArray(payload.data)) {
    throw new Error('Format data katalog dari server tidak valid.');
  }
  return payload.data;
}
