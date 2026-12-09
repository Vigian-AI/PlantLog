export type Difficulty = 'mudah' | 'sedang' | 'sulit';

export type Plant = {
  id: string;
  nama_tanaman: string;
  harga: number;
  stok_pot: number;
  foto_tanaman?: string;
  deskripsi?: string;
  tingkat_kesulitan?: Difficulty;
  kode_spesimen?: string;
};
