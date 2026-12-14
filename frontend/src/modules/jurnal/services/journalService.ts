import { apiRequest, getApiUrl, isApiNetworkError } from '../../../core/api/client';
import { previewPlants } from '../../tanaman/data/previewPlants';
import { fetchCatalog, getLocalCatalog } from '../../tanaman/services/catalog';
import type { Plant } from '../../tanaman/types';
import type { JournalActivity, JournalEntry, UpsertJournalPayload } from '../types';

let localPlants: Plant[] = [...previewPlants];

let localEntries: JournalEntry[] = [
  {
    id: 'jurnal-preview-1',
    tanaman_id: previewPlants[0]?.id,
    nama_tanaman: previewPlants[0]?.nama_tanaman ?? 'Monstera Deliciosa',
    judul: 'Daun baru ke-4 mulai terbuka',
    catatan: 'Belahan daun sudah terlihat jelas, warna hijau cerah dan batang kokoh.',
    aktivitas: 'perawatan',
    foto_url: previewPlants[0]?.foto_tanaman,
    dicatat_pada: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
  },
  {
    id: 'jurnal-preview-2',
    tanaman_id: previewPlants[0]?.id,
    nama_tanaman: previewPlants[0]?.nama_tanaman ?? 'Monstera Deliciosa',
    judul: 'Pemupukan NPK & cek akar udara',
    catatan: 'Diberi pupuk cair dosis ringan 5 ml/liter. Akar udara diarahkan ke turus lumut.',
    aktivitas: 'pupuk',
    dicatat_pada: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: 'jurnal-preview-3',
    tanaman_id: previewPlants[0]?.id,
    nama_tanaman: previewPlants[0]?.nama_tanaman ?? 'Monstera Deliciosa',
    judul: 'Pindah ke pot terakota 22cm',
    catatan: 'Media tanam diganti dengan campuran andam, sekam bakar, dan cocopeat.',
    aktivitas: 'repotting',
    dicatat_pada: new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: 'jurnal-preview-4',
    tanaman_id: previewPlants[1]?.id,
    nama_tanaman: previewPlants[1]?.nama_tanaman ?? 'Calathea Orbifolia',
    judul: 'Penyiraman pagi & kabut daun',
    catatan: 'Media tanam lembap merata, tepi daun bebas kering. Siap dipajang di rak depan.',
    aktivitas: 'siram',
    foto_url: previewPlants[1]?.foto_tanaman,
    dicatat_pada: new Date(Date.now() - 26 * 3600 * 1000).toISOString(),
  },
  {
    id: 'jurnal-preview-5',
    tanaman_id: previewPlants[2]?.id,
    nama_tanaman: previewPlants[2]?.nama_tanaman ?? 'Ficus Lyrata',
    judul: 'Repotting ke pot terakota 25cm',
    catatan: 'Campuran sekam bakar, cocopeat, dan kompos 2:1:1 untuk drainase lebih baik.',
    aktivitas: 'repotting',
    foto_url: previewPlants[2]?.foto_tanaman,
    dicatat_pada: new Date(Date.now() - 72 * 3600 * 1000).toISOString(),
  },
];

async function withFallback<T>(remote: () => Promise<T>, fallback: () => T): Promise<T> {
  if (!getApiUrl()) {
    return fallback();
  }
  try {
    return await remote();
  } catch (err) {
    if (isApiNetworkError(err)) {
      return fallback();
    }
    throw err;
  }
}

export async function listMonitorablePlants(): Promise<Plant[]> {
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    return getLocalCatalog();
  }
  try {
    const controller = new AbortController();
    return await fetchCatalog(apiUrl, '', controller.signal);
  } catch {
    return getLocalCatalog();
  }
}

export async function listJournalEntries(
  options: { aktivitas?: JournalActivity | 'semua'; tanamanId?: string } = {},
  token?: string,
): Promise<JournalEntry[]> {
  const { aktivitas, tanamanId } = options;
  const params = new URLSearchParams();
  if (aktivitas && aktivitas !== 'semua') {
    params.set('aktivitas', aktivitas);
  }
  if (tanamanId) {
    params.set('tanaman_id', tanamanId);
  }
  const qs = params.toString();

  return withFallback(
    () => apiRequest<JournalEntry[]>(`/jurnal${qs ? `?${qs}` : ''}`, { method: 'GET', token }),
    () =>
      localEntries.filter((item) => {
        if (aktivitas && aktivitas !== 'semua' && item.aktivitas !== aktivitas) {
          return false;
        }
        if (tanamanId && item.tanaman_id !== tanamanId) {
          return false;
        }
        return true;
      }),
  );
}

export async function createJournalEntry(
  payload: UpsertJournalPayload,
  token?: string,
): Promise<JournalEntry> {
  return withFallback(
    () =>
      apiRequest<JournalEntry>('/jurnal', {
        method: 'POST',
        body: payload,
        token,
      }),
    () => {
      const entry: JournalEntry = {
        id: `jurnal-local-${Date.now()}`,
        ...payload,
        dicatat_pada: new Date().toISOString(),
      };
      localEntries = [entry, ...localEntries];
      if (payload.update_foto_tanaman && payload.tanaman_id && payload.foto_url) {
        localPlants = localPlants.map((p) =>
          p.id === payload.tanaman_id ? { ...p, foto_tanaman: payload.foto_url } : p,
        );
      }
      return entry;
    },
  );
}

export async function updateJournalEntry(
  id: string,
  payload: UpsertJournalPayload,
  token?: string,
): Promise<JournalEntry> {
  return withFallback(
    () =>
      apiRequest<JournalEntry>(`/jurnal/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: payload,
        token,
      }),
    () => {
      let updated: JournalEntry | null = null;
      localEntries = localEntries.map((item) => {
        if (item.id === id) {
          updated = { ...item, ...payload };
          return updated;
        }
        return item;
      });
      if (!updated) {
        throw new Error('Catatan jurnal tidak ditemukan.');
      }
      return updated;
    },
  );
}

export async function deleteJournalEntry(id: string, token?: string): Promise<void> {
  await withFallback(
    () =>
      apiRequest<{ deleted: boolean }>(`/jurnal/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        token,
      }),
    () => {
      localEntries = localEntries.filter((item) => item.id !== id);
      return { deleted: true };
    },
  );
}
