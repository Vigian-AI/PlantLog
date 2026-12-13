import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { rupiah } from '../../../shared/lib/format';
import { Button, Card } from '../../../shared/ui';
import { PaymentCountdown } from '../../pembayaran';
import { OrderStatusBadge } from '../components/OrderStatusBadge';
import {
  cancelOrder,
  completeOrder,
  getOrderDetail,
  inputOrderResi,
  processOrder,
  submitWarrantyClaim,
} from '../services/orderService';
import type { Order } from '../types';

export function OrderDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const orderId = id ?? '';

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [noResi, setNoResi] = useState('');
  const [claimNote, setClaimNote] = useState('');
  const [claimPhoto, setClaimPhoto] = useState('');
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

  const runAction = async (fn: () => Promise<unknown>, successText: string) => {
    setLoading(true);
    setError('');
    setMessage('');
    try {
      await fn();
      setMessage(successText);
      await loadOrder();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Aksi gagal dijalankan.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-canvas">
      <View className="flex-row items-center justify-between border-b border-line px-4 py-3">
        <Button title="Kembali" variant="ghost" onPress={() => router.back()} />
        <Text className="font-display text-lg text-ink">Detail Pesanan</Text>
        <View className="w-16" />
      </View>

      <ScrollView className="flex-1 p-4" contentContainerClassName="gap-4">
        {error ? (
          <View className="rounded border border-rust/40 bg-paper p-3">
            <Text className="font-body text-xs text-rust">{error}</Text>
          </View>
        ) : null}

        {message ? (
          <View className="rounded border border-leaf/40 bg-paper p-3">
            <Text className="font-body text-xs text-leaf">{message}</Text>
          </View>
        ) : null}

        {order ? (
          <>
            <Card className="gap-3">
              <View className="flex-row items-center justify-between">
                <Text className="font-mono text-xs text-muted">{order.kode}</Text>
                <OrderStatusBadge status={order.status} />
              </View>
              <Text className="font-display text-2xl text-ink">{rupiah(order.total)}</Text>
              {order.status === 'menunggu_bayar' ? (
                <PaymentCountdown expiresAt={order.expires_at} />
              ) : null}
              {order.no_resi ? (
                <Text className="font-mono text-xs text-moss">
                  Kurir {order.kurir?.toUpperCase()} · Resi: {order.no_resi}
                </Text>
              ) : null}
            </Card>

            <Card className="gap-2">
              <Text className="font-mono text-xs uppercase text-muted">Item Pesanan</Text>
              {(order.items ?? []).map((item, idx) => (
                <View key={item.id ?? idx} className="flex-row justify-between py-1">
                  <Text className="font-body text-sm text-ink">
                    {item.nama_tanaman} x{item.jumlah}
                  </Text>
                  <Text className="font-body text-sm text-ink">
                    {rupiah(item.harga * item.jumlah)}
                  </Text>
                </View>
              ))}
            </Card>

            {order.status === 'menunggu_bayar' ? (
              <Card className="gap-2">
                <Button
                  title="Lanjutkan Pembayaran"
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
                  title="Batalkan Pesanan"
                  variant="danger"
                  loading={loading}
                  onPress={() =>
                    void runAction(() => cancelOrder(order.id), 'Pesanan berhasil dibatalkan.')
                  }
                />
              </Card>
            ) : null}

            {order.status === 'dibayar' ? (
              <Card className="gap-2">
                <Text className="font-mono text-xs uppercase text-muted">Aksi Penjual</Text>
                <Button
                  title="Proses Pesanan"
                  loading={loading}
                  onPress={() =>
                    void runAction(() => processOrder(order.id), 'Pesanan ditandai diproses.')
                  }
                />
              </Card>
            ) : null}

            {(order.status === 'diproses' || order.status === 'dibayar') ? (
              <Card className="gap-3">
                <Text className="font-mono text-xs uppercase text-muted">Input Resi (Penjual)</Text>
                <TextInput
                  value={noResi}
                  onChangeText={setNoResi}
                  placeholder="Masukkan nomor resi pengiriman"
                  className="h-11 rounded border border-border bg-canvas px-3 font-body text-sm text-ink"
                />
                <Button
                  title="Kirim & Simpan Resi"
                  loading={loading}
                  onPress={() =>
                    void runAction(
                      () => inputOrderResi(order.id, noResi),
                      'Resi disimpan, status pesanan menjadi dikirim.',
                    )
                  }
                />
              </Card>
            ) : null}

            {order.status === 'dikirim' ? (
              <Card className="gap-2">
                <Button
                  title="Konfirmasi Tanaman Diterima"
                  loading={loading}
                  onPress={() =>
                    void runAction(() => completeOrder(order.id), 'Pesanan selesai.')
                  }
                />
              </Card>
            ) : null}

            {(order.status === 'dikirim' || order.status === 'selesai') ? (
              <Card className="gap-3">
                <Text className="font-mono text-xs uppercase text-muted">
                  Klaim Garansi Tiba Selamat
                </Text>
                <TextInput
                  value={claimNote}
                  onChangeText={setClaimNote}
                  placeholder="Jelaskan kondisi tanaman saat tiba"
                  className="h-11 rounded border border-border bg-canvas px-3 font-body text-sm text-ink"
                />
                <TextInput
                  value={claimPhoto}
                  onChangeText={setClaimPhoto}
                  placeholder="URL foto bukti kondisi tanaman"
                  className="h-11 rounded border border-border bg-canvas px-3 font-body text-sm text-ink"
                />
                <Button
                  title="Ajukan Klaim Garansi"
                  variant="secondary"
                  loading={loading}
                  onPress={() =>
                    void runAction(
                      () =>
                        submitWarrantyClaim(order.id, {
                          catatan: claimNote,
                          foto_bukti: claimPhoto,
                        }),
                      'Klaim garansi berhasil diajukan.',
                    )
                  }
                />
              </Card>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
