-- 002_auth_alamat_wishlist.sql
-- Tabel alamat, wishlist, RLS kebijakan profiles/alamat/wishlist,
-- serta bucket Storage foto-tanaman (publik) & foto-jurnal (privat via signed URL).

-- 0. Pastikan user yang sudah ada di auth.users memiliki baris di public.profiles
insert into public.profiles (id, nama)
select
  u.id,
  coalesce(
    nullif(u.raw_user_meta_data ->> 'nama', ''),
    nullif(split_part(u.email, '@', 1), ''),
    'Pengguna'
  )
from auth.users u
on conflict (id) do nothing;

-- 1. Kebijakan update profil sendiri (mencegah eskalasi peran dari klien)
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and peran = (select p.peran from public.profiles p where p.id = auth.uid())
  );

-- 2. Tabel alamat (buku alamat pembeli & alamat asal toko penjual)
create table if not exists public.alamat (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 50),
  penerima text not null check (char_length(penerima) between 1 and 100),
  no_hp text not null check (char_length(no_hp) between 6 and 25),
  alamat_lengkap text not null check (char_length(alamat_lengkap) between 5 and 500),
  kota text not null default '' check (char_length(kota) <= 100),
  provinsi text not null default '' check (char_length(provinsi) <= 100),
  kode_pos text check (kode_pos is null or char_length(kode_pos) <= 10),
  area_id text check (area_id is null or char_length(area_id) <= 100),
  latitude numeric(9,6) check (latitude is null or (latitude >= -90 and latitude <= 90)),
  longitude numeric(9,6) check (longitude is null or (longitude >= -180 and longitude <= 180)),
  is_toko boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Jika tabel alamat sudah pernah dibuat sebelumnya tanpa kota/provinsi
alter table public.alamat add column if not exists kota text not null default '';
alter table public.alamat add column if not exists provinsi text not null default '';

create index if not exists idx_alamat_user_id on public.alamat (user_id);
create unique index if not exists idx_alamat_user_toko
  on public.alamat (user_id)
  where is_toko = true;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_alamat_updated_at on public.alamat;
create trigger trg_alamat_updated_at
  before update on public.alamat
  for each row execute procedure public.set_updated_at();

alter table public.alamat enable row level security;

drop policy if exists "alamat_select_own" on public.alamat;
create policy "alamat_select_own" on public.alamat
  for select
  using (user_id = auth.uid());

drop policy if exists "alamat_insert_own" on public.alamat;
create policy "alamat_insert_own" on public.alamat
  for insert
  with check (
    user_id = auth.uid()
    and (
      is_toko = false
      or exists (
        select 1
        from public.profiles p
        where p.id = auth.uid() and p.peran = 'penjual'
      )
    )
  );

drop policy if exists "alamat_update_own" on public.alamat;
create policy "alamat_update_own" on public.alamat
  for update
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and (
      is_toko = false
      or exists (
        select 1
        from public.profiles p
        where p.id = auth.uid() and p.peran = 'penjual'
      )
    )
  );

drop policy if exists "alamat_delete_own" on public.alamat;
create policy "alamat_delete_own" on public.alamat
  for delete
  using (user_id = auth.uid());

-- 3. Tabel wishlist (tanaman favorit pembeli, unik per user + tanaman)
create table if not exists public.wishlist (
  user_id uuid not null references public.profiles(id) on delete cascade,
  tanaman_id uuid not null references public.tanaman(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, tanaman_id)
);

create index if not exists idx_wishlist_tanaman_id on public.wishlist (tanaman_id);

alter table public.wishlist enable row level security;

drop policy if exists "wishlist_select_own" on public.wishlist;
create policy "wishlist_select_own" on public.wishlist
  for select
  using (user_id = auth.uid());

drop policy if exists "wishlist_insert_own" on public.wishlist;
create policy "wishlist_insert_own" on public.wishlist
  for insert
  with check (user_id = auth.uid());

drop policy if exists "wishlist_delete_own" on public.wishlist;
create policy "wishlist_delete_own" on public.wishlist
  for delete
  using (user_id = auth.uid());

-- 4. Bucket Supabase Storage:
--    - foto-tanaman: baca publik (katalog)
--    - foto-jurnal: privat (akses via signed URL)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('foto-tanaman', 'foto-tanaman', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('foto-jurnal', 'foto-jurnal', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "storage_public_read_plantlog" on storage.objects;
drop policy if exists "storage_public_read_foto_tanaman" on storage.objects;
create policy "storage_public_read_foto_tanaman" on storage.objects
  for select
  using (bucket_id = 'foto-tanaman');

drop policy if exists "storage_auth_read_own_foto_jurnal" on storage.objects;
create policy "storage_auth_read_own_foto_jurnal" on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'foto-jurnal'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "storage_auth_insert_own_folder" on storage.objects;
create policy "storage_auth_insert_own_folder" on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id in ('foto-tanaman', 'foto-jurnal')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "storage_auth_delete_own_folder" on storage.objects;
create policy "storage_auth_delete_own_folder" on storage.objects
  for delete
  to authenticated
  using (
    bucket_id in ('foto-tanaman', 'foto-jurnal')
    and (storage.foldername(name))[1] = auth.uid()::text
  );
