import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { rupiah } from '../../../shared/lib/format';
import { goBack } from '../../../shared/lib/navigation';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { colors } from '../../../shared/theme/colors';
import { Button, Card, Icon3D, type Icon3DName } from '../../../shared/ui';
import { useAuth } from '../../auth';
import { ProductThumb } from '../components/ProductThumb';
import { groupCartByStore, useCart, type CartItem } from '../services/cartStore';
import { createOrder } from '../services/orderService';
import type { PackingOption, PaymentMethod } from '../types';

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
    value: 'tunai',
    label: 'Tunai',
    desc: 'Pembayaran tunai langsung di toko',
    icon: 'wallet',
  },
  {
    value: 'tf',
    label: 'Transfer Bank (TF)',
    desc: 'Transfer ke rekening toko / Virtual Account',
    icon: 'bank',
  },
  {
    value: 'qris',
    label: 'QRIS',
    desc: 'Scan QRIS toko oleh pembeli',
    icon: 'qr',
  },
];

export function CheckoutScreen() {
  const router = useRouter();
  const { user } = useAuth();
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
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('tunai');
  const [label, setLabel] = useState('Rumah');
  const [penerima, setPenerima] = useState('');
  const [noHp, setNoHp] = useState('');
  const [alamatLengkap, setAlamatLengkap] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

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
  const subtotal = useMemo(
    () => orderItems.reduce((sum, item) => sum + item.harga * item.jumlah, 0),
    [orderItems],
  );
  const courier = courierOptions[selectedCourierIdx] ?? courierOptions[0];
  const isSelfPickup = courier.kurir === 'ambil_sendiri';
  const shippingFee = courier.fee;
  const packingFee = useMemo(
    () => packingOptions.find((opt) => opt.value === packing)?.fee ?? 0,
    [packing],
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
              : alamatLengkap.trim(),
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
        router.replace('/pesanan');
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
            <View className="flex-row items-start gap-2 rounded border border-border bg-canvas px-3 py-2">
              <View style={{ marginTop: 4 }}>
                <Icon3D name="home" size={18} />
              </View>
              <TextInput
                value={alamatLengkap}
                onChangeText={setAlamatLengkap}
                multiline
                placeholder="Alamat lengkap, kecamatan, kota, kode pos"
                placeholderTextColor={colors.muted}
                className="min-h-[60px] flex-1 font-body text-sm text-ink"
              />
            </View>
          )}
        </Card>

        {!isTablet ? orderItemsCard : null}

        <Card className="gap-2.5">
          <View className="flex-row items-center gap-2">
            <Icon3D name="truck" size={24} />
            <Text className="font-bold text-sm text-ink">Opsi Pengiriman</Text>
          </View>

          {courierOptions.map((opt, idx) => {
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
                onPress={() => setSelectedCourierIdx(idx)}
                className={`flex-row items-center justify-between rounded border p-3 ${
                  active ? 'border-leaf bg-leaf/5' : 'border-line bg-canvas'
                }`}
              >
                <View className="flex-row items-center gap-2.5">
                  <Icon3D name={opt.icon} size={22} />
                  <View>
                    <Text className="font-medium text-sm text-ink">{opt.label}</Text>
                    <Text className="font-mono text-xs text-muted">
                      {opt.kurir === 'ambil_sendiri' ? opt.estimasi : `Estimasi ${opt.estimasi}`}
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

          {packingOptions.map((opt) => {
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
        <View className="flex-row items-center justify-between border-t border-line bg-paper px-4 py-3">
          <View>
            <Text className="font-body text-xs text-muted">Total Pembayaran</Text>
            <Text className="font-bold text-xl text-rust">{rupiah(estimatedTotal)}</Text>
          </View>
          <View className="w-44">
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
