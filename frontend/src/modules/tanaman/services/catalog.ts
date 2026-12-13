import { api } from '../../../core/api';
import type { Plant } from '../types';

export async function fetchCatalog(
  _apiUrl: string,
  search: string,
  signal: AbortSignal,
): Promise<Plant[]> {
  const data = await api.get<Plant[]>('/tanaman', {
    signal,
    skipAuth: true,
    query: {
      search,
      page: 1,
      limit: 50,
    },
  });

  if (!Array.isArray(data)) {
    throw new Error('Format data katalog dari server tidak valid.');
  }
  return data;
}
