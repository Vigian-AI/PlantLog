import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { rupiah } from '../../../shared/lib/format';
import { goBack } from '../../../shared/lib/navigation';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { colors } from '../../../shared/theme/colors';
import { Button, Card, Icon3D, type Icon3DName } from '../../../shared/ui';
import { useAuth } from '../../auth';
import { useAlamatList } from '../../auth/hooks/useAlamat';
import type { Alamat } from '../../auth/types';
import { getPublicStoreProfile } from '../../toko/services/storeService';
import type { StoreProfile } from '../../toko/types';
import { OpenStreetMapPicker, type MapPickedLocation } from '../components/OpenStreetMapPicker';
import { ProductThumb } from '../components/ProductThumb';
import { groupCartByStore, useCart, type CartItem } from '../services/cartStore';
import {
  confirmOrderPayment,
  createOrder,
  estimateShipping,
  type ShippingEstimateOption,
} from '../services/orderService';
import type { CheckoutResult, PackingOption, PaymentMethod } from '../types';

const MAX_SELF_PICKUP_KM = 25;

const packingOptions: {
  value: PackingOption;
  label: string;
  fee: number;
  desc: string;
  icon: Icon3DName;
}[] = [
  {
    value: 'standar',
    label: 'Packing Standar',
    fee: 0,
    desc: 'Pelindung pot & tisu lembap',
    icon: 'plant',
  },
  {
    value: 'kardus',
    label: 'Kardus Tebal',
    fee: 10000,
    desc: 'Kardus double wall + sekat pot',
    icon: 'box',
  },
  {
    value: 'kayu',
    label: 'Packing Kayu',
    fee: 25000,
    desc: 'Proteksi maksimal tanaman besar',
    icon: 'shield',
  },
];

const courierOptions: {
  kurir: string;
  layanan: string;
  estimasi: string;
  fee: number;
  label: string;
  icon: Icon3DName;
}[] = [
  {
    kurir: 'ambil_sendiri',
    layanan: 'Ambil di Toko',
    estimasi: 'Siap hari ini',
    fee: 0,
    label: 'Ambil Sendiri',
    icon: 'store',
  },
  {
    kurir: 'jne',
    layanan: 'REG',
    estimasi: '2-3 hari',
    fee: 22000,
    label: 'JNE Reguler',
    icon: 'truck',
  },
  {
    kurir: 'sicepat',
    layanan: 'BEST',
    estimasi: '1-2 hari',
    fee: 28000,
    label: 'SiCepat BEST',
    icon: 'flash',
  },
  {
    kurir: 'jnt',
    layanan: 'EZ',
    estimasi: '2-4 hari',
    fee: 20000,
    label: 'J&T Express',
    icon: 'truck',
  },
];

const paymentOptions: {
  value: PaymentMethod;
  label: string;
  desc: string;
  icon: Icon3DName;
}[] = [
  {
    value: 'qris',
    label: 'QRIS (Instan)',
    desc: 'Tampilkan kode QRIS untuk scan langsung dari e-wallet / m-banking',
    icon: 'qr',
  },
  {
    value: 'tf',
    label: 'Transfer Bank / VA',
    desc: 'Transfer ke rekening toko / Virtual Account otomatis',
    icon: 'bank',
  },
  {
    value: 'tunai',
    label: 'Bayar di Toko',
    desc: 'Pembayaran tunai saat mengambil tanaman di kebun penjual',
    icon: 'wallet',
  },
];

export function CheckoutScreen() {
  const router = useRouter();
  const { user, profile } = useAuth();
  const alamatQuery = useAlamatList();
  const { isTablet, isWideTablet } = useResponsive();
  const params = useLocalSearchParams<{
    tanamanId?: string;
    namaTanaman?: string;
    fotoTanaman?: string;
    harga?: string;
    jumlah?: string;
  }>();

  const [packing, setPacking] = useState<PackingOption>('standar');
  const [selectedCourierIdx, setSelectedCourierIdx] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qris');
  const [label, setLabel] = useState('Rumah');
  const [penerima, setPenerima] = useState('');
  const [noHp, setNoHp] = useState('');
  const [kecamatan, setKecamatan] = useState('');
  const [kabupaten, setKabupaten] = useState('');
  const [alamatLengkap, setAlamatLengkap] = useState('');
  const [selectedAlamatId, setSelectedAlamatId] = useState<string | null>(null);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [kodePos, setKodePos] = useState<string | undefined>(undefined);
  const [areaId, setAreaId] = useState<string | undefined>(undefined);
  const [latitude, setLatitude] = useState<number | null | undefined>(undefined);
  const [longitude, setLongitude] = useState<number | null | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [batchResults, setBatchResults] = useState<CheckoutResult[]>([]);
  const [paidBatchIds, setPaidBatchIds] = useState<string[]>([]);
  const [batchPaying, setBatchPaying] = useState(false);

  const savedAddresses = useMemo(
    () => (alamatQuery.data ?? []).filter((a) => !a.is_toko),
    [alamatQuery.data],
  );

  const applySavedAddress = (addr: Alamat) => {
    setSelectedAlamatId(addr.id);
    setLabel(addr.label);
    setPenerima(addr.penerima);
    setNoHp(addr.no_hp);
    setKabupaten(addr.kota || '');
    setKecamatan('');
    setAlamatLengkap(
      [addr.alamat_lengkap, addr.kota, addr.provinsi, addr.kode_pos].filter(Boolean).join(', '),
    );
    setKodePos(addr.kode_pos ?? undefined);
    setAreaId(addr.area_id ?? undefined);
    setLatitude(addr.latitude);
    setLongitude(addr.longitude);
  };

  const handleMapLocation = (loc: MapPickedLocation) => {
    setSelectedAlamatId(null);
    setLatitude(loc.latitude);
    setLongitude(loc.longitude);
    if (loc.kecamatan) setKecamatan(loc.kecamatan);
    if (loc.kabupaten) setKabupaten(loc.kabupaten);
    if (loc.kodePos) setKodePos(loc.kodePos);
    const composed = [loc.alamatLengkap, loc.kecamatan, loc.kabupaten, loc.provinsi, loc.kodePos]
      .filter((part, idx, arr) => Boolean(part) && arr.indexOf(part) === idx)
      .join(', ');
    setAlamatLengkap(composed || loc.alamatLengkap);
  };

  useEffect(() => {
    if (selectedAlamatId) return;
    const buyerAddress = savedAddresses[0];
    if (buyerAddress) {
      applySavedAddress(buyerAddress);
      return;
    }
    if (profile) {
      setPenerima((prev) => prev || profile.nama || '');
      setNoHp((prev) => prev || profile.no_hp || '');
    }
  }, [profile, savedAddresses, selectedAlamatId]);

  const { items: cartItems, updateCartQty, clearCart } = useCart();

  const orderItems: CartItem[] = useMemo(() => {
    if (cartItems.length > 0) {
      return cartItems.filter((item) => item.selected !== false);
    }
    if (!params.tanamanId) {
      return [];
    }
    return [
      {
        tanaman_id: params.tanamanId,
        nama_tanaman: params.namaTanaman ?? 'Tanaman Pilihan',
        foto_tanaman: params.fotoTanaman,
        harga: Number(params.harga ?? 0) || 0,
        stok_pot: 99,
        jumlah: Math.max(1, Number(params.jumlah ?? 1) || 1),
      },
    ];
  }, [cartItems, params.fotoTanaman, params.harga, params.jumlah, params.namaTanaman, params.tanamanId]);

  const storeGroups = useMemo(() => groupCartByStore(orderItems), [orderItems]);
  const primarySellerId = storeGroups[0]?.penjual_id;
  const totalWeightGram = useMemo(
    () => Math.max(500, orderItems.reduce((sum, item) => sum + 500 * item.jumlah, 0)),
    [orderItems],
  );
  const [storeProfile, setStoreProfile] = useState<StoreProfile | null>(null);
  const [remoteEstimates, setRemoteEstimates] = useState<ShippingEstimateOption[]>([]);

  useEffect(() => {
    if (!primarySellerId || primarySellerId === 'plantlog-official') {
      setStoreProfile(null);
      return;
    }
    let active = true;
    getPublicStoreProfile(primarySellerId)
      .then((data) => {
        if (active) setStoreProfile(data);
      })
      .catch(() => {
        if (active) setStoreProfile(null);
      });
    return () => {
      active = false;
    };
  }, [primarySellerId]);

  useEffect(() => {
    let active = true;
    estimateShipping({
      dest_lat: latitude,
      dest_lng: longitude,
      weight_gram: totalWeightGram,
      kurir_aktif: storeProfile?.kurir_aktif,
    })
      .then((opts) => {
        if (active) setRemoteEstimates(opts);
      })
      .catch(() => {
        if (active) setRemoteEstimates([]);
      });
    return () => {
      active = false;
    };
  }, [latitude, longitude, storeProfile?.kurir_aktif, totalWeightGram]);

  const availableCourierOptions = useMemo(() => {
    const allowPickup = storeProfile?.aktif_ambil_sendiri ?? true;
    const activeCouriers = new Set(
      (storeProfile?.kurir_aktif ?? []).map((c) => c.toLowerCase()),
    );
    const estimateByCode = new Map(
      remoteEstimates.map((e) => [e.kurir.toLowerCase(), e]),
    );
    const mapped = courierOptions
      .filter((opt) => {
        if (opt.kurir === 'ambil_sendiri') return allowPickup;
        return activeCouriers.size === 0 || activeCouriers.has(opt.kurir);
      })
      .map((opt) => {
        const est = estimateByCode.get(opt.kurir);
        return est
          ? {
              ...opt,
              fee: est.ongkir,
              estimasi: `${est.estimasi} · ±${est.jarak_km} km`,
            }
          : opt;
      });
    return mapped.length > 0 ? mapped : courierOptions;
  }, [remoteEstimates, storeProfile?.aktif_ambil_sendiri, storeProfile?.kurir_aktif]);

  const availablePackingOptions = useMemo(() => {
    const allowed = new Set(
      (storeProfile?.packing_aktif ?? []).map((p) => p.toLowerCase()),
    );
    if (allowed.size === 0) return packingOptions;
    const filtered = packingOptions.filter((opt) => allowed.has(opt.value));
    return filtered.length > 0 ? filtered : packingOptions;
  }, [storeProfile?.packing_aktif]);

  const subtotal = useMemo(
    () => orderItems.reduce((sum, item) => sum + item.harga * item.jumlah, 0),
    [orderItems],
  );
  const estimatedDistanceKm = remoteEstimates[0]?.jarak_km ?? null;
  const isPickupOutOfRange =
    estimatedDistanceKm !== null && estimatedDistanceKm > MAX_SELF_PICKUP_KM;

  useEffect(() => {
    const current = availableCourierOptions[selectedCourierIdx];
    if (isPickupOutOfRange && current?.kurir === 'ambil_sendiri') {
      const nextIdx = availableCourierOptions.findIndex((o) => o.kurir !== 'ambil_sendiri');
      if (nextIdx >= 0) {
        setSelectedCourierIdx(nextIdx);
      }
    }
  }, [availableCourierOptions, isPickupOutOfRange, selectedCourierIdx]);

  const courier = availableCourierOptions[selectedCourierIdx] ?? availableCourierOptions[0];
  const isSelfPickup = courier.kurir === 'ambil_sendiri';
  const shippingFee = courier.fee;
  const packingFee = useMemo(
    () => availablePackingOptions.find((opt) => opt.value === packing)?.fee ?? 0,
    [availablePackingOptions, packing],
  );
  const selectedPayment = useMemo(
    () => paymentOptions.find((opt) => opt.value === paymentMethod) ?? paymentOptions[0],
    [paymentMethod],
  );
  const estimatedTotal = subtotal + (packingFee + shippingFee) * Math.max(1, storeGroups.length);

  const handleCheckout = async () => {
    if (orderItems.length === 0) {
      setError('Pilih minimal satu tanaman dari katalog terlebih dahulu.');
      return;
    }
    if (user?.id && orderItems.some((item) => item.penjual_id && item.penjual_id === user.id)) {
      setError('Tidak dapat membeli tanaman dari toko Anda sendiri.');
      return;
    }
    if (isSelfPickup && isPickupOutOfRange) {
      setError(
        `Jarak Anda (±${estimatedDistanceKm} km) melebihi batas maksimal ambil sendiri (${MAX_SELF_PICKUP_KM} km). Silakan pilih kurir pengiriman.`,
      );
      return;
    }
    if (!penerima.trim() || !noHp.trim() || (!isSelfPickup && !alamatLengkap.trim())) {
      setError(
        isSelfPickup
          ? 'Lengkapi nama pembeli dan nomor HP.'
          : 'Lengkapi nama pembeli, nomor HP, dan alamat pengiriman.',
      );
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const results = [];
      for (const group of storeGroups) {
        const result = await createOrder({
          items: group.items.map((item) => ({
            tanaman_id: item.tanaman_id,
            jumlah: item.jumlah,
          })),
          alamat_kirim: {
            label: isSelfPickup ? 'Ambil Sendiri' : label.trim() || 'Rumah',
            penerima: penerima.trim(),
            no_hp: noHp.trim(),
            alamat_lengkap: isSelfPickup
              ? alamatLengkap.trim() || `Ambil di Toko (${group.nama_toko})`
              : [
                  alamatLengkap.trim(),
                  kecamatan.trim() && !alamatLengkap.includes(kecamatan.trim())
                    ? `Kec. ${kecamatan.trim()}`
                    : '',
                  kabupaten.trim() && !alamatLengkap.includes(kabupaten.trim())
                    ? kabupaten.trim()
                    : '',
                ]
                  .filter(Boolean)
                  .join(', '),
            kode_pos: isSelfPickup ? undefined : kodePos,
            area_id: isSelfPickup ? undefined : areaId,
            latitude: isSelfPickup ? undefined : latitude,
            longitude: isSelfPickup ? undefined : longitude,
          },
          kurir: courier.kurir,
          layanan: courier.layanan,
          estimasi_hari: courier.estimasi,
          opsi_packing: packing,
          ongkir: shippingFee,
          metode_pembayaran: paymentMethod,
        });
        results.push(result);
      }

      clearCart();
      if (results.length === 1) {
        const single = results[0];
        router.replace({
          pathname: '/pembayaran/[pesananId]',
          params: {
            pesananId: single.pesanan.id,
            paymentUrl: single.payment_url,
            expiresAt: single.pesanan.expires_at,
            total: String(single.pesanan.total),
            metode: paymentMethod,
          },
        });
      } else {
        setBatchResults(results);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout gagal diproses.');
    } finally {
      setSubmitting(false);
    }
  };

  const orderItemsCard = (
    <Card className="gap-3">
      <View className="flex-row items-center justify-between border-b border-line pb-2">
        <View className="flex-row items-center gap-2">
          <Icon3D name="store" size={20} />
          <Text className="font-bold text-sm text-ink">
            Daftar Tanaman ({orderItems.reduce((sum, i) => sum + i.jumlah, 0)})
          </Text>
        </View>
        <Pressable
          onPress={() => goBack(router, '/')}
          className="rounded border border-border bg-canvas px-3 py-1.5"
        >
          <Text className="font-mono text-xs text-moss">+ Tambah</Text>
        </Pressable>
      </View>

      {orderItems.length === 0 ? (
        <Text className="font-body text-xs text-muted">
          Belum ada tanaman dipilih. Kembali ke katalog untuk menambahkan produk.
        </Text>
      ) : (
        <View className="gap-4">
          {storeGroups.map((group, groupIdx) => (
            <View
              key={group.storeKey}
              className={groupIdx > 0 ? 'gap-2.5 border-t border-line pt-3' : 'gap-2.5'}
            >
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-1.5">
                  <Icon3D name="store" size={16} />
                  <Text className="font-bold text-xs uppercase tracking-wider text-ink">
                    {group.nama_toko}
                  </Text>
                </View>
                <Text className="font-mono text-xs text-muted">
                  Subtotal {rupiah(group.subtotal)}
                </Text>
              </View>

              {group.items.map((item) => (
                <View key={item.tanaman_id} className="flex-row items-center gap-3">
                  <ProductThumb
                    fotoTanaman={item.foto_tanaman}
                    tanamanId={item.tanaman_id}
                    namaTanaman={item.nama_tanaman}
                    width={46}
                  />
                  <View className="flex-1 gap-0.5">
                    <Text className="font-medium text-base text-ink" numberOfLines={2}>
                      {item.nama_tanaman}
                    </Text>
                    <Text className="font-bold text-sm text-rust">
                      {rupiah(item.harga * item.jumlah)}
                    </Text>
                  </View>
                  {cartItems.length > 0 ? (
                    <View className="flex-row items-center gap-1.5">
                      <Pressable
                        onPress={() => updateCartQty(item.tanaman_id, -1)}
                        className="h-9 w-9 items-center justify-center rounded border border-border bg-canvas"
                      >
                        <Text className="font-bold text-base text-ink">-</Text>
                      </Pressable>
                      <Text className="w-6 text-center font-mono text-sm text-ink">
                        {item.jumlah}
                      </Text>
                      <Pressable
                        onPress={() => updateCartQty(item.tanaman_id, 1)}
                        className="h-9 w-9 items-center justify-center rounded border border-border bg-canvas"
                      >
                        <Text className="font-bold text-base text-ink">+</Text>
                      </Pressable>
                    </View>
                  ) : (
                    <View className="rounded bg-canvas px-2.5 py-1">
                      <Text className="font-mono text-sm text-muted">x{item.jumlah}</Text>
                    </View>
                  )}
                </View>
              ))}
            </View>
          ))}
        </View>
      )}
    </Card>
  );

  const handlePayAllBatch = async () => {
    const unpaid = batchResults.filter((r) => !paidBatchIds.includes(r.pesanan.id));
    if (unpaid.length === 0) return;
    setBatchPaying(true);
    setError('');
    try {
      const newlyPaid: string[] = [];
      for (const item of unpaid) {
        await confirmOrderPayment(item.pesanan.id);
        newlyPaid.push(item.pesanan.id);
      }
      setPaidBatchIds((prev) => Array.from(new Set([...prev, ...newlyPaid])));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sebagian pembayaran gagal dikonfirmasi.');
    } finally {
      setBatchPaying(false);
    }
  };

  if (batchResults.length > 0) {
    const batchTotal = batchResults.reduce((sum, r) => sum + r.pesanan.total, 0);
    const allBatchPaid = batchResults.every((r) => paidBatchIds.includes(r.pesanan.id));

    return (
      <SafeAreaView className="flex-1 bg-canvas dark:bg-canvas-dark">
        <View className="flex-row items-center justify-between border-b border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Kembali"
            onPress={() => router.replace('/pesanan')}
            className="h-9 w-9 items-center justify-center"
          >
            <Icon3D name="back" size={32} />
          </Pressable>
          <Text className="font-display text-[21px] text-ink dark:text-ink-dark">
            Ringkasan Tagihan
          </Text>
          <View className="h-9 w-9" />
        </View>

        <ScrollView
          className="flex-1"
          contentContainerClassName={
            isTablet ? 'mx-auto w-full max-w-3xl gap-4 p-6 pb-10' : 'gap-3 p-4 pb-8'
          }
        >
          <Card className="gap-2">
            <Text className="font-mono text-xs uppercase text-muted dark:text-muted-dark">
              Total Tagihan ({batchResults.length} Toko)
            </Text>
            <Text className="font-display text-3xl text-rust dark:text-rust-dark">
              {rupiah(batchTotal)}
            </Text>
            <Text className="font-body text-xs text-moss dark:text-moss-dark">
              Pesanan berhasil dibuat terpisah per toko. Anda dapat membayar sekaligus atau per toko.
            </Text>
          </Card>

          {error ? (
            <View className="flex-row items-center gap-2 rounded border border-rust/40 bg-paper p-3 dark:border-rust-dark/40 dark:bg-paper-dark">
              <Icon3D name="alert" size={20} />
              <Text className="flex-1 font-body text-xs text-rust dark:text-rust-dark">{error}</Text>
            </View>
          ) : null}

          {batchResults.map((res) => {
            const isPaid = paidBatchIds.includes(res.pesanan.id);
            return (
              <Card key={res.pesanan.id} className="gap-2.5">
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-2">
                    <Icon3D name="store" size={20} />
                    <Text className="font-bold text-sm text-ink dark:text-ink-dark">
                      {res.pesanan.nama_toko || 'Toko PlantLog'}
                    </Text>
                  </View>
                  <Text
                    className={`font-mono text-xs ${
                      isPaid ? 'text-leaf dark:text-leaf-dark' : 'text-rust dark:text-rust-dark'
                    }`}
                  >
                    {isPaid ? 'Lunas' : 'Menunggu Bayar'}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between border-t border-line pt-2 dark:border-line-dark">
                  <View>
                    <Text className="font-mono text-xs text-muted dark:text-muted-dark">
                      {res.pesanan.kode}
                    </Text>
                    <Text className="font-bold text-base text-ink dark:text-ink-dark">
                      {rupiah(res.pesanan.total)}
                    </Text>
                  </View>
                  <Button
                    title={isPaid ? 'Lihat Pesanan' : 'Bayar Toko Ini'}
                    size="sm"
                    variant={isPaid ? 'secondary' : 'primary'}
                    onPress={() =>
                      router.push(
                        isPaid
                          ? (`/pesanan/${res.pesanan.id}` as never)
                          : ({
                              pathname: '/pembayaran/[pesananId]',
                              params: {
                                pesananId: res.pesanan.id,
                                paymentUrl: res.payment_url,
                                expiresAt: res.pesanan.expires_at,
                                total: String(res.pesanan.total),
                                metode: paymentMethod,
                              },
                            } as never),
                      )
                    }
                  />
                </View>
              </Card>
            );
          })}

          {!allBatchPaid ? (
            <Button
              title="Bayar Semua Sekaligus"
              icon="check"
              loading={batchPaying}
              onPress={() => void handlePayAllBatch()}
            />
          ) : null}

          <Button
            title="Lihat Semua Pesanan"
            icon="receipt"
            variant="secondary"
            onPress={() => router.replace('/pesanan')}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-canvas">
      <View className="flex-row items-center justify-between border-b border-line bg-paper px-4 py-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => goBack(router, '/')}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="back" size={32} />
        </Pressable>
        <Text className="font-display text-lg text-ink">Checkout Pesanan</Text>
        <View className="h-9 w-9 items-center justify-center">
          <Icon3D name="shield" size={26} />
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName={
          isTablet
            ? 'mx-auto w-full max-w-6xl flex-row items-start gap-5 p-6 pb-10'
            : 'gap-3 p-4 pb-8'
        }
      >
        <View className={isTablet ? 'flex-1 gap-4' : 'gap-3'}>
        <Card className="gap-3">
          <View className="flex-row items-center gap-2">
            <Icon3D name={isSelfPickup ? 'person' : 'location'} size={24} />
            <Text className="font-bold text-sm text-ink">
              {isSelfPickup ? 'Data Pembeli' : 'Data Pembeli & Pengiriman'}
            </Text>
          </View>

          {!isSelfPickup ? (
            <View className="gap-2">
              <View className="flex-row items-center justify-between">
                <Text className="font-mono text-[10px] uppercase text-muted dark:text-muted-dark">
                  Pilih dari Buku Alamat ({savedAddresses.length})
                </Text>
                <Pressable onPress={() => router.push('/profile/alamat')}>
                  <Text className="font-mono text-[11px] text-leaf dark:text-leaf-dark">
                    + Kelola Alamat
                  </Text>
                </Pressable>
              </View>

              {savedAddresses.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerClassName="gap-2"
                >
                  {savedAddresses.map((addr) => {
                    const active = selectedAlamatId === addr.id;
                    return (
                      <Pressable
                        key={addr.id}
                        onPress={() => applySavedAddress(addr)}
                        className={`min-w-[160px] max-w-[220px] rounded-xl border p-2.5 ${
                          active
                            ? 'border-ink bg-ink/5 dark:border-leaf-dark dark:bg-leaf-dark/15'
                            : 'border-border bg-canvas dark:border-border-dark dark:bg-canvas-dark'
                        }`}
                      >
                        <Text
                          className="font-bold text-xs text-ink dark:text-ink-dark"
                          numberOfLines={1}
                        >
                          {addr.label} · {addr.penerima}
                        </Text>
                        <Text
                          className="mt-0.5 font-body text-[11px] text-muted dark:text-muted-dark"
                          numberOfLines={1}
                        >
                          {addr.kota}, {addr.provinsi}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : null}

              <Pressable
                accessibilityRole="button"
                onPress={() => setShowMapPicker((prev) => !prev)}
                className="flex-row items-center justify-between rounded-xl border border-leaf/40 bg-paper px-3 py-2.5 active:opacity-80 dark:border-leaf-dark/40 dark:bg-paper-dark"
              >
                <View className="flex-row items-center gap-2">
                  <Icon3D name="location" size={18} />
                  <Text className="font-bold text-xs text-leaf dark:text-leaf-dark">
                    {showMapPicker ? 'Tutup Peta' : 'Pilih Titik di Peta'}
                  </Text>
                </View>
                <Text className="font-mono text-[10px] text-muted dark:text-muted-dark">
                  {latitude != null && longitude != null
                    ? `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`
                    : 'Auto-isi'}
                </Text>
              </Pressable>

              {showMapPicker ? (
                <OpenStreetMapPicker
                  latitude={latitude}
                  longitude={longitude}
                  onSelectLocation={handleMapLocation}
                />
              ) : null}
            </View>
          ) : null}

          {!isSelfPickup ? (
            <View className="flex-row items-center gap-2 rounded border border-border bg-canvas px-3">
              <Icon3D name="tag" size={18} />
              <TextInput
                value={label}
                onChangeText={setLabel}
                placeholder="Label (Rumah / Kantor)"
                placeholderTextColor={colors.muted}
                className="h-10 flex-1 font-body text-sm text-ink"
              />
            </View>
          ) : null}

          <View className="flex-row items-center gap-2 rounded border border-border bg-canvas px-3">
            <Icon3D name="person" size={18} />
            <TextInput
              value={penerima}
              onChangeText={setPenerima}
              placeholder="Nama pembeli"
              placeholderTextColor={colors.muted}
              className="h-10 flex-1 font-body text-sm text-ink"
            />
          </View>

          <View className="flex-row items-center gap-2 rounded border border-border bg-canvas px-3">
            <Icon3D name="phone" size={18} />
            <TextInput
              value={noHp}
              onChangeText={setNoHp}
              keyboardType="phone-pad"
              placeholder="Nomor HP pembeli"
              placeholderTextColor={colors.muted}
              className="h-10 flex-1 font-body text-sm text-ink"
            />
          </View>

          {isSelfPickup ? (
            <View className="flex-row items-center gap-2 rounded border border-leaf/30 bg-leaf/5 px-3 py-2.5">
              <Icon3D name="store" size={18} />
              <Text className="flex-1 font-body text-xs text-ink">
                Pesanan diambil langsung di PlantLog Nursery tanpa ongkos kirim.
              </Text>
            </View>
          ) : (
            <View className="gap-2.5">
              <View className="flex-row gap-2">
                <View className="flex-1 flex-row items-center gap-2 rounded border border-border bg-canvas px-3 dark:border-border-dark dark:bg-canvas-dark">
                  <TextInput
                    value={kecamatan}
                    onChangeText={setKecamatan}
                    placeholder="Kecamatan"
                    placeholderTextColor={colors.muted}
                    className="h-10 flex-1 font-body text-sm text-ink dark:text-ink-dark"
                  />
                </View>
                <View className="flex-1 flex-row items-center gap-2 rounded border border-border bg-canvas px-3 dark:border-border-dark dark:bg-canvas-dark">
                  <TextInput
                    value={kabupaten}
                    onChangeText={setKabupaten}
                    placeholder="Kabupaten / Kota"
                    placeholderTextColor={colors.muted}
                    className="h-10 flex-1 font-body text-sm text-ink dark:text-ink-dark"
                  />
                </View>
              </View>
              <View className="flex-row items-start gap-2 rounded border border-border bg-canvas px-3 py-2 dark:border-border-dark dark:bg-canvas-dark">
                <View style={{ marginTop: 4 }}>
                  <Icon3D name="home" size={18} />
                </View>
                <TextInput
                  value={alamatLengkap}
                  onChangeText={setAlamatLengkap}
                  multiline
                  placeholder="Alamat lengkap (jalan, nomor rumah, RT/RW, kode pos)"
                  placeholderTextColor={colors.muted}
                  className="min-h-[60px] flex-1 font-body text-sm text-ink dark:text-ink-dark"
                />
              </View>
            </View>
          )}
        </Card>

        {!isTablet ? orderItemsCard : null}

        <Card className="gap-2.5">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <Icon3D name="truck" size={24} />
              <Text className="font-bold text-sm text-ink dark:text-ink-dark">Opsi Pengiriman</Text>
            </View>
            <Text className="font-mono text-[10px] text-muted dark:text-muted-dark">
              Berat {(totalWeightGram / 1000).toFixed(1)} kg
            </Text>
          </View>

          {availableCourierOptions.map((opt, idx) => {
            const active = selectedCourierIdx === idx;
            const orderItemsCard = (
    <Card className="gap-3">
      <View className="flex-row items-center justify-between border-b border-line pb-2">
        <View className="flex-row items-center gap-2">
          <Icon3D name="store" size={20} />
          <Text className="font-bold text-sm text-ink">
            Daftar Tanaman ({orderItems.reduce((sum, i) => sum + i.jumlah, 0)})
          </Text>
        </View>
        <Pressable
          onPress={() => goBack(router, '/')}
          className="rounded border border-border bg-canvas px-3 py-1.5"
        >
          <Text className="font-mono text-xs text-moss">+ Tambah</Text>
        </Pressable>
      </View>

      {orderItems.length === 0 ? (
        <Text className="font-body text-xs text-muted">
          Belum ada tanaman dipilih. Kembali ke katalog untuk menambahkan produk.
        </Text>
      ) : (
        <View className="gap-4">
          {storeGroups.map((group, groupIdx) => (
            <View
              key={group.storeKey}
              className={groupIdx > 0 ? 'gap-2.5 border-t border-line pt-3' : 'gap-2.5'}
            >
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-1.5">
                  <Icon3D name="store" size={16} />
                  <Text className="font-bold text-xs uppercase tracking-wider text-ink">
                    {group.nama_toko}
                  </Text>
                </View>
                <Text className="font-mono text-xs text-muted">
                  Subtotal {rupiah(group.subtotal)}
                </Text>
              </View>

              {group.items.map((item) => (
                <View key={item.tanaman_id} className="flex-row items-center gap-3">
                  <ProductThumb
                    fotoTanaman={item.foto_tanaman}
                    tanamanId={item.tanaman_id}
                    namaTanaman={item.nama_tanaman}
                    width={46}
                  />
                  <View className="flex-1 gap-0.5">
                    <Text className="font-medium text-base text-ink" numberOfLines={2}>
                      {item.nama_tanaman}
                    </Text>
                    <Text className="font-bold text-sm text-rust">
                      {rupiah(item.harga * item.jumlah)}
                    </Text>
                  </View>
                  {cartItems.length > 0 ? (
                    <View className="flex-row items-center gap-1.5">
                      <Pressable
                        onPress={() => updateCartQty(item.tanaman_id, -1)}
                        className="h-9 w-9 items-center justify-center rounded border border-border bg-canvas"
                      >
                        <Text className="font-bold text-base text-ink">-</Text>
                      </Pressable>
                      <Text className="w-6 text-center font-mono text-sm text-ink">
                        {item.jumlah}
                      </Text>
                      <Pressable
                        onPress={() => updateCartQty(item.tanaman_id, 1)}
                        className="h-9 w-9 items-center justify-center rounded border border-border bg-canvas"
                      >
                        <Text className="font-bold text-base text-ink">+</Text>
                      </Pressable>
                    </View>
                  ) : (
                    <View className="rounded bg-canvas px-2.5 py-1">
                      <Text className="font-mono text-sm text-muted">x{item.jumlah}</Text>
                    </View>
                  )}
                </View>
              ))}
            </View>
          ))}
        </View>
      )}
    </Card>
  );

  return (
              <Pressable
                key={`${opt.kurir}-${opt.layanan}`}
                disabled={opt.kurir === 'ambil_sendiri' && isPickupOutOfRange}
                onPress={() => setSelectedCourierIdx(idx)}
                className={`flex-row items-center justify-between rounded border p-3 ${
                  opt.kurir === 'ambil_sendiri' && isPickupOutOfRange
                    ? 'border-line bg-canvas opacity-50 dark:border-line-dark dark:bg-canvas-dark'
                    : active
                      ? 'border-leaf bg-leaf/5 dark:border-leaf-dark dark:bg-leaf-dark/15'
                      : 'border-line bg-canvas dark:border-line-dark dark:bg-canvas-dark'
                }`}
              >
                <View className="flex-1 flex-row items-center gap-2.5 pr-2">
                  <Icon3D name={opt.icon} size={22} />
                  <View className="flex-1">
                    <Text className="font-medium text-sm text-ink dark:text-ink-dark">
                      {opt.label}
                    </Text>
                    <Text className="font-mono text-xs text-muted dark:text-muted-dark">
                      {opt.kurir === 'ambil_sendiri'
                        ? isPickupOutOfRange
                          ? `Maks. ${MAX_SELF_PICKUP_KM} km (jarak ±${estimatedDistanceKm} km)`
                          : `${opt.estimasi} · Maks. ${MAX_SELF_PICKUP_KM} km`
                        : `Estimasi ${opt.estimasi}`}
                    </Text>
                  </View>
                </View>
                <View className="flex-row items-center gap-2">
                  <Text
                    className={`font-mono text-xs ${opt.fee === 0 ? 'text-moss' : 'text-ink'}`}
                  >
                    {opt.fee === 0 ? 'Gratis' : rupiah(opt.fee)}
                  </Text>
                  {active ? (
                    <Icon3D name="check" size={18} />
                  ) : (
                    <View className="h-[18px] w-[18px] rounded-full border-2 border-border" />
                  )}
                </View>
              </Pressable>
            );
          })}
        </Card>

        <Card className="gap-2.5">
          <View className="flex-row items-center gap-2">
            <Icon3D name="box" size={24} />
            <Text className="font-bold text-sm text-ink">Pelindung Tanaman</Text>
          </View>

          {availablePackingOptions.map((opt) => {
            const active = packing === opt.value;
            const orderItemsCard = (
    <Card className="gap-3">
      <View className="flex-row items-center justify-between border-b border-line pb-2">
        <View className="flex-row items-center gap-2">
          <Icon3D name="store" size={20} />
          <Text className="font-bold text-sm text-ink">
            Daftar Tanaman ({orderItems.reduce((sum, i) => sum + i.jumlah, 0)})
          </Text>
        </View>
        <Pressable
          onPress={() => goBack(router, '/')}
          className="rounded border border-border bg-canvas px-3 py-1.5"
        >
          <Text className="font-mono text-xs text-moss">+ Tambah</Text>
        </Pressable>
      </View>

      {orderItems.length === 0 ? (
        <Text className="font-body text-xs text-muted">
          Belum ada tanaman dipilih. Kembali ke katalog untuk menambahkan produk.
        </Text>
      ) : (
        <View className="gap-4">
          {storeGroups.map((group, groupIdx) => (
            <View
              key={group.storeKey}
              className={groupIdx > 0 ? 'gap-2.5 border-t border-line pt-3' : 'gap-2.5'}
            >
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-1.5">
                  <Icon3D name="store" size={16} />
                  <Text className="font-bold text-xs uppercase tracking-wider text-ink">
                    {group.nama_toko}
                  </Text>
                </View>
                <Text className="font-mono text-xs text-muted">
                  Subtotal {rupiah(group.subtotal)}
                </Text>
              </View>

              {group.items.map((item) => (
                <View key={item.tanaman_id} className="flex-row items-center gap-3">
                  <ProductThumb
                    fotoTanaman={item.foto_tanaman}
                    tanamanId={item.tanaman_id}
                    namaTanaman={item.nama_tanaman}
                    width={46}
                  />
                  <View className="flex-1 gap-0.5">
                    <Text className="font-medium text-base text-ink" numberOfLines={2}>
                      {item.nama_tanaman}
                    </Text>
                    <Text className="font-bold text-sm text-rust">
                      {rupiah(item.harga * item.jumlah)}
                    </Text>
                  </View>
                  {cartItems.length > 0 ? (
                    <View className="flex-row items-center gap-1.5">
                      <Pressable
                        onPress={() => updateCartQty(item.tanaman_id, -1)}
                        className="h-9 w-9 items-center justify-center rounded border border-border bg-canvas"
                      >
                        <Text className="font-bold text-base text-ink">-</Text>
                      </Pressable>
                      <Text className="w-6 text-center font-mono text-sm text-ink">
                        {item.jumlah}
                      </Text>
                      <Pressable
                        onPress={() => updateCartQty(item.tanaman_id, 1)}
                        className="h-9 w-9 items-center justify-center rounded border border-border bg-canvas"
                      >
                        <Text className="font-bold text-base text-ink">+</Text>
                      </Pressable>
                    </View>
                  ) : (
                    <View className="rounded bg-canvas px-2.5 py-1">
                      <Text className="font-mono text-sm text-muted">x{item.jumlah}</Text>
                    </View>
                  )}
                </View>
              ))}
            </View>
          ))}
        </View>
      )}
    </Card>
  );

  return (
              <Pressable
                key={opt.value}
                onPress={() => setPacking(opt.value)}
                className={`flex-row items-center justify-between rounded border p-3 ${
                  active ? 'border-leaf bg-leaf/5' : 'border-line bg-canvas'
                }`}
              >
                <View className="flex-1 flex-row items-center gap-2.5 pr-2">
                  <Icon3D name={opt.icon} size={22} />
                  <View className="flex-1">
                    <Text className="font-medium text-sm text-ink">{opt.label}</Text>
                    <Text className="font-body text-xs text-muted">{opt.desc}</Text>
                  </View>
                </View>
                <View className="flex-row items-center gap-2">
                  <Text className="font-mono text-xs text-moss">
                    {opt.fee === 0 ? 'Gratis' : rupiah(opt.fee)}
                  </Text>
                  {active ? (
                    <Icon3D name="check" size={18} />
                  ) : (
                    <View className="h-[18px] w-[18px] rounded-full border-2 border-border" />
                  )}
                </View>
              </Pressable>
            );
          })}
        </Card>

        <Card className="gap-2.5">
          <View className="flex-row items-center gap-2">
            <Icon3D name="wallet" size={24} />
            <Text className="font-bold text-sm text-ink">Metode Pembayaran</Text>
          </View>

          {paymentOptions.map((opt) => {
            const active = paymentMethod === opt.value;
            const orderItemsCard = (
    <Card className="gap-3">
      <View className="flex-row items-center justify-between border-b border-line pb-2">
        <View className="flex-row items-center gap-2">
          <Icon3D name="store" size={20} />
          <Text className="font-bold text-sm text-ink">
            Daftar Tanaman ({orderItems.reduce((sum, i) => sum + i.jumlah, 0)})
          </Text>
        </View>
        <Pressable
          onPress={() => goBack(router, '/')}
          className="rounded border border-border bg-canvas px-3 py-1.5"
        >
          <Text className="font-mono text-xs text-moss">+ Tambah</Text>
        </Pressable>
      </View>

      {orderItems.length === 0 ? (
        <Text className="font-body text-xs text-muted">
          Belum ada tanaman dipilih. Kembali ke katalog untuk menambahkan produk.
        </Text>
      ) : (
        <View className="gap-4">
          {storeGroups.map((group, groupIdx) => (
            <View
              key={group.storeKey}
              className={groupIdx > 0 ? 'gap-2.5 border-t border-line pt-3' : 'gap-2.5'}
            >
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-1.5">
                  <Icon3D name="store" size={16} />
                  <Text className="font-bold text-xs uppercase tracking-wider text-ink">
                    {group.nama_toko}
                  </Text>
                </View>
                <Text className="font-mono text-xs text-muted">
                  Subtotal {rupiah(group.subtotal)}
                </Text>
              </View>

              {group.items.map((item) => (
                <View key={item.tanaman_id} className="flex-row items-center gap-3">
                  <ProductThumb
                    fotoTanaman={item.foto_tanaman}
                    tanamanId={item.tanaman_id}
                    namaTanaman={item.nama_tanaman}
                    width={46}
                  />
                  <View className="flex-1 gap-0.5">
                    <Text className="font-medium text-base text-ink" numberOfLines={2}>
                      {item.nama_tanaman}
                    </Text>
                    <Text className="font-bold text-sm text-rust">
                      {rupiah(item.harga * item.jumlah)}
                    </Text>
                  </View>
                  {cartItems.length > 0 ? (
                    <View className="flex-row items-center gap-1.5">
                      <Pressable
                        onPress={() => updateCartQty(item.tanaman_id, -1)}
                        className="h-9 w-9 items-center justify-center rounded border border-border bg-canvas"
                      >
                        <Text className="font-bold text-base text-ink">-</Text>
                      </Pressable>
                      <Text className="w-6 text-center font-mono text-sm text-ink">
                        {item.jumlah}
                      </Text>
                      <Pressable
                        onPress={() => updateCartQty(item.tanaman_id, 1)}
                        className="h-9 w-9 items-center justify-center rounded border border-border bg-canvas"
                      >
                        <Text className="font-bold text-base text-ink">+</Text>
                      </Pressable>
                    </View>
                  ) : (
                    <View className="rounded bg-canvas px-2.5 py-1">
                      <Text className="font-mono text-sm text-muted">x{item.jumlah}</Text>
                    </View>
                  )}
                </View>
              ))}
            </View>
          ))}
        </View>
      )}
    </Card>
  );

  return (
              <Pressable
                key={opt.value}
                onPress={() => setPaymentMethod(opt.value)}
                className={`flex-row items-center justify-between rounded border p-3 ${
                  active ? 'border-leaf bg-leaf/5' : 'border-line bg-canvas'
                }`}
              >
                <View className="flex-1 flex-row items-center gap-2.5 pr-2">
                  <Icon3D name={opt.icon} size={22} />
                  <View className="flex-1">
                    <Text className="font-medium text-sm text-ink">{opt.label}</Text>
                    <Text className="font-body text-xs text-muted">{opt.desc}</Text>
                  </View>
                </View>
                {active ? (
                  <Icon3D name="check" size={18} />
                ) : (
                  <View className="h-[18px] w-[18px] rounded-full border-2 border-border" />
                )}
              </Pressable>
            );
          })}
        </Card>

        </View>

        <View
          className={isTablet ? 'gap-4' : 'gap-3'}
          style={isTablet ? { width: isWideTablet ? 380 : 320 } : undefined}
        >
          {isTablet ? orderItemsCard : null}

          <Card className="gap-2">
          <View className="flex-row items-center gap-2 pb-1">
            <Icon3D name="receipt" size={22} />
            <Text className="font-bold text-sm text-ink">Rincian Pembayaran</Text>
          </View>
          <View className="flex-row justify-between">
            <Text className="font-body text-xs text-muted">Subtotal Produk</Text>
            <Text className="font-body text-xs text-ink">{rupiah(subtotal)}</Text>
          </View>
          <View className="flex-row justify-between">
            <Text className="font-body text-xs text-muted">
              Ongkos Kirim ({isSelfPickup ? 'Ambil Sendiri' : `${courier.kurir.toUpperCase()} ${courier.layanan}`})
            </Text>
            <Text className={`font-body text-xs ${shippingFee === 0 ? 'text-moss' : 'text-ink'}`}>
              {shippingFee === 0 ? 'Gratis' : rupiah(shippingFee)}
            </Text>
          </View>
          <View className="flex-row justify-between">
            <Text className="font-body text-xs text-muted">Biaya Packing</Text>
            <Text className="font-body text-xs text-ink">{rupiah(packingFee)}</Text>
          </View>
          <View className="flex-row justify-between">
            <Text className="font-body text-xs text-muted">Metode Pembayaran</Text>
            <Text className="font-body text-xs text-ink">{selectedPayment.label}</Text>
          </View>
        </Card>

          {error ? (
            <View className="flex-row items-center gap-2 rounded border border-rust/40 bg-paper p-3">
              <Icon3D name="alert" size={20} />
              <Text className="flex-1 font-body text-xs text-rust">{error}</Text>
            </View>
          ) : null}

          {isTablet ? (
            <Card className="gap-3">
              <View className="flex-row items-center justify-between">
                <Text className="font-body text-xs text-muted">Total Pembayaran</Text>
                <Text className="font-bold text-xl text-rust">{rupiah(estimatedTotal)}</Text>
              </View>
              <Button
                title="Simpan Pesanan"
                icon="check"
                loading={submitting}
                onPress={() => void handleCheckout()}
              />
            </Card>
          ) : null}
        </View>
      </ScrollView>

      {!isTablet ? (
        <View className="flex-row items-center justify-between gap-3 border-t border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
          <View className="flex-1">
            <Text className="font-body text-xs text-muted dark:text-muted-dark">Total Pembayaran</Text>
            <Text className="font-bold text-xl text-rust dark:text-rust-dark" numberOfLines={1}>
              {rupiah(estimatedTotal)}
            </Text>
          </View>
          <View className="shrink-0">
            <Button
              title="Simpan Pesanan"
              icon="check"
              loading={submitting}
              onPress={() => void handleCheckout()}
            />
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}
