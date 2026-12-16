-- 008_rls_and_schema_fixes.sql
-- Melengkapi policy RLS penjual pada pesanan/klaim_garansi dan kolom nama pada percakapan.

-- 1. Policy SELECT pesanan & pesanan_item untuk penjual
drop policy if exists "pesanan_seller_read" on public.pesanan;
create policy "pesanan_seller_read" on public.pesanan
  for select using (penjual_id = auth.uid());

drop policy if exists "pesanan_item_seller_read" on public.pesanan_item;
create policy "pesanan_item_seller_read" on public.pesanan_item
  for select using (
    exists (
      select 1 from public.pesanan p
      where p.id = pesanan_id and p.penjual_id = auth.uid()
    )
  );

-- 2. Policy SELECT & UPDATE klaim_garansi untuk penjual pemilik pesanan
drop policy if exists "klaim_seller_select" on public.klaim_garansi;
create policy "klaim_seller_select" on public.klaim_garansi
  for select using (
    exists (
      select 1 from public.pesanan p
      where p.id = pesanan_id and p.penjual_id = auth.uid()
    )
  );

drop policy if exists "klaim_seller_update" on public.klaim_garansi;
create policy "klaim_seller_update" on public.klaim_garansi
  for update
  using (
    exists (
      select 1 from public.pesanan p
      where p.id = pesanan_id and p.penjual_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.pesanan p
      where p.id = pesanan_id and p.penjual_id = auth.uid()
    )
  );

-- 3. Kolom cache nama pada percakapan agar daftar chat langsung tampil lengkap
alter table public.percakapan
  add column if not exists nama_pembeli text;

alter table public.percakapan
  add column if not exists nama_penjual text;

alter table public.percakapan
  add column if not exists nama_tanaman text;

-- 4. Policy UPDATE percakapan untuk peserta agar last_message & nama cache dapat diperbarui
drop policy if exists "percakapan_participant_update" on public.percakapan;
create policy "percakapan_participant_update" on public.percakapan
  for update
  using (pembeli_id = auth.uid() or penjual_id = auth.uid())
  with check (pembeli_id = auth.uid() or penjual_id = auth.uid());
