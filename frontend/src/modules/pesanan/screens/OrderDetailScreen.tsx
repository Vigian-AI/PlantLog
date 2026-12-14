import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { rupiah } from '../../../shared/lib/format';
import { goBack } from '../../../shared/lib/navigation';
import { notifyOrderStatusUpdate } from '../../../shared/lib/notifications';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { colors } from '../../../shared/theme/colors';
import { Button, Card, Icon3D, type Icon3DName } from '../../../shared/ui';
import { PaymentCountdown } from '../../pembayaran';
import { OrderStatusBadge } from '../components/OrderStatusBadge';
import { ProductThumb } from '../components/ProductThumb';
import {
  cancelOrder,
  completeOrder,
  confirmOrderPayment,
  getOrderDetail,
  inputOrderResi,
  processOrder,
  trackOrder,
} from '../services/orderService';
import type { Order, OrderStatus, OrderTracking } from '../types';

const stepperSteps: {
  key: string;
  label: string;
  icon: Icon3DName;
}[] = [
  { key: 'bayar', label: 'Bayar', icon: 'wallet' },
  { key: 'kemas', label: 'Dikemas', icon: 'box' },
  { key: 'kirim', label: 'Dikirim', icon: 'truck' },
  { key: 'selesai', label: 'Selesai', icon: 'check' },
];

function stepProgressIndex(status: OrderStatus): number {
  switch (status) {
    case 'menunggu_bayar':
      return 0;
    case 'dibayar':
    case 'diproses':
      return 1;
    case 'dikirim':
      return 2;
    case 'selesai':
      return 3;
    default:
      return -1;
  }
}

const statusHeadline: Record<
  OrderStatus,
  { title: string; subtitle: string; icon3d: Icon3DName }
> = {
  menunggu_bayar: {
    title: 'Menunggu Pembayaran',
    subtitle: 'Selesaikan pembayaran sebelum batas waktu berakhir.',
    icon3d: 'wallet',
  },
  dibayar: {
    title: 'Pembayaran Diterima',
    subtitle: 'Menunggu penjual menyiapkan tanaman untuk dikirim.',
    icon3d: 'wallet',
  },
  diproses: {
    title: 'Pesanan Sedang Dikemas',
    subtitle: 'Tanaman sedang disiapkan dengan pelindung pengiriman.',
    icon3d: 'box',
  },
  dikirim: {
    title: 'Pesanan Dalam Perjalanan',
    subtitle: 'Pantau resi atau konfirmasi jika tanaman sudah tiba.',
    icon3d: 'truck',
  },
  selesai: {
    title: 'Pesanan Selesai',
    subtitle: 'Terima kasih telah merawat tanaman bersama PlantLog.',
    icon3d: 'shield',
  },
  dibatalkan: {
    title: 'Pesanan Dibatalkan',
    subtitle: 'Pesanan dibatalkan dan stok tanaman telah dikembalikan.',
    icon3d: 'box',
  },
  kedaluwarsa: {
    title: 'Pembayaran Kedaluwarsa',
    subtitle: 'Batas waktu pembayaran telah habis.',
    icon3d: 'alarm',
  },
};

export function OrderDetailScreen() {
  const router = useRouter();
  const { isTablet, isWideTablet } = useResponsive();
  const { id } = useLocalSearchParams<{ id: string }>();
  const orderId = id ?? '';

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [noResi, setNoResi] = useState('');
  const [tracking, setTracking] = useState<OrderTracking | null>(null);
  const [message, setMessage] = useState('');

  const loadOrder = useCallback(async () => {
    if (!orderId) {
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await getOrderDetail(orderId);
      setOrder(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat detail pesanan.');
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    if (!orderId) {
      return;
    }
    let active = true;
    getOrderDetail(orderId)
      .then((data) => {
        if (active) {
          setOrder(data);
          setError('');
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Gagal memuat detail pesanan.');
        }
      });
    return () => {
      active = false;
    };
  }, [orderId]);

  const handleTrackOrder = async () => {
    if (!order) {
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await trackOrder(order.id);
      setTracking(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal melacak pengiriman.');
    } finally {
      setLoading(false);
    }
  };

  const runAction = async (fn: () => Promise<unknown>, successText: string) => {
    setLoading(true);
    setError('');
    setMessage('');
    try {
      await fn();
      setMessage(successText);
      if (order?.kode) {
        void notifyOrderStatusUpdate(order.kode, successText);
      }
      await loadOrder();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Aksi gagal dijalankan.');
    } finally {
      setLoading(false);
    }
  };

  const hero = order ? statusHeadline[order.status] : null;
  const activeStep = order ? stepProgressIndex(order.status) : -1;

  return (
    <SafeAreaView className="flex-1 bg-canvas">
      <View className="flex-row items-center justify-between border-b border-line bg-paper px-4 py-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => goBack(router, '/pesanan')}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="back" size={32} />
        </Pressable>
        <Text className="font-display text-lg text-ink">Rincian Pesanan</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Muat ulang"
          onPress={() => void loadOrder()}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="refresh" size={30} />
        </Pressable>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName={
          isTablet ? 'mx-auto w-full max-w-5xl gap-4 p-6 pb-10' : 'gap-3 p-4 pb-8'
        }
      >
        {error ? (
          <View className="flex-row items-center gap-2 rounded border border-rust/40 bg-paper p-3">
            <Icon3D name="alert" size={20} />
            <Text className="flex-1 font-body text-xs text-rust">{error}</Text>
          </View>
        ) : null}

        {message ? (
          <View className="flex-row items-center gap-2 rounded border border-leaf/40 bg-paper p-3">
            <Icon3D name="check" size={20} />
            <Text className="flex-1 font-body text-xs text-leaf">{message}</Text>
          </View>
        ) : null}

        {order && hero ? (
          <View className={isTablet ? 'flex-row items-start gap-5' : 'gap-3'}>
            <View className={isTablet ? 'flex-1 gap-4' : 'gap-3'}>
            <Card className="gap-3">
              <View className="flex-row items-center gap-3">
                <View className="h-12 w-12 items-center justify-center rounded-full bg-canvas">
                  <Icon3D name={hero.icon3d} size={36} />
                </View>
                <View className="flex-1">
                  <Text className="font-bold text-base text-ink">{hero.title}</Text>
                  <Text className="font-body text-xs text-muted">{hero.subtitle}</Text>
                </View>
              </View>

              <View className="flex-row items-center justify-between border-t border-line pt-2">
                <Text className="font-mono text-xs text-muted">{order.kode}</Text>
                <OrderStatusBadge status={order.status} />
              </View>

              {order.status === 'menunggu_bayar' ? (
                <PaymentCountdown expiresAt={order.expires_at} />
              ) : null}
            </Card>

            {activeStep >= 0 ? (
              <Card className="gap-2">
                <View className="flex-row items-center justify-between">
                  {stepperSteps.map((step, idx) => {
                    const reached = idx <= activeStep;
                    return (
                      <View key={step.key} className="flex-1 items-center gap-1">
                        <View
                          className={`h-9 w-9 items-center justify-center rounded-full border ${
                            reached
                              ? 'border-leaf bg-leaf/15'
                              : 'border-border bg-canvas opacity-45'
                          }`}
                        >
                          <Icon3D name={step.icon} size={20} />
                        </View>
                        <Text
                          className={`font-mono text-[10px] ${
                            reached ? 'text-ink' : 'text-muted'
                          }`}
                        >
                          {step.label}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </Card>
            ) : null}

            <Card className="gap-2.5">
              <View className="flex-row items-center gap-2">
                <Icon3D
                  name={order.kurir === 'ambil_sendiri' ? 'person' : 'location'}
                  size={22}
                />
                <Text className="font-bold text-sm text-ink">
                  {order.kurir === 'ambil_sendiri' ? 'Data Pembeli' : 'Info Pengiriman'}
                </Text>
              </View>
              <View className="pl-6 gap-0.5">
                <Text className="font-medium text-sm text-ink">
                  {order.alamat_kirim.penerima} ({order.alamat_kirim.no_hp})
                </Text>
                <Text className="font-body text-xs text-muted">
                  {order.alamat_kirim.alamat_lengkap}
                </Text>
              </View>

              {order.kurir || order.no_resi ? (
                <View className="mt-1 flex-row items-center justify-between border-t border-line pt-2.5">
                  <View className="flex-row items-center gap-2">
                    <Icon3D
                      name={order.kurir === 'ambil_sendiri' ? 'store' : 'truck'}
                      size={20}
                    />
                    <Text className="font-mono text-xs text-moss">
                      {order.kurir === 'ambil_sendiri'
                        ? 'Ambil Sendiri (Tanpa Ongkir)'
                        : `${order.kurir?.toUpperCase()} ${order.layanan ?? ''}`}
                      {order.no_resi ? ` · ${order.no_resi}` : ''}
                    </Text>
                  </View>
                  {order.no_resi ? (
                    <Pressable
                      onPress={() => void handleTrackOrder()}
                      className="flex-row items-center gap-1 rounded border border-border bg-canvas px-2.5 py-1"
                    >
                      <Icon3D name="location" size={15} />
                      <Text className="font-medium text-xs text-ink">Lacak</Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </Card>

            {tracking ? (
              <Card className="gap-2">
                <View className="flex-row items-center gap-2">
                  <Icon3D name="truck" size={20} />
                  <Text className="font-bold text-sm text-ink">
                    Riwayat Pengiriman ({tracking.status ?? 'Dalam Perjalanan'})
                  </Text>
                </View>
                {(tracking.riwayat ?? []).length === 0 ? (
                  <Text className="font-body text-xs text-muted">
                    Belum ada pembaruan status dari kurir.
                  </Text>
                ) : (
                  (tracking.riwayat ?? []).map((ev, idx) => (
                    <View key={`${ev.waktu}-${idx}`} className="border-l-2 border-moss py-1 pl-3">
                      <Text className="font-mono text-[11px] text-muted">{ev.waktu}</Text>
                      <Text className="font-body text-xs text-ink">{ev.keterangan}</Text>
                    </View>
                  ))
                )}
              </Card>
            ) : null}

            {!isTablet ? (
            <Card className="gap-2.5">
              <View className="flex-row items-center gap-2 border-b border-line pb-2">
                <Icon3D name="store" size={20} />
                <Text className="font-bold text-sm text-ink">PlantLog Nursery</Text>
              </View>

              {(order.items ?? []).map((item, idx) => (
                <View key={item.id ?? idx} className="flex-row items-center gap-3 py-1">
                  <ProductThumb
                    fotoTanaman={item.foto_tanaman}
                    tanamanId={item.tanaman_id}
                    namaTanaman={item.nama_tanaman}
                    width={42}
                  />
                  <View className="flex-1">
                    <Text className="font-medium text-sm text-ink">{item.nama_tanaman}</Text>
                    <Text className="font-mono text-[11px] text-muted">x{item.jumlah}</Text>
                  </View>
                  <Text className="font-body text-sm text-ink">
                    {rupiah(item.harga * item.jumlah)}
                  </Text>
                </View>
              ))}

              <View className="gap-1.5 border-t border-line pt-2.5">
                <View className="flex-row justify-between">
                  <Text className="font-body text-xs text-muted">Subtotal</Text>
                  <Text className="font-body text-xs text-ink">{rupiah(order.subtotal)}</Text>
                </View>
                <View className="flex-row justify-between">
                  <Text className="font-body text-xs text-muted">Biaya Packing</Text>
                  <Text className="font-body text-xs text-ink">{rupiah(order.biaya_packing)}</Text>
                </View>
                <View className="flex-row justify-between">
                  <Text className="font-body text-xs text-muted">Ongkir</Text>
                  <Text
                    className={`font-body text-xs ${order.ongkir === 0 ? 'text-moss' : 'text-ink'}`}
                  >
                    {order.ongkir === 0 ? 'Gratis' : rupiah(order.ongkir)}
                  </Text>
                </View>
                <View className="mt-1 flex-row justify-between border-t border-line pt-2">
                  <Text className="font-bold text-sm text-ink">Total Pesanan</Text>
                  <Text className="font-bold text-base text-rust">{rupiah(order.total)}</Text>
                </View>
              </View>
            </Card>
            ) : null}

            {order.status === 'dibayar' ? (
              <Card className="gap-2">
                <View className="flex-row items-center gap-2">
                  <Icon3D name="store" size={20} />
                  <Text className="font-bold text-sm text-ink">Aksi Penjual</Text>
                </View>
                <Button
                  title="Proses Pesanan"
                  icon="box"
                  loading={loading}
                  onPress={() =>
                    void runAction(() => processOrder(order.id), 'Pesanan ditandai diproses.')
                  }
                />
              </Card>
            ) : null}

            {(order.status === 'diproses' || order.status === 'dibayar') ? (
              order.kurir === 'ambil_sendiri' ? (
                <Card className="gap-3">
                  <View className="flex-row items-center gap-2">
                    <Icon3D name="store" size={20} />
                    <Text className="font-bold text-sm text-ink">Pengambilan di Toko</Text>
                  </View>
                  <Button
                    title="Serahkan ke Pembeli & Selesaikan"
                    icon="check"
                    loading={loading}
                    onPress={() =>
                      void runAction(
                        () => completeOrder(order.id),
                        'Pesanan telah diserahkan dan ditandai selesai.',
                      )
                    }
                  />
                </Card>
              ) : (
                <Card className="gap-3">
                  <View className="flex-row items-center gap-2">
                    <Icon3D name="receipt" size={20} />
                    <Text className="font-bold text-sm text-ink">Input Resi (Penjual)</Text>
                  </View>
                  <TextInput
                    value={noResi}
                    onChangeText={setNoResi}
                    placeholder="Masukkan nomor resi pengiriman"
                    placeholderTextColor={colors.muted}
                    className="h-11 rounded border border-border bg-canvas px-3 font-body text-sm text-ink"
                  />
                  <Button
                    title="Kirim & Simpan Resi"
                    icon="send"
                    loading={loading}
                    onPress={() =>
                      void runAction(
                        () => inputOrderResi(order.id, noResi),
                        'Resi disimpan, status pesanan menjadi dikirim.',
                      )
                    }
                  />
                </Card>
              )
            ) : null}
            </View>

            {isTablet ? (
              <View className="gap-4" style={{ width: isWideTablet ? 380 : 320 }}>
                <Card className="gap-2.5">
                  <View className="flex-row items-center gap-2 border-b border-line pb-2">
                    <Icon3D name="store" size={20} />
                    <Text className="font-bold text-sm text-ink">PlantLog Nursery</Text>
                  </View>

                  {(order.items ?? []).map((item, idx) => (
                    <View key={item.id ?? idx} className="flex-row items-center gap-3 py-1">
                      <ProductThumb
                        fotoTanaman={item.foto_tanaman}
                        tanamanId={item.tanaman_id}
                        namaTanaman={item.nama_tanaman}
                        width={42}
                      />
                      <View className="flex-1">
                        <Text className="font-medium text-sm text-ink">{item.nama_tanaman}</Text>
                        <Text className="font-mono text-[11px] text-muted">x{item.jumlah}</Text>
                      </View>
                      <Text className="font-body text-sm text-ink">
                        {rupiah(item.harga * item.jumlah)}
                      </Text>
                    </View>
                  ))}

                  <View className="gap-1.5 border-t border-line pt-2.5">
                    <View className="flex-row justify-between">
                      <Text className="font-body text-xs text-muted">Subtotal</Text>
                      <Text className="font-body text-xs text-ink">{rupiah(order.subtotal)}</Text>
                    </View>
                    <View className="flex-row justify-between">
                      <Text className="font-body text-xs text-muted">Biaya Packing</Text>
                      <Text className="font-body text-xs text-ink">
                        {rupiah(order.biaya_packing)}
                      </Text>
                    </View>
                    <View className="flex-row justify-between">
                      <Text className="font-body text-xs text-muted">Ongkir</Text>
                      <Text
                        className={`font-body text-xs ${order.ongkir === 0 ? 'text-moss' : 'text-ink'}`}
                      >
                        {order.ongkir === 0 ? 'Gratis' : rupiah(order.ongkir)}
                      </Text>
                    </View>
                    <View className="mt-1 flex-row justify-between border-t border-line pt-2">
                      <Text className="font-bold text-sm text-ink">Total Pesanan</Text>
                      <Text className="font-bold text-base text-rust">{rupiah(order.total)}</Text>
                    </View>
                  </View>
                </Card>

                {order.status === 'menunggu_bayar' ? (
                  <Card className="gap-2">
                    <Button
                      title="Konfirmasi Pembayaran Diterima"
                      icon="check"
                      loading={loading}
                      onPress={() =>
                        void runAction(
                          () => confirmOrderPayment(order.id),
                          'Pembayaran dikonfirmasi lunas.',
                        )
                      }
                    />
                    <Button
                      title="Detail Tagihan"
                      icon="wallet"
                      variant="secondary"
                      onPress={() =>
                        router.push({
                          pathname: '/pembayaran/[pesananId]',
                          params: {
                            pesananId: order.id,
                            expiresAt: order.expires_at,
                            total: String(order.total),
                          },
                        })
                      }
                    />
                    <Button
                      title="Batalkan"
                      icon="close"
                      variant="danger"
                      loading={loading}
                      onPress={() =>
                        void runAction(() => cancelOrder(order.id), 'Pesanan berhasil dibatalkan.')
                      }
                    />
                  </Card>
                ) : null}

                {order.status === 'dikirim' ? (
                  <Card className="gap-2">
                    <Button
                      title="Tandai Selesai"
                      icon="check"
                      loading={loading}
                      onPress={() =>
                        void runAction(
                          () => completeOrder(order.id),
                          'Pesanan ditandai selesai.',
                        )
                      }
                    />
                  </Card>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      {!isTablet && order?.status === 'menunggu_bayar' ? (
        <View className="gap-2 border-t border-line bg-paper px-4 py-3">
          <Button
            title="Konfirmasi Pembayaran Diterima"
            icon="check"
            loading={loading}
            onPress={() =>
              void runAction(
                () => confirmOrderPayment(order.id),
                'Pembayaran dikonfirmasi lunas.',
              )
            }
          />
          <View className="flex-row gap-2">
            <View className="flex-1">
              <Button
                title="Batalkan"
                icon="close"
                variant="danger"
                loading={loading}
                onPress={() =>
                  void runAction(() => cancelOrder(order.id), 'Pesanan berhasil dibatalkan.')
                }
              />
            </View>
            <View className="flex-1">
              <Button
                title="Detail Tagihan"
                icon="wallet"
                variant="secondary"
                onPress={() =>
                  router.push({
                    pathname: '/pembayaran/[pesananId]',
                    params: {
                      pesananId: order.id,
                      expiresAt: order.expires_at,
                      total: String(order.total),
                    },
                  })
                }
              />
            </View>
          </View>
        </View>
      ) : null}

      {!isTablet && order?.status === 'dikirim' ? (
        <View className="border-t border-line bg-paper px-4 py-3">
          <Button
            title="Tandai Selesai"
            icon="check"
            loading={loading}
            onPress={() => void runAction(() => completeOrder(order.id), 'Pesanan selesai.')}
          />
        </View>
      ) : null}
    </SafeAreaView>
  );
}
