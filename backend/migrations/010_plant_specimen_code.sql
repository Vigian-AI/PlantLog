-- 010_plant_specimen_code.sql
-- Menambahkan kolom kode_spesimen (opsional) pada tabel public.tanaman.

alter table public.tanaman
  add column if not exists kode_spesimen text;
