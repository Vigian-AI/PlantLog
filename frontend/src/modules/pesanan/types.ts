export type OrderStatus =
  | 'menunggu_bayar'
  | 'dibayar'
  | 'diproses'
  | 'dikirim'
  | 'selesai'
  | 'dibatalkan'
  | 'kedaluwarsa';

export type PackingOption = 'standar' | 'kardus' | 'kayu';

export type PaymentMethod = 'tunai' | 'tf' | 'qris';

export type OrderItem = {
  id?: string;
  pesanan_id?: string;
  tanaman_id?: string;
  nama_tanaman: string;
  foto_tanaman?: string;
  harga: number;
  jumlah: number;
};

export type ShippingAddressSnapshot = {
  label: string;
  penerima: string;
  no_hp: string;
  alamat_lengkap: string;
  kode_pos?: string;
  area_id?: string;
  latitude?: number | null;
  longitude?: number | null;
};

export type Order = {
  id: string;
  kode: string;
  pembeli_id: string;
  penjual_id?: string;
  nama_toko?: string;
  status: OrderStatus;
  subtotal: number;
  biaya_packing: number;
  ongkir: number;
  fee_platform?: number;
  total: number;
  alamat_kirim: ShippingAddressSnapshot;
  kurir?: string;
  layanan?: string;
  estimasi_hari?: string;
  opsi_packing?: PackingOption;
  no_resi?: string;
  expires_at: string;
  created_at: string;
  items?: OrderItem[];
};

export type CheckoutPayload = {
  items: { tanaman_id: string; jumlah: number }[];
  alamat_kirim: ShippingAddressSnapshot;
  kurir: string;
  layanan: string;
  estimasi_hari: string;
  opsi_packing: PackingOption;
  ongkir: number;
  metode_pembayaran?: PaymentMethod;
};

export type CheckoutResult = {
  pesanan: Order;
  payment_url: string;
  referensi: string;
};

export type WarrantyClaim = {
  id: string;
  pesanan_id: string;
  catatan: string;
  foto_bukti: string;
  status: string;
  created_at: string;
};

export type TrackingEvent = {
  waktu: string;
  keterangan: string;
  lokasi?: string;
};

export type OrderTracking = {
  kurir?: string;
  no_resi?: string;
  status?: string;
  riwayat?: TrackingEvent[];
};
