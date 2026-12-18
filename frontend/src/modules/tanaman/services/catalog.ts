import { useSyncExternalStore } from 'react';
import { api, apiRequest, getApiUrl, isApiNetworkError } from '../../../core/api/client';
import { compressImage, uploadMedia } from '../../media';
import { previewPlants } from '../data/previewPlants';
import type { CreatePlantPayload, Plant, PlantCategory } from '../types';

let localCatalog: Plant[] = [...previewPlants];
const catalogListeners = new Set<() => void>();

function emitCatalogChange() {
  for (const listener of catalogListeners) {
    listener();
  }
}

export function getLocalCatalog(): Plant[] {
  return localCatalog;
}

export function useLocalCatalog(): Plant[] {
  return useSyncExternalStore(
    (listener) => {
      catalogListeners.add(listener);
      return () => catalogListeners.delete(listener);
    },
    getLocalCatalog,
    getLocalCatalog,
  );
}
export async function fetchCatalog(
  _apiUrl: string,
  search: string,
  signal: AbortSignal,
  penjualId?: string,
  options?: {
    kategori?: PlantCategory;
    sort?: string;
    page?: number;
    limit?: number;
  },
): Promise<Plant[]> {
  const data = await api.get<Plant[]>('/tanaman', {
    signal,
    skipAuth: true,
    query: {
      search,
      penjual_id: penjualId,
      kategori: options?.kategori,
      sort: options?.sort,
      page: options?.page ?? 1,
      limit: options?.limit ?? 50,
    },
  });

  if (!Array.isArray(data)) {
    throw new Error('Format data katalog dari server tidak valid.');
  }
  return data;
}

export async function resolveUploadedPhotos(uris: string[]): Promise<string[]> {
  const clean = Array.from(new Set(uris.map((u) => u.trim()).filter(Boolean)));
  if (!getApiUrl() || clean.length === 0) {
    return clean;
  }
  const uploaded: string[] = [];
  for (const uri of clean) {
    if (uri.startsWith('http://') || uri.startsWith('https://')) {
      uploaded.push(uri);
      continue;
    }
    const compressed = await compressImage({ uri });
    const result = await uploadMedia(compressed, 'foto-tanaman');
    uploaded.push(result.url);
  }
  return uploaded;
}

export function getPlantPhotos(plant: Pick<Plant, 'foto_tanaman' | 'galeri_foto'>): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const url of [plant.foto_tanaman, ...(plant.galeri_foto ?? [])]) {
    const clean = url?.trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      list.push(clean);
    }
  }
  return list;
}

export function updatePlantPhotos(plantId: string, photos: string[]): Plant | null {
  const clean = Array.from(new Set(photos.map((u) => u.trim()).filter(Boolean)));
  let updated: Plant | null = null;
  localCatalog = localCatalog.map((item) => {
    if (item.id === plantId) {
      updated = {
        ...item,
        foto_tanaman: clean[0],
        galeri_foto: clean,
      };
      return updated;
    }
    return item;
  });
  if (updated) {
    emitCatalogChange();
  }
  return updated;
}

export async function createPlant(
  payload: CreatePlantPayload,
  token?: string,
): Promise<Plant> {
  const galeri = Array.from(
    new Set([payload.foto_tanaman, ...(payload.galeri_foto ?? [])].map((u) => u?.trim() ?? '').filter(Boolean)),
  );
  const coverPhoto = galeri[0] || undefined;

  const createLocal = () => {
    const newPlant: Plant = {
      id: `plant-local-${Date.now()}`,
      nama_tanaman: payload.nama_tanaman,
      harga: payload.harga,
      stok_pot: payload.stok_pot,
      kategori: payload.kategori ?? 'daun_hias',
      tingkat_kesulitan: payload.tingkat_kesulitan,
      berat_gram: payload.berat_gram,
      kebutuhan_cahaya: payload.kebutuhan_cahaya,
      frekuensi_siram_hari: payload.frekuensi_siram_hari,
      foto_tanaman: coverPhoto,
      galeri_foto: galeri,
      deskripsi: payload.deskripsi,
      kode_spesimen: payload.kode_spesimen,
    };
    localCatalog = [newPlant, ...localCatalog];
    emitCatalogChange();
    return newPlant;
  };

  if (!getApiUrl()) {
    return createLocal();
  }
  try {
    const response = await apiRequest<Plant | Plant[]>('/tanaman', {
      method: 'POST',
      body: { ...payload, foto_tanaman: coverPhoto, galeri_foto: galeri },
      token,
    });
    const created = Array.isArray(response) ? response[0] : response;
    const merged: Plant = { ...created, galeri_foto: created?.galeri_foto?.length ? created.galeri_foto : galeri };
    localCatalog = [merged, ...localCatalog];
    emitCatalogChange();
    return merged;
  } catch (err) {
    if (isApiNetworkError(err)) {
      return createLocal();
    }
    throw err;
  }
}

export async function updatePlant(
  id: string,
  patch: Partial<CreatePlantPayload>,
  token?: string,
): Promise<Plant> {
  const applyLocal = (): Plant => {
    let updated: Plant | null = null;
    localCatalog = localCatalog.map((item) => {
      if (item.id === id) {
        updated = { ...item, ...patch };
        return updated;
      }
      return item;
    });
    if (!updated) {
      throw new Error('Produk tidak ditemukan.');
    }
    emitCatalogChange();
    return updated;
  };

  if (!getApiUrl()) {
    return applyLocal();
  }
  try {
    const response = await apiRequest<Plant | Plant[]>(`/tanaman/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: patch,
      token,
    });
    const updated = Array.isArray(response) ? response[0] : response;
    localCatalog = localCatalog.map((item) =>
      item.id === id ? { ...item, ...updated } : item,
    );
    emitCatalogChange();
    return updated;
  } catch (err) {
    if (isApiNetworkError(err)) {
      return applyLocal();
    }
    throw err;
  }
}

export async function deletePlant(id: string, token?: string): Promise<void> {
  const removeLocal = () => {
    localCatalog = localCatalog.filter((item) => item.id !== id);
    emitCatalogChange();
  };

  if (!getApiUrl()) {
    removeLocal();
    return;
  }
  try {
    await apiRequest<unknown>(`/tanaman/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      token,
    });
    removeLocal();
  } catch (err) {
    if (isApiNetworkError(err)) {
      removeLocal();
      return;
    }
    throw err;
  }
}
