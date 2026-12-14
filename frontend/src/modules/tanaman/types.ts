export type Difficulty = 'mudah' | 'sedang' | 'sulit';

export type Plant = {
  id: string;
  nama_tanaman: string;
  harga: number;
  stok_pot: number;
  foto_tanaman?: string;
  galeri_foto?: string[];
  deskripsi?: string;
  tingkat_kesulitan?: Difficulty;
  kode_spesimen?: string;
};

export type CreatePlantPayload = {
  nama_tanaman: string;
  harga: number;
  stok_pot: number;
  tingkat_kesulitan: Difficulty;
  foto_tanaman?: string;
  galeri_foto?: string[];
  deskripsi?: string;
  kode_spesimen?: string;
};
