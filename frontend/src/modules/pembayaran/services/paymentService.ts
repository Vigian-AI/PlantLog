import { apiRequest, getApiUrl, isApiNetworkError } from '../../../core/api/client';
import { getPreviewPayment } from '../../pesanan/services/previewStore';
import type { Payment } from '../types';

export async function fetchPaymentStatus(pesananId: string, token?: string): Promise<Payment> {
  if (!getApiUrl()) {
    return getPreviewPayment(pesananId);
  }
  try {
    return await apiRequest<Payment>(`/pembayaran/${encodeURIComponent(pesananId)}`, {
      method: 'GET',
      token,
    });
  } catch (err) {
    if (isApiNetworkError(err)) {
      return getPreviewPayment(pesananId);
    }
    throw err;
  }
}
