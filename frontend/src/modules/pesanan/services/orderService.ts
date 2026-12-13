import { apiRequest } from '../../../core/api/client';
import type { CheckoutPayload, CheckoutResult, Order, WarrantyClaim } from '../types';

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
