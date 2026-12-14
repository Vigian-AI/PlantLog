export type JournalActivity =
  | 'siram'
  | 'pupuk'
  | 'repotting'
  | 'perawatan'
  | 'panen'
  | 'stok';

export type JournalEntry = {
  id: string;
  tanaman_id?: string;
  nama_tanaman?: string;
  penulis_id?: string;
  judul: string;
  catatan: string;
  aktivitas: JournalActivity;
  foto_url?: string;
  dicatat_pada: string;
};

export type UpsertJournalPayload = {
  tanaman_id?: string;
  nama_tanaman?: string;
  judul: string;
  catatan: string;
  aktivitas: JournalActivity;
  foto_url?: string;
  update_foto_tanaman?: boolean;
};
