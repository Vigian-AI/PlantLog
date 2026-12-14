-- Migrasi Modul Jurnal Kebun & Pengaturan Toko Penjual
-- Jalankan di Supabase SQL Editor setelah 002_transaksi_pesanan_pembayaran.sql

create table if not exists public.jurnal_tanaman (
  id uuid primary key default gen_random_uuid(),
  tanaman_id uuid references public.tanaman(id) on delete set null,
  nama_tanaman text,
  penulis_id uuid not null references public.profiles(id) on delete cascade,
  judul text not null check (char_length(judul) between 1 and 120),
  catatan text not null,
  aktivitas text not null default 'perawatan'
    check (aktivitas in ('siram', 'pupuk', 'repotting', 'perawatan', 'panen', 'stok')),
  foto_url text,
  dicatat_pada timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_jurnal_tanaman_dicatat on public.jurnal_tanaman (dicatat_pada desc);
create index if not exists idx_jurnal_tanaman_tanaman on public.jurnal_tanaman (tanaman_id);

create table if not exists public.toko_profil (
  id uuid primary key default gen_random_uuid(),
  pemilik_id uuid unique not null references public.profiles(id) on delete cascade,
  nama_toko text not null,
  alamat_toko text not null,
  no_hp text not null,
  jam_buka text,
  rekening_bank text,
  qris_info text,
  aktif_ambil_sendiri boolean not null default true,
  catatan_pickup text,
  updated_at timestamptz not null default now()
);

alter table public.jurnal_tanaman enable row level security;
alter table public.toko_profil enable row level security;

drop policy if exists "jurnal_read_all" on public.jurnal_tanaman;
create policy "jurnal_read_all" on public.jurnal_tanaman
  for select using (true);

drop policy if exists "toko_read_all" on public.toko_profil;
create policy "toko_read_all" on public.toko_profil
  for select using (true);
