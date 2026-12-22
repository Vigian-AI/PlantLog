alter table public.profiles
  add column if not exists foto_profil text;

alter table public.toko_profil
  add column if not exists foto_toko text;
