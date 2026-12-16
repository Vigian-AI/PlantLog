export type ChatConversation = {
  id: string;
  pembeli_id: string;
  penjual_id: string;
  tanaman_id?: string | null;
  nama_pembeli?: string | null;
  nama_penjual?: string | null;
  nama_lawan?: string;
  nama_tanaman?: string | null;
  last_message?: string | null;
  last_message_at: string;
  created_at?: string;
};

export type ChatMessage = {
  id: string;
  percakapan_id: string;
  pengirim_id: string;
  isi: string;
  dibaca: boolean;
  created_at: string;
};
