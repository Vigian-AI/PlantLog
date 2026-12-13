import { useCallback, useEffect, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, type WebViewNavigation } from 'react-native-webview';
import { rupiah } from '../../../shared/lib/format';
import { notifyOrderStatusUpdate } from '../../../shared/lib/notifications';
import { Badge, Button, Card, Icon3D, type Icon3DName } from '../../../shared/ui';
import { PaymentCountdown } from '../components/PaymentCountdown';
import { fetchPaymentStatus } from '../services/paymentService';
import type { Payment } from '../types';

const statusLabels: Record<
  Payment['status'],
  { label: string; tone: 'neutral' | 'moss' | 'rust'; icon: Icon3DName }
> = {
  pending: { label: 'Menunggu Pembayaran', tone: 'rust', icon: 'alarm' },
  paid: { label: 'Sudah Dibayar', tone: 'moss', icon: 'check' },
  failed: { label: 'Pembayaran Gagal', tone: 'rust', icon: 'close' },
  expired: { label: 'Kedaluwarsa', tone: 'neutral', icon: 'alarm' },
};

const supportedChannels: { label: string; icon: Icon3DName }[] = [
  { label: 'QRIS', icon: 'qr' },
  { label: 'Virtual Account', icon: 'bank' },
  { label: 'E-Wallet', icon: 'wallet' },
];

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
  const [showWebView, setShowWebView] = useState(false);

  const refreshStatus = useCallback(async () => {
    if (!pesananId) {
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await fetchPaymentStatus(pesananId);
      setPayment(data);
      if (data.status === 'paid') {
        void notifyOrderStatusUpdate(data.referensi || pesananId, 'Pembayaran berhasil dikonfirmasi.');
      }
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

  const openExternalGateway = async () => {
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

  const openGateway = async () => {
    if (!paymentUrl) {
      setError('Tautan halaman pembayaran belum tersedia.');
      return;
    }
    if (Platform.OS !== 'web') {
      setError('');
      setShowWebView(true);
      return;
    }
    await openExternalGateway();
  };

  const handleWebViewNavigation = (navState: WebViewNavigation) => {
    const url = navState.url.toLowerCase();
    if (
      url.includes('transaction_status=settlement') ||
      url.includes('transaction_status=capture') ||
      url.includes('status_code=200') ||
      url.includes('/finish')
    ) {
      setShowWebView(false);
      void refreshStatus();
    }
  };

  if (showWebView && paymentUrl) {
    return (
      <SafeAreaView className="flex-1 bg-canvas">
        <View className="flex-row items-center justify-between border-b border-line bg-paper px-4 py-3">
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setShowWebView(false);
              void refreshStatus();
            }}
            className="h-9 w-9 items-center justify-center"
          >
            <Icon3D name="close" size={28} />
          </Pressable>
          <Text className="font-display text-lg text-ink">Midtrans Sandbox</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void refreshStatus()}
            className="h-9 w-9 items-center justify-center"
          >
            <Icon3D name="refresh" size={28} />
          </Pressable>
        </View>
        <WebView
          source={{ uri: paymentUrl }}
          onNavigationStateChange={handleWebViewNavigation}
          startInLoadingState
          className="flex-1"
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-canvas">
      <View className="flex-row items-center justify-between border-b border-line bg-paper px-4 py-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => router.back()}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="back" size={32} />
        </Pressable>
        <Text className="font-display text-lg text-ink">Pembayaran</Text>
        <View className="h-9 w-9 items-center justify-center">
          <Icon3D name="shield" size={26} />
        </View>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="gap-3 p-4">
        <Card className="gap-3 border-l-4 border-l-rust">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <Icon3D name="wallet" size={26} />
              <Text className="font-mono text-xs uppercase text-muted">Total Tagihan</Text>
            </View>
            <Badge tone={badgeInfo.tone}>{badgeInfo.label}</Badge>
          </View>

          <Text className="font-display text-3xl text-ink">{rupiah(totalAmount)}</Text>

          {payment?.referensi ? (
            <View className="flex-row items-center gap-1.5">
              <Icon3D name="receipt" size={16} />
              <Text className="font-mono text-xs text-muted">{payment.referensi}</Text>
            </View>
          ) : null}

          <PaymentCountdown expiresAt={params.expiresAt} />
        </Card>

        {error ? (
          <View className="flex-row items-center gap-2 rounded border border-rust/40 bg-paper p-3">
            <Icon3D name="alert" size={20} />
            <Text className="flex-1 font-body text-xs text-rust">{error}</Text>
          </View>
        ) : null}

        <Card className="gap-3">
          <View className="flex-row items-center gap-2">
            <Icon3D name="shield" size={24} />
            <Text className="font-bold text-sm text-ink">Metode Pembayaran Midtrans</Text>
          </View>

          <View className="flex-row gap-2">
            {supportedChannels.map((ch) => (
              <View
                key={ch.label}
                className="flex-1 items-center gap-1 rounded border border-line bg-canvas py-2.5"
              >
                <Icon3D name={ch.icon} size={24} />
                <Text className="font-mono text-[10px] text-ink">{ch.label}</Text>
              </View>
            ))}
          </View>

          <View className="flex-row items-center gap-2 rounded bg-canvas px-3 py-2">
            <Icon3D name="check" size={18} />
            <Text className="flex-1 font-body text-xs text-muted">
              Status pembayaran diverifikasi otomatis setelah transaksi selesai.
            </Text>
          </View>

          {payment?.status !== 'paid' && payment?.status !== 'expired' ? (
            <>
              <Button
                title="Bayar Sekarang"
                icon="wallet"
                onPress={() => void openGateway()}
              />
              {Platform.OS !== 'web' ? (
                <Button
                  title="Buka di Browser"
                  icon="arrowRight"
                  variant="ghost"
                  onPress={() => void openExternalGateway()}
                />
              ) : null}
            </>
          ) : null}

          <Button
            title="Cek Status Pembayaran"
            icon="refresh"
            variant="secondary"
            loading={loading}
            onPress={() => void refreshStatus()}
          />

          <Button
            title="Lihat Rincian Pesanan"
            icon="receipt"
            variant="ghost"
            onPress={() => router.replace(`/pesanan/${pesananId}`)}
          />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
