import { useCallback, useEffect, useState } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { rupiah } from '../../../shared/lib/format';
import { colors } from '../../../shared/theme/colors';
import { Badge, Button, Card } from '../../../shared/ui';
import { PaymentCountdown } from '../components/PaymentCountdown';
import { fetchPaymentStatus } from '../services/paymentService';
import type { Payment } from '../types';

const statusLabels: Record<Payment['status'], { label: string; tone: 'neutral' | 'moss' | 'rust' }> = {
  pending: { label: 'Menunggu Pembayaran', tone: 'rust' },
  paid: { label: 'Sudah Dibayar', tone: 'moss' },
  failed: { label: 'Pembayaran Gagal', tone: 'rust' },
  expired: { label: 'Kedaluwarsa', tone: 'neutral' },
};

export function PaymentScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    pesananId: string;
    paymentUrl?: string;
    expiresAt?: string;
    total?: string;
  }>();

  const pesananId = params.pesananId ?? '';
  const [payment, setPayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const refreshStatus = useCallback(async () => {
    if (!pesananId) {
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await fetchPaymentStatus(pesananId);
      setPayment(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memeriksa status pembayaran.');
    } finally {
      setLoading(false);
    }
  }, [pesananId]);

  useEffect(() => {
    if (!pesananId) {
      return;
    }
    let active = true;
    fetchPaymentStatus(pesananId)
      .then((data) => {
        if (active) {
          setPayment(data);
          setError('');
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Gagal memeriksa status pembayaran.');
        }
      });
    return () => {
      active = false;
    };
  }, [pesananId]);

  const paymentUrl = payment?.payment_url ?? params.paymentUrl ?? '';
  const totalAmount = payment?.jumlah ?? (params.total ? Number(params.total) : 0);
  const badgeInfo = statusLabels[payment?.status ?? 'pending'];

  const openGateway = async () => {
    if (!paymentUrl) {
      setError('Tautan halaman pembayaran belum tersedia.');
      return;
    }
    const supported = await Linking.canOpenURL(paymentUrl);
    if (!supported) {
      setError('Tidak dapat membuka browser untuk halaman pembayaran.');
      return;
    }
    await Linking.openURL(paymentUrl);
  };

  return (
    <SafeAreaView className="flex-1 bg-canvas">
      <View className="flex-row items-center justify-between border-b border-line px-4 py-3">
        <Button title="Kembali" variant="ghost" onPress={() => router.back()} />
        <Text className="font-display text-lg text-ink">Pembayaran</Text>
        <View className="w-16" />
      </View>

      <ScrollView className="flex-1 p-4" contentContainerClassName="gap-4">
        <Card className="gap-3">
          <View className="flex-row items-center justify-between">
            <Text className="font-mono text-xs uppercase text-muted">Status Transaksi</Text>
            <Badge tone={badgeInfo.tone}>{badgeInfo.label}</Badge>
          </View>

          <Text className="font-display text-2xl text-ink">{rupiah(totalAmount)}</Text>

          {payment?.referensi ? (
            <Text className="font-mono text-xs text-muted">Ref: {payment.referensi}</Text>
          ) : null}

          <PaymentCountdown expiresAt={params.expiresAt} />
        </Card>

        {error ? (
          <View className="rounded border border-rust/40 bg-paper p-3">
            <Text className="font-body text-xs text-rust">{error}</Text>
          </View>
        ) : null}

        <Card className="gap-3">
          <View className="flex-row items-center gap-2">
            <Ionicons name="shield-checkmark-outline" size={20} color={colors.leaf} />
            <Text className="font-medium text-sm text-ink">
              Pembayaran diverifikasi otomatis oleh server
            </Text>
          </View>
          <Text className="font-body text-xs leading-5 text-muted">
            Buka halaman Midtrans Sandbox untuk menyelesaikan pembayaran (QRIS, e-wallet, atau VA).
            Setelah selesai, tekan tombol Cek Status Pembayaran.
          </Text>

          {payment?.status !== 'paid' && payment?.status !== 'expired' ? (
            <Button title="Buka Halaman Pembayaran" onPress={() => void openGateway()} />
          ) : null}

          <Button
            title="Cek Status Pembayaran"
            variant="secondary"
            loading={loading}
            onPress={() => void refreshStatus()}
          />

          <Button
            title="Lihat Detail Pesanan"
            variant="ghost"
            onPress={() => router.replace(`/pesanan/${pesananId}`)}
          />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
