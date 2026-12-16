-- 007_marketplace_extensions.sql
-- Melengkapi schema database untuk fitur marketplace ala Shopee:
-- 1. Kolom kecamatan pada alamat & galeri_foto pada tanaman
-- 2. Tabel keranjang persisten
-- 3. Tabel penarikan_toko (dompet/payout penjual)
-- 4. Tabel notifikasi persisten
-- 5. Tabel ulasan_tanaman (rating & review)
-- 6. Tabel percakapan & pesan (chat pembeli <-> penjual)

-- 1. Kolom tambahan pada tabel yang sudah ada
alter table public.alamat
  add column if not exists kecamatan text not null default '' check (char_length(kecamatan) <= 100);

alter table public.tanaman
  add column if not exists galeri_foto text[] not null default '{}';

-- 2. Tabel keranjang belanja persisten lintas perangkat
create table if not exists public.keranjang (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  tanaman_id uuid not null references public.tanaman(id) on delete cascade,
  jumlah integer not null default 1 check (jumlah > 0),
  selected boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, tanaman_id)
);

create index if not exists idx_keranjang_user on public.keranjang (user_id);

drop trigger if exists trg_keranjang_updated_at on public.keranjang;
create trigger trg_keranjang_updated_at
  before update on public.keranjang
  for each row execute procedure public.set_updated_at();

alter table public.keranjang enable row level security;

drop policy if exists "keranjang_own_all" on public.keranjang;
create policy "keranjang_own_all" on public.keranjang
  for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 3. Tabel penarikan saldo toko (Dompet Penjualan)
create table if not exists public.penarikan_toko (
  id uuid primary key default gen_random_uuid(),
  pemilik_id uuid not null references public.profiles(id) on delete cascade,
  jumlah numeric(12,2) not null check (jumlah > 0),
  tujuan_rekening text not null check (char_length(tujuan_rekening) between 3 and 200),
  status text not null default 'diproses' check (status in ('diproses', 'selesai', 'ditolak')),
  catatan text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_penarikan_toko_pemilik on public.penarikan_toko (pemilik_id, created_at desc);

drop trigger if exists trg_penarikan_toko_updated_at on public.penarikan_toko;
create trigger trg_penarikan_toko_updated_at
  before update on public.penarikan_toko
  for each row execute procedure public.set_updated_at();

alter table public.penarikan_toko enable row level security;

drop policy if exists "penarikan_toko_select_own" on public.penarikan_toko;
create policy "penarikan_toko_select_own" on public.penarikan_toko
  for select using (pemilik_id = auth.uid());

drop policy if exists "penarikan_toko_insert_own" on public.penarikan_toko;
create policy "penarikan_toko_insert_own" on public.penarikan_toko
  for insert with check (pemilik_id = auth.uid());

-- 4. Tabel notifikasi pengguna
create table if not exists public.notifikasi (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kategori text not null default 'info' check (kategori in ('transaksi', 'restock', 'info')),
  judul text not null check (char_length(judul) between 1 and 150),
  pesan text not null,
  referensi_id text,
  route text,
  dibaca boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifikasi_user on public.notifikasi (user_id, created_at desc);
create index if not exists idx_notifikasi_unread on public.notifikasi (user_id) where dibaca = false;

alter table public.notifikasi enable row level security;

drop policy if exists "notifikasi_own_select" on public.notifikasi;
create policy "notifikasi_own_select" on public.notifikasi
  for select using (user_id = auth.uid());

drop policy if exists "notifikasi_own_update" on public.notifikasi;
create policy "notifikasi_own_update" on public.notifikasi
  for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 5. Tabel ulasan & rating tanaman
create table if not exists public.ulasan_tanaman (
  id uuid primary key default gen_random_uuid(),
  pesanan_id uuid not null references public.pesanan(id) on delete cascade,
  tanaman_id uuid not null references public.tanaman(id) on delete cascade,
  pembeli_id uuid not null references public.profiles(id) on delete cascade,
  penjual_id uuid references public.profiles(id) on delete set null,
  rating integer not null check (rating between 1 and 5),
  komentar text,
  foto_url text,
  created_at timestamptz not null default now(),
  unique (pesanan_id, tanaman_id, pembeli_id)
);

create index if not exists idx_ulasan_tanaman on public.ulasan_tanaman (tanaman_id, created_at desc);
create index if not exists idx_ulasan_penjual on public.ulasan_tanaman (penjual_id, created_at desc);

alter table public.ulasan_tanaman enable row level security;

drop policy if exists "ulasan_read_all" on public.ulasan_tanaman;
create policy "ulasan_read_all" on public.ulasan_tanaman
  for select using (true);

drop policy if exists "ulasan_insert_own" on public.ulasan_tanaman;
create policy "ulasan_insert_own" on public.ulasan_tanaman
  for insert with check (pembeli_id = auth.uid());

-- 6. Tabel percakapan & pesan (Chat Pembeli <-> Penjual)
create table if not exists public.percakapan (
  id uuid primary key default gen_random_uuid(),
  pembeli_id uuid not null references public.profiles(id) on delete cascade,
  penjual_id uuid not null references public.profiles(id) on delete cascade,
  tanaman_id uuid references public.tanaman(id) on delete set null,
  last_message text,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (pembeli_id, penjual_id)
);

create index if not exists idx_percakapan_pembeli on public.percakapan (pembeli_id, last_message_at desc);
create index if not exists idx_percakapan_penjual on public.percakapan (penjual_id, last_message_at desc);

alter table public.percakapan enable row level security;

drop policy if exists "percakapan_participant_select" on public.percakapan;
create policy "percakapan_participant_select" on public.percakapan
  for select using (pembeli_id = auth.uid() or penjual_id = auth.uid());

drop policy if exists "percakapan_participant_insert" on public.percakapan;
create policy "percakapan_participant_insert" on public.percakapan
  for insert with check (pembeli_id = auth.uid());

create table if not exists public.pesan (
  id uuid primary key default gen_random_uuid(),
  percakapan_id uuid not null references public.percakapan(id) on delete cascade,
  pengirim_id uuid not null references public.profiles(id) on delete cascade,
  isi text not null check (char_length(isi) between 1 and 2000),
  dibaca boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_pesan_percakapan on public.pesan (percakapan_id, created_at asc);

alter table public.pesan enable row level security;

drop policy if exists "pesan_participant_select" on public.pesan;
create policy "pesan_participant_select" on public.pesan
  for select using (
    exists (
      select 1 from public.percakapan c
      where c.id = percakapan_id
        and (c.pembeli_id = auth.uid() or c.penjual_id = auth.uid())
    )
  );

drop policy if exists "pesan_participant_insert" on public.pesan;
create policy "pesan_participant_insert" on public.pesan
  for insert with check (
    pengirim_id = auth.uid()
    and exists (
      select 1 from public.percakapan c
      where c.id = percakapan_id
        and (c.pembeli_id = auth.uid() or c.penjual_id = auth.uid())
    )
  );
