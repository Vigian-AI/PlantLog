import { useSyncExternalStore } from 'react';
import { ApiError, api, apiRequest, getApiUrl } from '../../../core/api/client';
import { compressImage, uploadMedia } from '../../media';
import type { CreatePlantPayload, Plant, PlantCategory } from '../types';

let localCatalog: Plant[] = [];
let catalogVersion = 0;
const catalogListeners = new Set<() => void>();

function emitCatalogChange(bumpVersion = false) {
  if (bumpVersion) {
    catalogVersion += 1;
  }
  for (const listener of catalogListeners) {
    listener();
  }
}

export function getLocalCatalog(): Plant[] {
  return localCatalog;
}

export function getCatalogVersion(): number {
  return catalogVersion;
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

export function useCatalogVersion(): number {
  return useSyncExternalStore(
    (listener) => {
      catalogListeners.add(listener);
      return () => catalogListeners.delete(listener);
    },
    getCatalogVersion,
    getCatalogVersion,
  );
}

function upsertPlantInCache(plant: Plant, prepend = false) {
  if (!plant?.id) return;
  const exists = localCatalog.some((item) => item.id === plant.id);
  if (exists) {
    localCatalog = localCatalog.map((item) => (item.id === plant.id ? { ...item, ...plant } : item));
  } else {
    localCatalog = prepend ? [plant, ...localCatalog] : [...localCatalog, plant];
  }
}

function mergePlantsIntoCache(plants: Plant[], replaceAll = false) {
  if (replaceAll) {
    localCatalog = [...plants];
    emitCatalogChange(false);
    return;
  }
  for (const plant of plants) {
    upsertPlantInCache(plant);
  }
  emitCatalogChange(false);
}

function unwrapSinglePlant(raw: Plant | Plant[]): Plant {
  if (Array.isArray(raw)) {
    const first = raw[0];
    if (!first) {
      throw new Error('Server tidak mengembalikan data produk.');
    }
    return first;
  }
  return raw;
}

export async function fetchCatalog(
  _apiUrl: string,
  search: string,
  signal?: AbortSignal,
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
  mergePlantsIntoCache(data, !search.trim() && !penjualId);
  return data;
}

export async function fetchPlantById(
  id: string,
  signal?: AbortSignal,
): Promise<Plant | null> {
  if (!id.trim()) {
    return null;
  }
  if (!getApiUrl()) {
    return localCatalog.find((p) => p.id === id) ?? null;
  }
  try {
    const plant = await api.get<Plant>(`/tanaman/${encodeURIComponent(id)}`, {
      signal,
      skipAuth: true,
    });
    if (plant?.id) {
      upsertPlantInCache(plant);
      emitCatalogChange(false);
    }
    return plant ?? null;
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      return null;
    }
    throw err;
  }
}

export async function resolveUploadedPhotos(uris: string[]): Promise<string[]> {
  const clean = Array.from(new Set(uris.map((u) => u.trim()).filter(Boolean)));
  if (!getApiUrl() || clean.length === 0) {
    return clean;
  }
  const uploaded: string[] = [];
  for (const uri of clean) {
    if (/^https?:\/\//i.test(uri)) {
      uploaded.push(uri);
      continue;
    }
    let picked;
    try {
      picked = await compressImage({ uri });
    } catch {
      picked = {
        uri,
        width: 0,
        height: 0,
        mimeType: 'image/jpeg',
        fileName: `plantlog-${Date.now()}.jpg`,
      };
    }
    const result = await uploadMedia(picked, 'foto-tanaman');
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
    emitCatalogChange(true);
  }
  return updated;
}

export async function createPlant(
  payload: CreatePlantPayload,
  token?: string,
): Promise<Plant> {
  const galeri = Array.from(
    new Set(
      [payload.foto_tanaman, ...(payload.galeri_foto ?? [])]
        .map((u) => u?.trim() ?? '')
        .filter(Boolean),
    ),
  );
  const coverPhoto = galeri[0] || undefined;

  if (!getApiUrl()) {
    throw new Error('EXPO_PUBLIC_API_URL belum dikonfigurasi.');
  }

  const raw = await apiRequest<Plant | Plant[]>('/tanaman', {
    method: 'POST',
    body: {
      ...payload,
      foto_tanaman: coverPhoto,
      galeri_foto: galeri.length > 0 ? galeri : undefined,
    },
    token,
  });
  const created = unwrapSinglePlant(raw);
  const merged: Plant = {
    ...created,
    foto_tanaman: created.foto_tanaman ?? coverPhoto,
    galeri_foto:
      created.galeri_foto && created.galeri_foto.length > 0 ? created.galeri_foto : galeri,
  };
  upsertPlantInCache(merged, true);
  emitCatalogChange(true);
  return merged;
}

export async function updatePlant(
  id: string,
  patch: Partial<CreatePlantPayload>,
  token?: string,
): Promise<Plant> {
  if (!getApiUrl()) {
    throw new Error('EXPO_PUBLIC_API_URL belum dikonfigurasi.');
  }

  const raw = await apiRequest<Plant | Plant[]>(`/tanaman/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: patch,
    token,
  });
  const updated = unwrapSinglePlant(raw);
  upsertPlantInCache(updated);
  emitCatalogChange(true);
  return updated;
}

export async function deletePlant(id: string, token?: string): Promise<void> {
  if (!getApiUrl()) {
    throw new Error('EXPO_PUBLIC_API_URL belum dikonfigurasi.');
  }
  await apiRequest<unknown>(`/tanaman/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
  localCatalog = localCatalog.filter((item) => item.id !== id);
  emitCatalogChange(true);
}
