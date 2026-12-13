import { apiRequest } from '../../../core/api/client';
import type { Payment } from '../types';

export async function fetchPaymentStatus(pesananId: string, token?: string): Promise<Payment> {
  return apiRequest<Payment>(`/pembayaran/${encodeURIComponent(pesananId)}`, {
    method: 'GET',
    token,
  });
}
