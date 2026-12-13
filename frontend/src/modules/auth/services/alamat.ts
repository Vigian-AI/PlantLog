import { api } from '../../../core/api';
import type { Alamat, AlamatPayload } from '../types';

export async function fetchAlamatList(params?: { is_toko?: boolean }): Promise<Alamat[]> {
  return api.get<Alamat[]>('/alamat', {
    query:
      params?.is_toko !== undefined ? { is_toko: String(params.is_toko) } : undefined,
  });
}

export async function fetchAlamatById(id: string): Promise<Alamat> {
  return api.get<Alamat>(`/alamat/${encodeURIComponent(id)}`);
}

export async function createAlamat(payload: AlamatPayload): Promise<Alamat> {
  return api.post<Alamat>('/alamat', payload);
}

export async function updateAlamat(id: string, payload: AlamatPayload): Promise<Alamat> {
  return api.put<Alamat>(`/alamat/${encodeURIComponent(id)}`, payload);
}

export async function deleteAlamat(id: string): Promise<{ deleted: boolean }> {
  return api.delete<{ deleted: boolean }>(`/alamat/${encodeURIComponent(id)}`);
}
