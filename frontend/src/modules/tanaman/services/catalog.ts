import { useSyncExternalStore } from 'react';
import { apiRequest, getApiUrl, isApiNetworkError } from '../../../core/api/client';
import { previewPlants } from '../data/previewPlants';
import type { CreatePlantPayload, Plant } from '../types';

type CatalogResponse = {
  data: Plant[];
  error: { message?: string } | string | null;
};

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
      tingkat_kesulitan: payload.tingkat_kesulitan,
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
    const { galeri_foto: _omitGallery, ...remoteBody } = payload;
    const created = await apiRequest<Plant>('/tanaman', {
      method: 'POST',
      body: { ...remoteBody, foto_tanaman: coverPhoto },
      token,
    });
    const merged: Plant = { ...created, galeri_foto: galeri };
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
    const { galeri_foto: _omit, ...remotePatch } = patch;
    const updated = await apiRequest<Plant>(`/tanaman/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: remotePatch,
      token,
    });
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
