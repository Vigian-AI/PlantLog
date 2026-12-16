import { apiRequest, getApiUrl, isApiNetworkError } from '../../../core/api/client';
import { isSupabaseConfigured, supabase } from '../../../core/supabase';
import { asyncStorageAdapter } from '../../../core/supabase/storage';
import type { CheckoutPayload, CheckoutResult, Order, OrderTracking, WarrantyClaim } from '../types';
import {
  confirmPreviewPayment,
  createPreviewOrder,
  getPreviewOrder,
  listPreviewOrders,
  updatePreviewOrder,
} from './previewStore';

async function withPreviewFallback<T>(remote: () => Promise<T>, fallback: () => T): Promise<T> {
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

export async function createOrder(payload: CheckoutPayload, token?: string): Promise<CheckoutResult> {
  const hasLocalOnlyItem = payload.items.some(
    (item) =>
      item.tanaman_id.startsWith('preview-') || item.tanaman_id.startsWith('plant-local-'),
  );
  if (hasLocalOnlyItem || !getApiUrl()) {
    return createPreviewOrder(payload);
  }
  try {
    return await apiRequest<CheckoutResult>('/pesanan', {
      method: 'POST',
      body: payload,
      token,
    });
  } catch (err) {
    if (isApiNetworkError(err)) {
      return createPreviewOrder(payload);
    }
    throw err;
  }
}

export function listOrders(scope: 'pembeli' | 'toko' = 'pembeli', token?: string): Promise<Order[]> {
  const query = scope === 'toko' ? '?scope=toko' : '';
  return withPreviewFallback(
    () => apiRequest<Order[]>(`/pesanan${query}`, { method: 'GET', token }),
    () => listPreviewOrders(),
  );
}

export function getOrderDetail(id: string, token?: string): Promise<Order> {
  return withPreviewFallback(
    () => apiRequest<Order>(`/pesanan/${encodeURIComponent(id)}`, { method: 'GET', token }),
    () => getPreviewOrder(id),
  );
}

export function cancelOrder(id: string, token?: string): Promise<{ status: string }> {
  return withPreviewFallback(
    () =>
      apiRequest<{ status: string }>(`/pesanan/${encodeURIComponent(id)}/batal`, {
        method: 'POST',
        token,
      }),
    () => {
      updatePreviewOrder(id, { status: 'dibatalkan' });
      return { status: 'dibatalkan' };
    },
  );
}

export function confirmOrderPayment(id: string, token?: string): Promise<Order> {
  return withPreviewFallback(
    () =>
      apiRequest<Order>(`/pesanan/${encodeURIComponent(id)}/konfirmasi-bayar`, {
        method: 'POST',
        token,
      }),
    () => confirmPreviewPayment(id),
  );
}

export function processOrder(id: string, token?: string): Promise<Order> {
  return withPreviewFallback(
    () =>
      apiRequest<Order>(`/pesanan/${encodeURIComponent(id)}/proses`, {
        method: 'PUT',
        token,
      }),
    () => updatePreviewOrder(id, { status: 'diproses' }),
  );
}

export function inputOrderResi(id: string, noResi: string, token?: string): Promise<Order> {
  return withPreviewFallback(
    () =>
      apiRequest<Order>(`/pesanan/${encodeURIComponent(id)}/resi`, {
        method: 'PUT',
        body: { no_resi: noResi },
        token,
      }),
    () => updatePreviewOrder(id, { status: 'dikirim', no_resi: noResi }),
  );
}

export function completeOrder(id: string, token?: string): Promise<Order> {
  return withPreviewFallback(
    () =>
      apiRequest<Order>(`/pesanan/${encodeURIComponent(id)}/selesai`, {
        method: 'POST',
        token,
      }),
    () => updatePreviewOrder(id, { status: 'selesai' }),
  );
}

const LOCAL_CLAIMS_KEY = 'plantlog_local_claims';

export async function listOrderClaims(orderId: string): Promise<WarrantyClaim[]> {
  if (
    isSupabaseConfigured &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId)
  ) {
    try {
      const { data, error } = await supabase
        .from('klaim_garansi')
        .select('id,pesanan_id,catatan,foto_bukti,status,created_at')
        .eq('pesanan_id', orderId)
        .order('created_at', { ascending: false });
      if (!error && Array.isArray(data)) {
        return data as WarrantyClaim[];
      }
    } catch {
      // Fallback ke lokal
    }
  }
  try {
    const raw = await asyncStorageAdapter.getItem(LOCAL_CLAIMS_KEY);
    const list = raw ? (JSON.parse(raw) as WarrantyClaim[]) : [];
    return list.filter((c) => c.pesanan_id === orderId);
  } catch {
    return [];
  }
}

export async function updateWarrantyClaimStatus(
  claimId: string,
  status: 'disetujui' | 'ditolak',
): Promise<void> {
  if (
    isSupabaseConfigured &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(claimId)
  ) {
    try {
      await supabase.from('klaim_garansi').update({ status }).eq('id', claimId);
    } catch {
      // Fallback ke lokal
    }
  }
  try {
    const raw = await asyncStorageAdapter.getItem(LOCAL_CLAIMS_KEY);
    const list = raw ? (JSON.parse(raw) as WarrantyClaim[]) : [];
    const updated = list.map((c) => (c.id === claimId ? { ...c, status } : c));
    await asyncStorageAdapter.setItem(LOCAL_CLAIMS_KEY, JSON.stringify(updated));
  } catch {
    // Abaikan
  }
}

export async function submitWarrantyClaim(
  id: string,
  payload: { catatan: string; foto_bukti: string },
  token?: string,
): Promise<WarrantyClaim> {
  const created = await withPreviewFallback(
    () =>
      apiRequest<WarrantyClaim>(`/pesanan/${encodeURIComponent(id)}/klaim`, {
        method: 'POST',
        body: payload,
        token,
      }),
    () => ({
      id: `klaim-${Date.now()}`,
      pesanan_id: id,
      catatan: payload.catatan,
      foto_bukti: payload.foto_bukti,
      status: 'diajukan',
      created_at: new Date().toISOString(),
    }),
  );
  try {
    const raw = await asyncStorageAdapter.getItem(LOCAL_CLAIMS_KEY);
    const list = raw ? (JSON.parse(raw) as WarrantyClaim[]) : [];
    await asyncStorageAdapter.setItem(LOCAL_CLAIMS_KEY, JSON.stringify([created, ...list]));
  } catch {
    // Abaikan
  }
  return created;
}

export type ShippingEstimatePayload = {
  origin_lat?: number | null;
  origin_lng?: number | null;
  dest_lat?: number | null;
  dest_lng?: number | null;
  weight_gram: number;
  kurir_aktif?: string[];
};

export type ShippingEstimateOption = {
  kurir: string;
  layanan: string;
  label: string;
  estimasi: string;
  ongkir: number;
  jarak_km: number;
  berat_gram: number;
};

function computeLocalEstimates(payload: ShippingEstimatePayload): ShippingEstimateOption[] {
  const specs = [
    { kurir: 'jne', layanan: 'REG', label: 'JNE Reguler', estimasi: '2-3 hari', base: 10000, perKm: 300, perKg: 6000 },
    { kurir: 'sicepat', layanan: 'BEST', label: 'SiCepat BEST', estimasi: '1-2 hari', base: 13000, perKm: 350, perKg: 7500 },
    { kurir: 'jnt', layanan: 'EZ', label: 'J&T Express', estimasi: '2-4 hari', base: 9000, perKm: 280, perKg: 5500 },
    { kurir: 'gosend', layanan: 'INSTANT', label: 'Instan / Same Day', estimasi: 'Hari ini', base: 15000, perKm: 1200, perKg: 2000 },
  ];
  const weightGram = payload.weight_gram > 0 ? payload.weight_gram : 500;
  const weightKg = Math.max(1, Math.ceil(weightGram / 1000));
  let distanceKm = 15;
  if (
    payload.origin_lat != null &&
    payload.origin_lng != null &&
    payload.dest_lat != null &&
    payload.dest_lng != null
  ) {
    const toRad = (d: number) => (d * Math.PI) / 180;
    const dLat = toRad(payload.dest_lat - payload.origin_lat);
    const dLon = toRad(payload.dest_lng - payload.origin_lng);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(payload.origin_lat)) *
        Math.cos(toRad(payload.dest_lat)) *
        Math.sin(dLon / 2) ** 2;
    distanceKm = Math.max(1, Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10);
  }
  const allowed = new Set((payload.kurir_aktif ?? []).map((k) => k.toLowerCase()));
  return specs
    .filter((s) => allowed.size === 0 || allowed.has(s.kurir))
    .map((s) => ({
      kurir: s.kurir,
      layanan: s.layanan,
      label: s.label,
      estimasi: s.estimasi,
      ongkir: Math.ceil((s.base + distanceKm * s.perKm + (weightKg - 1) * s.perKg) / 500) * 500,
      jarak_km: distanceKm,
      berat_gram: weightGram,
    }));
}

export function estimateShipping(
  payload: ShippingEstimatePayload,
  token?: string,
): Promise<ShippingEstimateOption[]> {
  return withPreviewFallback(
    () =>
      apiRequest<ShippingEstimateOption[]>('/ongkir/estimasi', {
        method: 'POST',
        body: payload,
        token,
      }),
    () => computeLocalEstimates(payload),
  );
}

export function trackOrder(id: string, token?: string): Promise<OrderTracking> {
  return apiRequest<OrderTracking>(`/pesanan/${encodeURIComponent(id)}/lacak`, {
    method: 'GET',
    token,
  });
}

export async function uploadClaimPhoto(
  uri: string,
  mimeType = 'image/jpeg',
  token?: string,
): Promise<string> {
  const baseUrl = getApiUrl();
  if (!baseUrl) {
    return uri;
  }

  const form = new FormData();
  const ext = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';
  form.append('file', {
    uri,
    name: `klaim-${Date.now()}.${ext}`,
    type: mimeType,
  } as unknown as Blob);
  form.append('bucket', 'foto-jurnal');

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${baseUrl}/media/upload`, {
    method: 'POST',
    headers,
    body: form,
  });
  if (!res.ok) {
    throw new Error(`Upload foto gagal (HTTP ${res.status}).`);
  }
  const payload = (await res.json()) as { data?: { url?: string } };
  if (!payload.data?.url) {
    throw new Error('URL foto tidak dikembalikan oleh server.');
  }
  return payload.data.url;
}
