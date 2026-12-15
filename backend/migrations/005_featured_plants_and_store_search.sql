-- Migrasi Tanaman Pilihan (Unggulan) & Pencarian Produk / Toko Lintas Penjual
-- Jalankan di Supabase SQL Editor setelah 004_multi_store_unified_user.sql

alter table public.tanaman
  add column if not exists unggulan boolean not null default false;

alter table public.tanaman
  add column if not exists urutan_unggulan integer not null default 0;

create index if not exists idx_tanaman_unggulan
  on public.tanaman (unggulan desc, urutan_unggulan asc, created_at desc);

create index if not exists idx_tanaman_nama_toko_lower
  on public.tanaman (lower(nama_toko));

create index if not exists idx_toko_profil_nama_lower
  on public.toko_profil (lower(nama_toko));
