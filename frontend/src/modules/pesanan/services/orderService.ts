import { apiRequest, getApiUrl } from '../../../core/api/client';
import type { CheckoutPayload, CheckoutResult, Order, OrderTracking, WarrantyClaim } from '../types';

export function createOrder(payload: CheckoutPayload, token?: string): Promise<CheckoutResult> {
  return apiRequest<CheckoutResult>('/pesanan', {
    method: 'POST',
    body: payload,
    token,
  });
}

export function listOrders(scope: 'pembeli' | 'toko' = 'pembeli', token?: string): Promise<Order[]> {
  const query = scope === 'toko' ? '?scope=toko' : '';
  return apiRequest<Order[]>(`/pesanan${query}`, { method: 'GET', token });
}

export function getOrderDetail(id: string, token?: string): Promise<Order> {
  return apiRequest<Order>(`/pesanan/${encodeURIComponent(id)}`, { method: 'GET', token });
}

export function cancelOrder(id: string, token?: string): Promise<{ status: string }> {
  return apiRequest<{ status: string }>(`/pesanan/${encodeURIComponent(id)}/batal`, {
    method: 'POST',
    token,
  });
}

export function processOrder(id: string, token?: string): Promise<Order> {
  return apiRequest<Order>(`/pesanan/${encodeURIComponent(id)}/proses`, {
    method: 'PUT',
    token,
  });
}

export function inputOrderResi(id: string, noResi: string, token?: string): Promise<Order> {
  return apiRequest<Order>(`/pesanan/${encodeURIComponent(id)}/resi`, {
    method: 'PUT',
    body: { no_resi: noResi },
    token,
  });
}

export function completeOrder(id: string, token?: string): Promise<Order> {
  return apiRequest<Order>(`/pesanan/${encodeURIComponent(id)}/selesai`, {
    method: 'POST',
    token,
  });
}

export function submitWarrantyClaim(
  id: string,
  payload: { catatan: string; foto_bukti: string },
  token?: string,
): Promise<WarrantyClaim> {
  return apiRequest<WarrantyClaim>(`/pesanan/${encodeURIComponent(id)}/klaim`, {
    method: 'POST',
    body: payload,
    token,
  });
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
