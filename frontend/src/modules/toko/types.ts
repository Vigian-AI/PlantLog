export type StoreProfile = {
  id?: string;
  pemilik_id?: string;
  nama_toko: string;
  foto_toko?: string;
  alamat_toko: string;
  no_hp: string;
  jam_buka: string;
  rekening_bank: string;
  qris_info: string;
  aktif_ambil_sendiri: boolean;
  catatan_pickup: string;
  kurir_aktif?: string[];
  packing_aktif?: string[];
  estimasi_proses?: string;
  updated_at?: string;
};

export type UpdateStorePayload = Omit<StoreProfile, 'id' | 'pemilik_id' | 'updated_at'>;
