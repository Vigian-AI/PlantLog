import { ApiError, apiRequest, getApiUrl, isApiNetworkError } from '../../../core/api/client';
import { isSupabaseConfigured, supabase } from '../../../core/supabase';
import type { StoreProfile, UpdateStorePayload } from '../types';

let localStoreProfile: StoreProfile = {
  nama_toko: 'PlantLog Nursery',
  alamat_toko: 'Jl. Cempaka No. 14',
  no_hp: '0812-3456-7890',
  jam_buka: '08:00 - 17:00 WIB',
  rekening_bank: 'BCA 1234567890 a.n. PlantLog Nursery',
  qris_info: 'PlantLog Nursery QRIS',
  aktif_ambil_sendiri: true,
  catatan_pickup: 'Tunjukkan kode pesanan saat mengambil tanaman di kasir.',
  kurir_aktif: ['jne', 'sicepat', 'jnt'],
  packing_aktif: ['standar', 'kardus', 'kayu'],
  estimasi_proses: '1-2 hari kerja',
};

export async function getStoreProfile(token?: string): Promise<StoreProfile> {
  if (!getApiUrl()) {
    return { ...localStoreProfile };
  }
  try {
    return await apiRequest<StoreProfile>('/toko', { method: 'GET', token, skipAuth: true });
  } catch (err) {
    if (isApiNetworkError(err)) {
      return { ...localStoreProfile };
    }
    throw err;
  }
}

export async function getMyStoreProfile(
  token?: string,
  userId?: string,
): Promise<StoreProfile | null> {
  if (!getApiUrl()) {
    return null;
  }
  try {
    return await apiRequest<StoreProfile>('/toko/saya', { method: 'GET', token });
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      return null;
    }
    if (isApiNetworkError(err) && isSupabaseConfigured && userId) {
      const { data } = await supabase
        .from('toko_profil')
        .select('*')
        .eq('pemilik_id', userId)
        .maybeSingle();
      if (data) {
        return data as StoreProfile;
      }
      return null;
    }
    throw err;
  }
}

export async function updateStoreProfile(
  payload: UpdateStorePayload,
  token?: string,
): Promise<StoreProfile> {
  if (!getApiUrl()) {
    localStoreProfile = {
      ...localStoreProfile,
      ...payload,
      updated_at: new Date().toISOString(),
    };
    return { ...localStoreProfile };
  }
  return await apiRequest<StoreProfile>('/toko', {
    method: 'PUT',
    body: payload,
    token,
  });
}

export async function getPublicStoreProfile(pemilikId: string): Promise<StoreProfile> {
  if (!getApiUrl()) {
    return { ...localStoreProfile, pemilik_id: pemilikId };
  }
  try {
    return await apiRequest<StoreProfile>(`/toko/${encodeURIComponent(pemilikId)}`, {
      method: 'GET',
      skipAuth: true,
    });
  } catch (err) {
    if (isApiNetworkError(err)) {
      return { ...localStoreProfile, pemilik_id: pemilikId };
    }
    throw err;
  }
}

export async function searchStores(search: string): Promise<StoreProfile[]> {
  const q = search.trim();
  if (!getApiUrl()) {
    return [];
  }
  try {
    const query = q ? `?search=${encodeURIComponent(q)}` : '';
    return await apiRequest<StoreProfile[]>(`/toko/daftar${query}`, {
      method: 'GET',
      skipAuth: true,
    });
  } catch (err) {
    if (isApiNetworkError(err)) {
      return [];
    }
    throw err;
  }
}

export async function openStore(
  payload: UpdateStorePayload,
  token?: string,
): Promise<StoreProfile> {
  if (!getApiUrl()) {
    localStoreProfile = {
      ...localStoreProfile,
      ...payload,
      updated_at: new Date().toISOString(),
    };
    return { ...localStoreProfile };
  }
  return await apiRequest<StoreProfile>('/toko/buka', {
    method: 'POST',
    body: payload,
    token,
  });
}

export type StorePayout = {
  id: string;
  pemilik_id?: string;
  jumlah: number;
  tujuan_rekening: string;
  created_at: string;
};

export async function listStorePayouts(token?: string): Promise<StorePayout[]> {
  if (!getApiUrl() || !token) {
    return [];
  }
  return await apiRequest<StorePayout[]>('/toko/penarikan', {
    method: 'GET',
    token,
  });
}

export async function withdrawStoreBalance(
  payload: { jumlah: number; tujuan_rekening: string },
  token?: string,
): Promise<StorePayout> {
  return await apiRequest<StorePayout>('/toko/penarikan', {
    method: 'POST',
    body: payload,
    token,
  });
}
