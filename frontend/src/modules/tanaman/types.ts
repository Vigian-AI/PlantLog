export type Difficulty = 'mudah' | 'sedang' | 'sulit';

export type PlantCategory =
  | 'daun_hias'
  | 'sukulen_kaktus'
  | 'tanaman_gantung'
  | 'berbunga';

export const PLANT_CATEGORY_OPTIONS: { label: string; value: PlantCategory }[] = [
  { label: 'Daun Hias', value: 'daun_hias' },
  { label: 'Sukulen & Kaktus', value: 'sukulen_kaktus' },
  { label: 'Tanaman Gantung', value: 'tanaman_gantung' },
  { label: 'Berbunga', value: 'berbunga' },
];

export const PLANT_CATEGORY_LABELS: Record<PlantCategory, string> = {
  daun_hias: 'Daun Hias',
  sukulen_kaktus: 'Sukulen & Kaktus',
  tanaman_gantung: 'Tanaman Gantung',
  berbunga: 'Berbunga',
};

export const PLANT_DIFFICULTY_OPTIONS: { label: string; value: Difficulty }[] = [
  { label: 'Mudah dirawat', value: 'mudah' },
  { label: 'Sedang', value: 'sedang' },
  { label: 'Sulit', value: 'sulit' },
];

export const PLANT_LIGHT_OPTIONS = ['Teduh', 'Sedang', 'Terang'] as const;

export type Plant = {
  id: string;
  penjual_id?: string;
  nama_toko?: string;
  nama_tanaman: string;
  harga: number;
  stok_pot: number;
  foto_tanaman?: string;
  galeri_foto?: string[];
  deskripsi?: string;
  berat_gram?: number;
  panjang_cm?: number;
  lebar_cm?: number;
  tinggi_cm?: number;
  kategori?: PlantCategory;
  tingkat_kesulitan?: Difficulty;
  kebutuhan_cahaya?: string;
  frekuensi_siram_hari?: number;
  kode_spesimen?: string;
  unggulan?: boolean;
  urutan_unggulan?: number;
  created_at?: string;
};

export type CreatePlantPayload = {
  nama_tanaman: string;
  harga: number;
  stok_pot: number;
  kategori?: PlantCategory;
  tingkat_kesulitan: Difficulty;
  berat_gram?: number;
  kebutuhan_cahaya?: string;
  frekuensi_siram_hari?: number;
  foto_tanaman?: string;
  galeri_foto?: string[];
  deskripsi?: string;
  kode_spesimen?: string;
};
