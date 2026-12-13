export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'expired';

export type Payment = {
  id: string;
  pesanan_id: string;
  gateway: string;
  referensi: string;
  metode?: string;
  status: PaymentStatus;
  jumlah: number;
  payment_url?: string;
  dibayar_pada?: string;
  created_at?: string;
};
