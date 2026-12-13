-- Migrasi Fase 2 & Klaim Garansi: pesanan, pesanan_item, pembayaran, klaim_garansi
-- Jalankan di Supabase SQL Editor setelah 001_catalog.sql

create table if not exists public.pesanan (
  id uuid primary key default gen_random_uuid(),
  kode text unique not null,
  pembeli_id uuid not null references public.profiles(id),
  status text not null default 'menunggu_bayar'
    check (status in ('menunggu_bayar', 'dibayar', 'diproses', 'dikirim', 'selesai', 'dibatalkan', 'kedaluwarsa')),
  subtotal numeric(12,2) not null check (subtotal >= 0),
  biaya_packing numeric(12,2) not null default 0 check (biaya_packing >= 0),
  ongkir numeric(12,2) not null default 0 check (ongkir >= 0),
  total numeric(12,2) not null check (total >= 0),
  alamat_kirim jsonb not null,
  kurir text,
  layanan text,
  estimasi_hari text,
  opsi_packing text default 'standar' check (opsi_packing in ('standar', 'kardus', 'kayu')),
  no_resi text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_pesanan_pembeli on public.pesanan (pembeli_id, created_at desc);
create index if not exists idx_pesanan_status_expires on public.pesanan (status, expires_at);

create table if not exists public.pesanan_item (
  id uuid primary key default gen_random_uuid(),
  pesanan_id uuid not null references public.pesanan(id) on delete cascade,
  tanaman_id uuid references public.tanaman(id) on delete set null,
  nama_tanaman text not null,
  harga numeric(12,2) not null check (harga >= 0),
  jumlah integer not null check (jumlah > 0)
);

create index if not exists idx_pesanan_item_pesanan on public.pesanan_item (pesanan_id);

create table if not exists public.pembayaran (
  id uuid primary key default gen_random_uuid(),
  pesanan_id uuid not null references public.pesanan(id) on delete cascade,
  gateway text not null,
  referensi text unique not null,
  metode text,
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'failed', 'expired')),
  jumlah numeric(12,2) not null check (jumlah >= 0),
  payment_url text,
  payload jsonb,
  dibayar_pada timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_pembayaran_pesanan on public.pembayaran (pesanan_id);

create table if not exists public.klaim_garansi (
  id uuid primary key default gen_random_uuid(),
  pesanan_id uuid not null references public.pesanan(id) on delete cascade,
  pembeli_id uuid not null references public.profiles(id),
  catatan text not null,
  foto_bukti text not null,
  status text not null default 'diajukan'
    check (status in ('diajukan', 'disetujui', 'ditolak')),
  created_at timestamptz not null default now()
);

-- RLS
alter table public.pesanan enable row level security;
alter table public.pesanan_item enable row level security;
alter table public.pembayaran enable row level security;
alter table public.klaim_garansi enable row level security;

drop policy if exists "pesanan_read_own" on public.pesanan;
create policy "pesanan_read_own" on public.pesanan
  for select using (pembeli_id = auth.uid());

drop policy if exists "pesanan_item_read_own" on public.pesanan_item;
create policy "pesanan_item_read_own" on public.pesanan_item
  for select using (
    exists (
      select 1 from public.pesanan p
      where p.id = pesanan_id and p.pembeli_id = auth.uid()
    )
  );

drop policy if exists "pembayaran_read_own" on public.pembayaran;
create policy "pembayaran_read_own" on public.pembayaran
  for select using (
    exists (
      select 1 from public.pesanan p
      where p.id = pesanan_id and p.pembeli_id = auth.uid()
    )
  );

drop policy if exists "klaim_read_own" on public.klaim_garansi;
create policy "klaim_read_own" on public.klaim_garansi
  for select using (pembeli_id = auth.uid());

-- Fungsi checkout atomik dengan penguncian baris stok tanaman
create or replace function public.checkout_pesanan(
  p_kode text,
  p_pembeli_id uuid,
  p_alamat_kirim jsonb,
  p_kurir text,
  p_layanan text,
  p_estimasi_hari text,
  p_opsi_packing text,
  p_biaya_packing numeric,
  p_ongkir numeric,
  p_expires_at timestamptz,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item jsonb;
  v_tanaman_id uuid;
  v_jumlah integer;
  v_plant record;
  v_subtotal numeric(12,2) := 0;
  v_total numeric(12,2) := 0;
  v_pesanan_id uuid;
begin
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'ITEM_KOSONG';
  end if;

  -- Kunci dan validasi stok setiap tanaman terlebih dahulu
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_tanaman_id := (v_item ->> 'tanaman_id')::uuid;
    v_jumlah := (v_item ->> 'jumlah')::integer;

    if v_jumlah is null or v_jumlah <= 0 then
      raise exception 'JUMLAH_TIDAK_VALID';
    end if;

    select id, nama_tanaman, harga, stok_pot, aktif
      into v_plant
      from public.tanaman
      where id = v_tanaman_id
      for update;

    if not found or not v_plant.aktif then
      raise exception 'TANAMAN_TIDAK_DITEMUKAN';
    end if;

    if v_plant.stok_pot < v_jumlah then
      raise exception 'STOK_TIDAK_CUKUP:%', v_plant.nama_tanaman;
    end if;

    update public.tanaman
      set stok_pot = stok_pot - v_jumlah,
          updated_at = now()
      where id = v_tanaman_id;

    v_subtotal := v_subtotal + (v_plant.harga * v_jumlah);
  end loop;

  v_total := v_subtotal + coalesce(p_biaya_packing, 0) + coalesce(p_ongkir, 0);

  insert into public.pesanan (
    kode, pembeli_id, status, subtotal, biaya_packing, ongkir, total,
    alamat_kirim, kurir, layanan, estimasi_hari, opsi_packing, expires_at
  )
  values (
    p_kode, p_pembeli_id, 'menunggu_bayar', v_subtotal,
    coalesce(p_biaya_packing, 0), coalesce(p_ongkir, 0), v_total,
    p_alamat_kirim, p_kurir, p_layanan, p_estimasi_hari,
    coalesce(nullif(p_opsi_packing, ''), 'standar'), p_expires_at
  )
  returning id into v_pesanan_id;

  -- Simpan snapshot item pesanan
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_tanaman_id := (v_item ->> 'tanaman_id')::uuid;
    v_jumlah := (v_item ->> 'jumlah')::integer;

    select nama_tanaman, harga
      into v_plant
      from public.tanaman
      where id = v_tanaman_id;

    insert into public.pesanan_item (pesanan_id, tanaman_id, nama_tanaman, harga, jumlah)
    values (v_pesanan_id, v_tanaman_id, v_plant.nama_tanaman, v_plant.harga, v_jumlah);
  end loop;

  return jsonb_build_object(
    'id', v_pesanan_id,
    'kode', p_kode,
    'status', 'menunggu_bayar',
    'subtotal', v_subtotal,
    'biaya_packing', coalesce(p_biaya_packing, 0),
    'ongkir', coalesce(p_ongkir, 0),
    'total', v_total,
    'expires_at', p_expires_at
  );
end;
$$;

-- Fungsi pembatalan pesanan + pengembalian stok
create or replace function public.batal_pesanan(p_pesanan_id uuid, p_pembeli_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_owner uuid;
  v_item record;
begin
  select status, pembeli_id into v_status, v_owner
    from public.pesanan
    where id = p_pesanan_id
    for update;

  if not found then
    raise exception 'PESANAN_TIDAK_DITEMUKAN';
  end if;

  if v_owner <> p_pembeli_id then
    raise exception 'BUKAN_PEMILIK_PESANAN';
  end if;

  if v_status <> 'menunggu_bayar' then
    raise exception 'PESANAN_TIDAK_BISA_DIBATALKAN';
  end if;

  update public.pesanan
    set status = 'dibatalkan',
        updated_at = now()
    where id = p_pesanan_id;

  for v_item in
    select tanaman_id, jumlah from public.pesanan_item where pesanan_id = p_pesanan_id
  loop
    if v_item.tanaman_id is not null then
      update public.tanaman
        set stok_pot = stok_pot + v_item.jumlah,
            updated_at = now()
        where id = v_item.tanaman_id;
    end if;
  end loop;

  return jsonb_build_object('id', p_pesanan_id, 'status', 'dibatalkan');
end;
$$;

-- Fungsi scheduler: lepaskan stok pesanan menunggu_bayar yang melewati expires_at
create or replace function public.release_expired_pesanan()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order record;
  v_item record;
  v_count integer := 0;
begin
  for v_order in
    select id from public.pesanan
    where status = 'menunggu_bayar' and expires_at < now()
    for update skip locked
  loop
    update public.pesanan
      set status = 'kedaluwarsa',
          updated_at = now()
      where id = v_order.id;

    update public.pembayaran
      set status = 'expired'
      where pesanan_id = v_order.id and status = 'pending';

    for v_item in
      select tanaman_id, jumlah from public.pesanan_item where pesanan_id = v_order.id
    loop
      if v_item.tanaman_id is not null then
        update public.tanaman
          set stok_pot = stok_pot + v_item.jumlah,
              updated_at = now()
          where id = v_item.tanaman_id;
      end if;
    end loop;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;
