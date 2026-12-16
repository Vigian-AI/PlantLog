import { useCallback, useEffect, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, type WebViewNavigation } from 'react-native-webview';
import { rupiah } from '../../../shared/lib/format';
import { goBack } from '../../../shared/lib/navigation';
import { notifyOrderStatusUpdate } from '../../../shared/lib/notifications';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { Badge, Button, Card, Icon3D, type Icon3DName } from '../../../shared/ui';
import { confirmOrderPayment } from '../../pesanan/services/orderService';
import { PaymentCountdown } from '../components/PaymentCountdown';
import { QrisCodeCard } from '../components/QrisCodeCard';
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
  { label: 'Transfer Bank (TF)', icon: 'bank' },
  { label: 'Tunai', icon: 'wallet' },
];

const methodMeta: Record<string, { title: string; desc: string; icon: Icon3DName }> = {
  qris: {
    title: 'Pembayaran QRIS Otomatis',
    desc: 'Scan kode QRIS di bawah menggunakan aplikasi e-wallet atau mobile banking Anda. Status akan terverifikasi otomatis.',
    icon: 'qr',
  },
  tf: {
    title: 'Transfer Bank / Virtual Account',
    desc: 'Lakukan transfer sesuai nominal tagihan. Setelah selesai, tekan verifikasi atau buka halaman pembayaran.',
    icon: 'bank',
  },
  tunai: {
    title: 'Bayar Tunai di Toko',
    desc: 'Tunjukkan kode pesanan ini saat mengambil tanaman di toko penjual.',
    icon: 'wallet',
  },
};

export function PaymentScreen() {
  const router = useRouter();
  const { isTablet, isWideTablet } = useResponsive();
  const params = useLocalSearchParams<{
    pesananId: string;
    paymentUrl?: string;
    expiresAt?: string;
    total?: string;
    metode?: string;
  }>();

  const pesananId = params.pesananId ?? '';
  const [payment, setPayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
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

  useEffect(() => {
    if (!pesananId || payment?.status === 'paid' || payment?.status === 'expired') {
      return;
    }
    const timer = setInterval(() => {
      void fetchPaymentStatus(pesananId)
        .then((data) => {
          setPayment(data);
        })
        .catch(() => undefined);
    }, 5000);
    return () => clearInterval(timer);
  }, [payment?.status, pesananId]);

  const paymentUrl = payment?.payment_url ?? params.paymentUrl ?? '';
  const totalAmount = payment?.jumlah ?? (params.total ? Number(params.total) : 0);
  const badgeInfo = statusLabels[payment?.status ?? 'pending'];
  const activeMethod = (payment?.metode ?? params.metode ?? '').toLowerCase();
  const activeMethodInfo = methodMeta[activeMethod];
  const isCash = activeMethod === 'tunai';

  const handleConfirmPaid = async () => {
    if (!pesananId) {
      return;
    }
    setConfirming(true);
    setError('');
    try {
      await confirmOrderPayment(pesananId);
      await refreshStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengonfirmasi pembayaran.');
    } finally {
      setConfirming(false);
    }
  };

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
      <SafeAreaView className="flex-1 bg-canvas dark:bg-canvas-dark">
        <View className="flex-row items-center justify-between border-b border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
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
          <Text className="font-display text-lg text-ink dark:text-ink-dark">Midtrans Sandbox</Text>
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
    <SafeAreaView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="flex-row items-center justify-between border-b border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => goBack(router, pesananId ? `/pesanan/${pesananId}` : '/pesanan')}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="back" size={32} />
        </Pressable>
        <Text className="font-display text-[21px] text-ink dark:text-ink-dark">Tagihan & Pembayaran</Text>
        <View className="h-9 w-9 items-center justify-center">
          <Icon3D name="shield" size={26} />
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName={
          isTablet
            ? 'mx-auto w-full max-w-4xl flex-row items-start gap-5 p-6'
            : 'gap-3 p-4'
        }
      >
        <View className={isTablet ? 'flex-1 gap-4' : 'gap-3'}>
        <Card className="gap-3">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <Icon3D name="wallet" size={26} />
              <Text className="font-mono text-xs uppercase text-muted dark:text-muted-dark">Total Tagihan</Text>
            </View>
            <Badge tone={badgeInfo.tone}>{badgeInfo.label}</Badge>
          </View>

          <Text className="font-display text-3xl text-ink dark:text-ink-dark">{rupiah(totalAmount)}</Text>

          {payment?.referensi ? (
            <View className="flex-row items-center gap-1.5">
              <Icon3D name="receipt" size={16} />
              <Text className="font-mono text-xs text-muted dark:text-muted-dark">{payment.referensi}</Text>
            </View>
          ) : null}

          <PaymentCountdown expiresAt={params.expiresAt} />
        </Card>

        {error ? (
          <View className="flex-row items-center gap-2 rounded border border-rust/40 bg-paper p-3 dark:border-rust-dark/40 dark:bg-paper-dark">
            <Icon3D name="alert" size={20} />
            <Text className="flex-1 font-body text-xs text-rust dark:text-rust-dark">{error}</Text>
          </View>
        ) : null}
        </View>

        <View style={isTablet ? { width: isWideTablet ? 400 : 340 } : undefined}>
        <Card className="gap-3">
          <View className="flex-row items-center gap-2">
            <Icon3D name={activeMethodInfo?.icon ?? 'shield'} size={24} />
            <Text className="font-bold text-sm text-ink dark:text-ink-dark">
              {activeMethodInfo?.title ?? 'Metode Pembayaran'}
            </Text>
          </View>

          {activeMethodInfo ? (
            <View className="flex-row items-center gap-2 rounded bg-canvas px-3 py-2.5 dark:bg-canvas-dark">
              <Icon3D name={activeMethodInfo.icon} size={18} />
              <Text className="flex-1 font-body text-xs text-muted dark:text-muted-dark">
                {activeMethodInfo.desc}
              </Text>
            </View>
          ) : (
            <>
              <View className="flex-row gap-2">
                {supportedChannels.map((ch) => (
                  <View
                    key={ch.label}
                    className="flex-1 items-center gap-1 rounded border border-line bg-canvas py-2.5 dark:border-line-dark dark:bg-canvas-dark"
                  >
                    <Icon3D name={ch.icon} size={24} />
                    <Text className="font-mono text-[10px] text-ink dark:text-ink-dark">{ch.label}</Text>
                  </View>
                ))}
              </View>

              <View className="flex-row items-center gap-2 rounded bg-canvas px-3 py-2 dark:bg-canvas-dark">
                <Icon3D name="check" size={18} />
                <Text className="flex-1 font-body text-xs text-muted dark:text-muted-dark">
                  Status pembayaran diverifikasi otomatis setelah transaksi selesai.
                </Text>
              </View>
            </>
          )}

          {activeMethod === 'qris' && payment?.status !== 'expired' ? (
            <QrisCodeCard
              reference={payment?.referensi || `PL-${pesananId.slice(0, 8).toUpperCase()}`}
              amountLabel={rupiah(totalAmount)}
            />
          ) : null}

          {payment?.status !== 'paid' && payment?.status !== 'expired' ? (
            <>
              <Button
                title={
                  activeMethod === 'tunai'
                    ? 'Tandai Bayar di Toko'
                    : 'Saya Sudah Bayar (Verifikasi)'
                }
                icon="check"
                loading={confirming}
                onPress={() => void handleConfirmPaid()}
              />
              {!isCash && paymentUrl ? (
                <>
                  <Button
                    title="Buka Halaman Pembayaran"
                    icon="wallet"
                    variant="secondary"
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
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
