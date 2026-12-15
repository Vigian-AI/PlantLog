import type { Plant } from '../types';

export const previewPlants: Plant[] = [
  {
    id: 'preview-monstera',
    penjual_id: 'toko-cempaka',
    nama_toko: 'Kebun Cempaka',
    nama_tanaman: 'Monstera deliciosa',
    harga: 185000,
    stok_pot: 3,
    foto_tanaman:
      'https://images.unsplash.com/photo-1501004318641-b39e6451bec6?auto=format&fit=crop&w=700&q=80',
    tingkat_kesulitan: 'mudah',
    kode_spesimen: '0137',
    unggulan: true,
    urutan_unggulan: 1,
  },
  {
    id: 'preview-philodendron',
    penjual_id: 'toko-aroid-jogja',
    nama_toko: 'Atelier Aroid Jogja',
    nama_tanaman: 'Philodendron gloriosum',
    harga: 240000,
    stok_pot: 2,
    foto_tanaman:
      'https://images.unsplash.com/photo-1497250681960-ef046c08a56e?auto=format&fit=crop&w=700&q=80',
    tingkat_kesulitan: 'sedang',
    kode_spesimen: '0136',
    unggulan: true,
    urutan_unggulan: 2,
  },
  {
    id: 'preview-calathea',
    penjual_id: 'toko-monstera-bdg',
    nama_toko: 'Rumah Monstera Bandung',
    nama_tanaman: 'Calathea orbifolia',
    harga: 125000,
    stok_pot: 4,
    foto_tanaman:
      'https://images.unsplash.com/photo-1509423350716-97f9360b4e09?auto=format&fit=crop&w=700&q=80',
    tingkat_kesulitan: 'sedang',
    kode_spesimen: '0132',
    unggulan: false,
  },
  {
    id: 'preview-hoya',
    penjual_id: 'toko-flora-nusantara',
    nama_toko: 'Flora Nusantara',
    nama_tanaman: 'Hoya kerrii',
    harga: 65000,
    stok_pot: 6,
    foto_tanaman:
      'https://images.unsplash.com/photo-1485955900006-10f4d324d411?auto=format&fit=crop&w=700&q=80',
    tingkat_kesulitan: 'mudah',
    kode_spesimen: '0128',
    unggulan: false,
  },
];
