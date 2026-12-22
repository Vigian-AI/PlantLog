alter table public.pesanan
  add column if not exists fee_platform numeric(12,2) not null default 0;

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
  p_fee_platform numeric,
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
  v_fee_platform numeric(12,2) := 0;
  v_total numeric(12,2) := 0;
  v_pesanan_id uuid;
begin
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'ITEM_KOSONG';
  end if;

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

  -- Biaya platform 5% dari subtotal produk (dibulatkan ke rupiah terdekat)
  v_fee_platform := round(v_subtotal * 0.05);
  v_total := v_subtotal + coalesce(p_biaya_packing, 0) + coalesce(p_ongkir, 0) + v_fee_platform;

  insert into public.pesanan (
    kode, pembeli_id, status, subtotal, biaya_packing, ongkir, fee_platform, total,
    alamat_kirim, kurir, layanan, estimasi_hari, opsi_packing, expires_at
  )
  values (
    p_kode, p_pembeli_id, 'menunggu_bayar', v_subtotal,
    coalesce(p_biaya_packing, 0), coalesce(p_ongkir, 0), v_fee_platform, v_total,
    p_alamat_kirim, p_kurir, p_layanan, p_estimasi_hari,
    coalesce(nullif(p_opsi_packing, ''), 'standar'), p_expires_at
  )
  returning id into v_pesanan_id;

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
    'fee_platform', v_fee_platform,
    'total', v_total,
    'expires_at', p_expires_at
  );
end;
$$;
