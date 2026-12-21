import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getApiUrl, isApiNetworkError } from '../../../core/api/client';
import { asyncStorageAdapter } from '../../../core/supabase/storage';
import { rupiah } from '../../../shared/lib/format';
import { goBack } from '../../../shared/lib/navigation';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { useThemeColors } from '../../../shared/theme/colors';
import { Badge, Button, Card, Icon3D } from '../../../shared/ui';
import { useAuth } from '../../auth';
import { TokoBottomNav } from '../components/TokoBottomNav';
import { getMyStoreProfile, listStorePayouts, withdrawStoreBalance } from '../services/storeService';
import { fetchPaymentStatus } from '../../pembayaran/services/paymentService';
import type { Payment } from '../../pembayaran/types';
import { listOrders } from '../../pesanan/services/orderService';
import type { Order } from '../../pesanan/types';

type PayoutEntry = {
  id: string;
  jumlah: number;
  tujuan: string;
  waktu: string;
};

const inProgressOrderStatuses = new Set<Order['status']>(['dibayar', 'diproses', 'dikirim']);

const payoutStorageKey = (userId: string) => `plantlog_payouts_${userId}`;

export function DompetPenjualanScreen() {
  const router = useRouter();
  const { colors } = useThemeColors();
  const { user, session } = useAuth();
  const { isTablet, isWideTablet } = useResponsive();
  const accessToken = session?.access_token;
  const authUserId = user?.id;
  const userId = authUserId ?? 'guest';

  const [orders, setOrders] = useState<Order[]>([]);
  const [paymentsByOrder, setPaymentsByOrder] = useState<Record<string, Payment>>({});
  const [payouts, setPayouts] = useState<PayoutEntry[]>([]);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawTarget, setWithdrawTarget] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadWallet = useCallback(async () => {
    if (getApiUrl() && !accessToken) {
      return;
    }
    await Promise.resolve();
    setLoading(true);
    setError('');
    try {
      const [storeOrders, myStore] = await Promise.all([
        listOrders('toko', accessToken),
        getMyStoreProfile(accessToken, authUserId).catch(() => null),
      ]);
      if (myStore?.rekening_bank) {
        setWithdrawTarget((prev) => prev || myStore.rekening_bank || '');
      }
      setOrders(storeOrders);
      const entries = await Promise.all(
        storeOrders.map(async (order) => {
          try {
            const pay = await fetchPaymentStatus(order.id);
            return [order.id, pay] as const;
          } catch {
            return null;
          }
        }),
      );
      const map: Record<string, Payment> = {};
      for (const item of entries) {
        if (item) {
          map[item[0]] = item[1];
        }
      }
      setPaymentsByOrder(map);

      let loadedPayouts: PayoutEntry[] = [];
      let loadedFromRemote = false;
      if (getApiUrl() && accessToken) {
        try {
          const remotePayouts = await listStorePayouts(accessToken);
          loadedFromRemote = true;
          loadedPayouts = remotePayouts.map((row) => ({
            id: row.id,
            jumlah: Number(row.jumlah),
            tujuan: row.tujuan_rekening,
            waktu: new Date(row.created_at).toLocaleString('id-ID', {
              day: '2-digit',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            }),
          }));
        } catch {
          // Fallback ke AsyncStorage bila offline
        }
      }
      if (!loadedFromRemote) {
        try {
          const raw = await asyncStorageAdapter.getItem(payoutStorageKey(userId));
          if (raw) loadedPayouts = JSON.parse(raw) as PayoutEntry[];
        } catch {
          // Abaikan
        }
      }
      setPayouts(loadedPayouts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data dompet penjualan.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, authUserId, userId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadWallet();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadWallet]);

  const metrics = useMemo(() => {
    let grossPaid = 0;
    let inProgressAmount = 0;
    let pendingAmount = 0;
    let tunai = 0;
    let tf = 0;
    let qris = 0;

    for (const order of orders) {
      const pay = paymentsByOrder[order.id];
      if (order.status === 'selesai') {
        grossPaid += order.total;
        const metode = (pay?.metode ?? 'tunai').toLowerCase();
        if (metode === 'tf') {
          tf += order.total;
        } else if (metode === 'qris') {
          qris += order.total;
        } else {
          tunai += order.total;
        }
      } else if (inProgressOrderStatuses.has(order.status) || pay?.status === 'paid') {
        inProgressAmount += order.total;
      } else if (order.status === 'menunggu_bayar') {
        pendingAmount += order.total;
      }
    }

    const totalWithdrawn = payouts.reduce((sum, p) => sum + p.jumlah, 0);
    const availableBalance = Math.max(0, grossPaid - totalWithdrawn);
    return { grossPaid, inProgressAmount, availableBalance, pendingAmount, tunai, tf, qris, totalWithdrawn };
  }, [orders, paymentsByOrder, payouts]);

  const handleRecordPayout = async () => {
    const amount = Number(withdrawAmount.replace(/[^0-9]/g, ''));
    setError('');
    setMessage('');
    if (!amount || amount <= 0) {
      setError('Masukkan nominal penarikan yang valid.');
      return;
    }
    if (amount > metrics.availableBalance) {
      setError('Nominal penarikan melebihi saldo pesanan selesai yang tersedia.');
      return;
    }
    const target = withdrawTarget.trim() || 'Rekening Toko';
    let createdEntry: PayoutEntry = {
      id: `payout-${Date.now()}`,
      jumlah: amount,
      tujuan: target,
      waktu: new Date().toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    if (getApiUrl() && session?.access_token) {
      try {
        const data = await withdrawStoreBalance(
          { jumlah: amount, tujuan_rekening: target },
          session.access_token,
        );
        createdEntry = {
          id: data.id,
          jumlah: Number(data.jumlah),
          tujuan: data.tujuan_rekening,
          waktu: new Date(data.created_at).toLocaleString('id-ID', {
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          }),
        };
      } catch (err) {
        if (!isApiNetworkError(err)) {
          setError(err instanceof Error ? err.message : 'Gagal mencatat penarikan saldo.');
          return;
        }
      }
    }

    const nextPayouts = [createdEntry, ...payouts];
    setPayouts(nextPayouts);
    try {
      await asyncStorageAdapter.setItem(payoutStorageKey(userId), JSON.stringify(nextPayouts));
    } catch {
      // Abaikan
    }
    setWithdrawAmount('');
    setMessage(`Penarikan ${rupiah(amount)} berhasil dicatat.`);
  };

  const summaryColumn = (
    <View className="gap-3">
      <Card className="gap-3">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <Icon3D name="wallet" size={26} />
            <Text className="font-bold text-base text-ink dark:text-ink-dark">Saldo Dompet Penjualan</Text>
          </View>
          <Badge tone="moss">Aktif</Badge>
        </View>

        <Text className="font-display text-3xl text-rust dark:text-rust-dark">
          {rupiah(metrics.availableBalance)}
        </Text>

        <View className="flex-row gap-3 border-t border-line pt-3 dark:border-line-dark">
          <View className="flex-1">
            <Text className="font-mono text-xs text-muted dark:text-muted-dark">SELESAI</Text>
            <Text className="font-bold text-base text-moss dark:text-moss-dark">{rupiah(metrics.grossPaid)}</Text>
          </View>
          <View className="flex-1">
            <Text className="font-mono text-xs text-muted dark:text-muted-dark">DALAM PROSES</Text>
            <Text className="font-bold text-base text-ink dark:text-ink-dark">{rupiah(metrics.inProgressAmount)}</Text>
          </View>
          <View className="flex-1">
            <Text className="font-mono text-xs text-muted dark:text-muted-dark">MENUNGGU BAYAR</Text>
            <Text className="font-bold text-base text-ink dark:text-ink-dark">{rupiah(metrics.pendingAmount)}</Text>
          </View>
        </View>
      </Card>

      <Card className="gap-2.5">
        <Text className="font-bold text-sm text-ink dark:text-ink-dark">Rincian per Metode Pembayaran</Text>
        <View className="flex-row justify-between border-b border-line py-1.5 dark:border-line-dark">
          <Text className="font-body text-sm text-muted dark:text-muted-dark">Tunai</Text>
          <Text className="font-mono text-sm text-ink dark:text-ink-dark">{rupiah(metrics.tunai)}</Text>
        </View>
        <View className="flex-row justify-between border-b border-line py-1.5 dark:border-line-dark">
          <Text className="font-body text-sm text-muted dark:text-muted-dark">Transfer Bank (TF)</Text>
          <Text className="font-mono text-sm text-ink dark:text-ink-dark">{rupiah(metrics.tf)}</Text>
        </View>
        <View className="flex-row justify-between py-1.5">
          <Text className="font-body text-sm text-muted dark:text-muted-dark">QRIS</Text>
          <Text className="font-mono text-sm text-ink dark:text-ink-dark">{rupiah(metrics.qris)}</Text>
        </View>
      </Card>

      <Card className="gap-3">
        <View className="flex-row items-center gap-2">
          <Icon3D name="bank" size={22} />
          <Text className="font-bold text-sm text-ink dark:text-ink-dark">Catat Penarikan / Setor Kas</Text>
        </View>
        <TextInput
          value={withdrawAmount}
          onChangeText={setWithdrawAmount}
          keyboardType="numeric"
          placeholder="Nominal penarikan (Rp)"
          placeholderTextColor={colors.muted}
          className="h-11 rounded border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
        />
        <TextInput
          value={withdrawTarget}
          onChangeText={setWithdrawTarget}
          placeholder="Tujuan rekening / kas"
          placeholderTextColor={colors.muted}
          className="h-11 rounded border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
        />
        <Button title="Catat Penarikan" icon="check" onPress={() => void handleRecordPayout()} />
      </Card>
    </View>
  );

  const historyColumn = (
    <View className="gap-3">
      {payouts.length > 0 ? (
        <Card className="gap-2.5">
          <Text className="font-bold text-sm text-ink dark:text-ink-dark">Riwayat Penarikan ({payouts.length})</Text>
          {payouts.map((p) => (
            <View
              key={p.id}
              className="flex-row items-center justify-between border-t border-line pt-2 dark:border-line-dark"
            >
              <View>
                <Text className="font-medium text-sm text-ink dark:text-ink-dark">{p.tujuan}</Text>
                <Text className="font-mono text-xs text-muted dark:text-muted-dark">{p.waktu}</Text>
              </View>
              <Text className="font-mono text-sm text-rust dark:text-rust-dark">-{rupiah(p.jumlah)}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      <Card className="gap-2.5">
        <View className="flex-row items-center justify-between">
          <Text className="font-bold text-sm text-ink dark:text-ink-dark">
            Transaksi Penjualan ({orders.length})
          </Text>
          {loading ? <Text className="font-mono text-xs text-moss dark:text-moss-dark">Memuat...</Text> : null}
        </View>

        {orders.length === 0 ? (
          <Text className="py-6 text-center font-body text-sm text-muted dark:text-muted-dark">
            Belum ada transaksi penjualan toko.
          </Text>
        ) : (
          orders.map((order) => {
            const pay = paymentsByOrder[order.id];
            const isPaid =
              order.status === 'selesai' ||
              inProgressOrderStatuses.has(order.status) ||
              pay?.status === 'paid';
            const metode = (pay?.metode ?? 'tunai').toUpperCase();
            return (
              <Pressable
                key={order.id}
                onPress={() => router.push(`/pesanan/${order.id}`)}
                className="flex-row items-center justify-between border-t border-line py-2.5 dark:border-line-dark"
              >
                <View className="flex-1 gap-0.5 pr-2">
                  <Text className="font-mono text-sm text-ink dark:text-ink-dark">{order.kode}</Text>
                  <Text className="font-body text-xs text-muted dark:text-muted-dark">
                    {order.alamat_kirim.penerima} · {metode}
                  </Text>
                </View>
                <View className="items-end gap-1">
                  <Text className="font-bold text-sm text-ink dark:text-ink-dark">{rupiah(order.total)}</Text>
                  <Badge tone={isPaid ? 'moss' : 'rust'}>
                    {isPaid ? 'Masuk' : 'Pending'}
                  </Badge>
                </View>
              </Pressable>
            );
          })
        )}
      </Card>
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="flex-row items-center justify-between border-b border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => goBack(router, '/toko')}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="back" size={32} />
        </Pressable>
        <Text className="font-display text-[21px] text-ink dark:text-ink-dark">Dompet Penjualan</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Muat ulang"
          onPress={() => void loadWallet()}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="refresh" size={28} />
        </Pressable>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName={
          isTablet ? 'mx-auto w-full max-w-6xl gap-4 p-6 pb-10' : 'gap-3 p-4 pb-8'
        }
      >
        {error ? (
          <View className="flex-row items-center gap-2 rounded border border-rust/40 bg-paper p-3 dark:border-rust-dark/40 dark:bg-paper-dark">
            <Icon3D name="alert" size={20} />
            <Text className="flex-1 font-body text-xs text-rust dark:text-rust-dark">{error}</Text>
          </View>
        ) : null}

        {message ? (
          <View className="flex-row items-center gap-2 rounded border border-leaf/40 bg-paper p-3 dark:border-leaf-dark/40 dark:bg-paper-dark">
            <Icon3D name="check" size={20} />
            <Text className="flex-1 font-body text-xs text-leaf dark:text-leaf-dark">{message}</Text>
          </View>
        ) : null}

        {isTablet ? (
          <View className="flex-row items-start gap-5">
            <View style={{ width: isWideTablet ? 400 : 340 }}>{summaryColumn}</View>
            <View className="flex-1">{historyColumn}</View>
          </View>
        ) : (
          <>
            {summaryColumn}
            {historyColumn}
          </>
        )}
      </ScrollView>
      <TokoBottomNav active="dompet" />
    </SafeAreaView>
  );
}
