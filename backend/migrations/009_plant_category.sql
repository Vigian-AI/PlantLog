-- 009_plant_category.sql
-- Menambahkan kolom kategori jenis tanaman pada tabel public.tanaman.

alter table public.tanaman
  add column if not exists kategori text not null default 'daun_hias';

alter table public.tanaman
  drop constraint if exists tanaman_kategori_check;

alter table public.tanaman
  add constraint tanaman_kategori_check
  check (kategori in ('daun_hias', 'sukulen_kaktus', 'tanaman_gantung', 'berbunga'));

create index if not exists idx_tanaman_kategori on public.tanaman (kategori);
