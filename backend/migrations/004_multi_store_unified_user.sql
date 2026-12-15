-- Migrasi Konsep Unified User (Pembeli sekaligus Penjual) & Multi-Toko
-- Jalankan di Supabase SQL Editor setelah 003_jurnal_toko.sql

alter table public.tanaman
  add column if not exists penjual_id uuid references public.profiles(id) on delete set null;

alter table public.tanaman
  add column if not exists nama_toko text;

create index if not exists idx_tanaman_penjual on public.tanaman (penjual_id);

alter table public.pesanan
  add column if not exists penjual_id uuid references public.profiles(id) on delete set null;

alter table public.pesanan
  add column if not exists nama_toko text;

create index if not exists idx_pesanan_penjual on public.pesanan (penjual_id);
