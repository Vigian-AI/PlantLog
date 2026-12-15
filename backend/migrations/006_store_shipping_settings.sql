-- Pengaturan Pengiriman Toko (Kurir, Opsi Packing, Estimasi Proses)
-- Jalankan di Supabase SQL Editor setelah 005_featured_plants_and_store_search.sql

alter table public.toko_profil
  add column if not exists kurir_aktif text[] not null default array['jne', 'sicepat', 'jnt'];

alter table public.toko_profil
  add column if not exists packing_aktif text[] not null default array['standar', 'kardus', 'kayu'];

alter table public.toko_profil
  add column if not exists estimasi_proses text not null default '1-2 hari kerja';
