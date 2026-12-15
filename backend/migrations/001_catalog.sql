create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nama text not null,
  no_hp text,
  peran text not null default 'pembeli' check (peran in ('pembeli', 'penjual')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, nama)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'nama', ''),
      nullif(split_part(new.email, '@', 1), ''),
      'Pengguna'
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

insert into public.profiles (id, nama)
select id, coalesce(raw_user_meta_data ->> 'nama', split_part(email, '@', 1), 'Pengguna')
from auth.users
on conflict (id) do nothing;

create table if not exists public.tanaman (
  id uuid primary key default gen_random_uuid(),
  nama_tanaman text not null check (char_length(nama_tanaman) between 1 and 100),
  harga numeric(12,2) not null check (harga >= 0),
  stok_pot integer not null default 0 check (stok_pot >= 0),
  foto_tanaman text,
  deskripsi text,
  berat_gram integer not null default 500 check (berat_gram > 0),
  panjang_cm integer,
  lebar_cm integer,
  tinggi_cm integer,
  tingkat_kesulitan text check (tingkat_kesulitan in ('mudah', 'sedang', 'sulit')),
  kebutuhan_cahaya text,
  frekuensi_siram_hari integer,
  aktif boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tanaman_nama_lower on public.tanaman (lower(nama_tanaman));
create index if not exists idx_tanaman_aktif on public.tanaman (aktif);

alter table public.profiles enable row level security;
alter table public.tanaman enable row level security;

drop policy if exists "profiles_read_own" on public.profiles;
create policy "profiles_read_own" on public.profiles
  for select using (id = auth.uid());

drop policy if exists "tanaman_read_active" on public.tanaman;
create policy "tanaman_read_active" on public.tanaman
  for select using (aktif = true);
