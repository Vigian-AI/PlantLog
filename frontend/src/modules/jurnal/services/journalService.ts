import { apiRequest, getApiUrl } from '../../../core/api/client';
import { fetchCatalog } from '../../tanaman/services/catalog';
import type { Plant } from '../../tanaman/types';
import type { JournalActivity, JournalEntry, UpsertJournalPayload } from '../types';

export async function listMonitorablePlants(penjualId?: string): Promise<Plant[]> {
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    return [];
  }
  const controller = new AbortController();
  return fetchCatalog(apiUrl, '', controller.signal, penjualId);
}

export async function listJournalEntries(
  options: { aktivitas?: JournalActivity | 'semua'; tanamanId?: string } = {},
): Promise<JournalEntry[]> {
  if (!getApiUrl()) {
    return [];
  }
  const { aktivitas, tanamanId } = options;
  const params = new URLSearchParams();
  if (aktivitas && aktivitas !== 'semua') {
    params.set('aktivitas', aktivitas);
  }
  if (tanamanId) {
    params.set('tanaman_id', tanamanId);
  }
  const qs = params.toString();

  const rows = await apiRequest<JournalEntry[]>(`/jurnal${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    skipAuth: true,
  });
  return Array.isArray(rows) ? rows : [];
}

export async function createJournalEntry(
  payload: UpsertJournalPayload,
  token?: string,
): Promise<JournalEntry> {
  if (!getApiUrl()) {
    throw new Error('EXPO_PUBLIC_API_URL belum dikonfigurasi.');
  }
  return apiRequest<JournalEntry>('/jurnal', {
    method: 'POST',
    body: payload,
    token,
  });
}

export async function updateJournalEntry(
  id: string,
  payload: UpsertJournalPayload,
  token?: string,
): Promise<JournalEntry> {
  if (!getApiUrl()) {
    throw new Error('EXPO_PUBLIC_API_URL belum dikonfigurasi.');
  }
  return apiRequest<JournalEntry>(`/jurnal/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: payload,
    token,
  });
}

export async function deleteJournalEntry(id: string, token?: string): Promise<void> {
  if (!getApiUrl()) {
    throw new Error('EXPO_PUBLIC_API_URL belum dikonfigurasi.');
  }
  await apiRequest<{ deleted: boolean }>(`/jurnal/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
}
