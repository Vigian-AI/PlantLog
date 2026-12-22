import { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getApiUrl, isApiNetworkError } from '../../../core/api/client';
import { asyncStorageAdapter } from '../../../core/supabase/storage';
import { rupiah } from '../../../shared/lib/format';
import { goBack } from '../../../shared/lib/navigation';
import { useSuccessSound } from '../../../shared/lib/sounds';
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

const payoutChannelOptions = [
  { key: 'BCA', label: 'BCA', group: 'bank' },
  { key: 'BRI', label: 'BRI', group: 'bank' },
  { key: 'BNI', label: 'BNI', group: 'bank' },
  { key: 'Mandiri', label: 'Mandiri', group: 'bank' },
  { key: 'BSI', label: 'BSI', group: 'bank' },
  { key: 'GoPay', label: 'GoPay', group: 'ewallet' },
  { key: 'OVO', label: 'OVO', group: 'ewallet' },
  { key: 'DANA', label: 'DANA', group: 'ewallet' },
  { key: 'ShopeePay', label: 'ShopeePay', group: 'ewallet' },
] as const;

const payoutStorageKey = (userId: string) => `plantlog_payouts_${userId}`;

export function DompetPenjualanScreen() {
  const router = useRouter();
  const playPayoutSound = useSuccessSound('payout');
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
  const [withdrawChannel, setWithdrawChannel] = useState<string>('BCA');
  const [withdrawAccountNumber, setWithdrawAccountNumber] = useState('');
  const [withdrawAccountName, setWithdrawAccountName] = useState('');
  const [pendingConfirm, setPendingConfirm] = useState<{ amount: number; target: string } | null>(null);
  const [validationAlert, setValidationAlert] = useState<string | null>(null);
  const [submittingPayout, setSubmittingPayout] = useState(false);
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
      const storeOrders = await listOrders('toko', accessToken);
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
      const netAmount = Math.max(0, order.total - (order.fee_platform ?? 0));
      if (order.status === 'selesai') {
        grossPaid += netAmount;
        const metode = (pay?.metode ?? 'tunai').toLowerCase();
        if (metode === 'tf') {
          tf += netAmount;
        } else if (metode === 'qris') {
          qris += netAmount;
        } else {
          tunai += netAmount;
        }
      } else if (inProgressOrderStatuses.has(order.status) || pay?.status === 'paid') {
        inProgressAmount += netAmount;
      } else if (order.status === 'menunggu_bayar') {
        pendingAmount += netAmount;
      }
    }

    const totalWithdrawn = payouts.reduce((sum, p) => sum + p.jumlah, 0);
    const availableBalance = Math.max(0, grossPaid - totalWithdrawn);
    return { grossPaid, inProgressAmount, availableBalance, pendingAmount, tunai, tf, qris, totalWithdrawn };
  }, [orders, paymentsByOrder, payouts]);

  const handleRequestPayout = () => {
    const amount = Number(withdrawAmount.replace(/[^0-9]/g, ''));
    setError('');
    setMessage('');
    if (!amount || amount < 10000) {
      setValidationAlert('Minimal penarikan saldo adalah Rp 10.000.');
      return;
    }
    if (amount > metrics.availableBalance) {
      setValidationAlert('Nominal penarikan melebihi saldo pesanan selesai yang tersedia.');
      return;
    }
    const accNumber = withdrawAccountNumber.trim();
    const accName = withdrawAccountName.trim();
    if (!accNumber) {
      setValidationAlert(`Masukkan nomor rekening / nomor HP ${withdrawChannel} tujuan.`);
      return;
    }
    const target = accName
      ? `${withdrawChannel} - ${accNumber} (a.n. ${accName})`
      : `${withdrawChannel} - ${accNumber}`;
    setPendingConfirm({ amount, target });
  };

  const handleConfirmPayout = async () => {
    if (!pendingConfirm) {
      return;
    }
    const { amount, target } = pendingConfirm;
    setSubmittingPayout(true);
    setError('');
    setMessage('');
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
          setSubmittingPayout(false);
          setPendingConfirm(null);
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
    setSubmittingPayout(false);
    setPendingConfirm(null);
    setWithdrawAmount('');
    playPayoutSound();
    setMessage(`Penarikan ${rupiah(amount)} ke ${target} berhasil dicatat.`);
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

        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          className="font-display text-3xl text-rust dark:text-rust-dark"
        >
          {rupiah(metrics.availableBalance)}
        </Text>

        <View className="flex-row flex-wrap gap-2.5 border-t border-line pt-3 dark:border-line-dark">
          <View className="min-w-[92px] flex-1">
            <Text className="font-mono text-[10px] text-muted dark:text-muted-dark">SELESAI</Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              className="font-bold text-sm text-moss dark:text-moss-dark"
            >
              {rupiah(metrics.grossPaid)}
            </Text>
          </View>
          <View className="min-w-[92px] flex-1">
            <Text className="font-mono text-[10px] text-muted dark:text-muted-dark">DALAM PROSES</Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              className="font-bold text-sm text-ink dark:text-ink-dark"
            >
              {rupiah(metrics.inProgressAmount)}
            </Text>
          </View>
          <View className="min-w-[92px] flex-1">
            <Text className="font-mono text-[10px] text-muted dark:text-muted-dark">MENUNGGU BAYAR</Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              className="font-bold text-sm text-ink dark:text-ink-dark"
            >
              {rupiah(metrics.pendingAmount)}
            </Text>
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
          <Text className="font-bold text-sm text-ink dark:text-ink-dark">Tarik Saldo Penjualan</Text>
        </View>

        <View className="gap-1.5">
          <Text className="font-mono text-xs uppercase text-muted dark:text-muted-dark">
            Pilih Tujuan Penarikan (Bank / E-Wallet)
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {payoutChannelOptions.map((ch) => {
              const active = withdrawChannel === ch.key;
              return (
                <Pressable
                  key={ch.key}
                  onPress={() => setWithdrawChannel(ch.key)}
                  className={`rounded-xl border px-3 py-2 ${
                    active
                      ? 'border-ink bg-ink dark:border-leaf-dark dark:bg-leaf-dark'
                      : 'border-border bg-canvas dark:border-border-dark dark:bg-canvas-dark'
                  }`}
                >
                  <Text
                    className={`font-mono text-xs ${
                      active
                        ? 'font-bold text-canvas dark:text-canvas-dark'
                        : 'text-ink dark:text-ink-dark'
                    }`}
                  >
                    {ch.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <TextInput
          value={withdrawAccountNumber}
          onChangeText={(text) => setWithdrawAccountNumber(text.replace(/[^0-9]/g, ''))}
          keyboardType="number-pad"
          placeholder={
            payoutChannelOptions.find((c) => c.key === withdrawChannel)?.group === 'ewallet'
              ? `Nomor HP ${withdrawChannel}`
              : `Nomor rekening ${withdrawChannel}`
          }
          placeholderTextColor={colors.muted}
          className="h-11 rounded border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
        />

        <TextInput
          value={withdrawAccountName}
          onChangeText={(text) => setWithdrawAccountName(text.replace(/[0-9]/g, ''))}
          placeholder="Nama pemilik rekening / akun (opsional)"
          placeholderTextColor={colors.muted}
          className="h-11 rounded border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
        />

        <View className="gap-1.5">
          <TextInput
            value={withdrawAmount}
            onChangeText={(text) => setWithdrawAmount(text.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            placeholder="Nominal penarikan (min. Rp 10.000)"
            placeholderTextColor={colors.muted}
            className="h-11 rounded border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
          />
          <View className="flex-row gap-2">
            {[50000, 100000].map((preset) => (
              <Pressable
                key={preset}
                onPress={() => setWithdrawAmount(String(preset))}
                className="rounded-lg border border-border bg-canvas px-2.5 py-1.5 dark:border-border-dark dark:bg-canvas-dark"
              >
                <Text className="font-mono text-[11px] text-ink dark:text-ink-dark">
                  {rupiah(preset)}
                </Text>
              </Pressable>
            ))}
            <Pressable
              onPress={() => setWithdrawAmount(String(Math.floor(metrics.availableBalance)))}
              className="rounded-lg border border-leaf/40 bg-leaf/10 px-2.5 py-1.5 dark:border-leaf-dark/40 dark:bg-leaf-dark/15"
            >
              <Text className="font-mono text-[11px] font-bold text-leaf dark:text-leaf-dark">
                Tarik Semua
              </Text>
            </Pressable>
          </View>
        </View>

        <Button title="Ajukan Penarikan" icon="check" onPress={handleRequestPayout} />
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
              <View className="flex-1 pr-2">
                <Text className="font-medium text-sm text-ink dark:text-ink-dark">{p.tujuan}</Text>
                <Text className="font-mono text-xs text-muted dark:text-muted-dark">{p.waktu}</Text>
              </View>
              <Text className="shrink-0 font-mono text-sm text-rust dark:text-rust-dark">-{rupiah(p.jumlah)}</Text>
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
    <SafeAreaView className="flex-1 bg-canvas dark:bg-canvas-dark" edges={['top', 'left', 'right']}>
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

      <Modal
        transparent
        visible={pendingConfirm !== null}
        animationType="fade"
        onRequestClose={() => {
          if (!submittingPayout) setPendingConfirm(null);
        }}
      >
        <View className="flex-1 items-center justify-center bg-black/50 p-5">
          <View className="w-full max-w-md gap-4 rounded-2xl border border-line bg-paper p-5 dark:border-line-dark dark:bg-paper-dark">
            <View className="flex-row items-center gap-2.5">
              <Icon3D name="bank" size={26} />
              <Text className="font-display text-lg text-ink dark:text-ink-dark">
                Konfirmasi Penarikan Saldo
              </Text>
            </View>

            <View className="gap-2 rounded-xl border border-line bg-canvas p-3.5 dark:border-line-dark dark:bg-canvas-dark">
              <View className="flex-row justify-between gap-2">
                <Text className="font-body text-xs text-muted dark:text-muted-dark">Tujuan</Text>
                <Text className="flex-1 text-right font-bold text-xs text-ink dark:text-ink-dark">
                  {pendingConfirm?.target}
                </Text>
              </View>
              <View className="flex-row justify-between gap-2">
                <Text className="font-body text-xs text-muted dark:text-muted-dark">Nominal Tarik</Text>
                <Text className="font-mono text-sm font-bold text-rust dark:text-rust-dark">
                  {rupiah(pendingConfirm?.amount ?? 0)}
                </Text>
              </View>
              <View className="flex-row justify-between gap-2 border-t border-line pt-2 dark:border-line-dark">
                <Text className="font-body text-xs text-muted dark:text-muted-dark">Sisa Saldo</Text>
                <Text className="font-mono text-xs font-bold text-moss dark:text-moss-dark">
                  {rupiah(Math.max(0, metrics.availableBalance - (pendingConfirm?.amount ?? 0)))}
                </Text>
              </View>
            </View>

            <View className="flex-row gap-2.5">
              <Button
                title="Batal"
                variant="secondary"
                disabled={submittingPayout}
                onPress={() => setPendingConfirm(null)}
                className="flex-1"
              />
              <Button
                title="Ya, Tarik Saldo"
                icon="check"
                loading={submittingPayout}
                onPress={() => void handleConfirmPayout()}
                className="flex-1"
              />
            </View>
          </View>
        </View>
      </Modal>
      <Modal
        transparent
        visible={validationAlert !== null}
        animationType="fade"
        onRequestClose={() => setValidationAlert(null)}
      >
        <View className="flex-1 items-center justify-center bg-black/50 p-5">
          <View className="w-full max-w-sm gap-4 rounded-2xl border border-line bg-paper p-5 dark:border-line-dark dark:bg-paper-dark">
            <View className="flex-row items-center gap-2.5">
              <Icon3D name="alert" size={26} />
              <Text className="font-display text-lg text-ink dark:text-ink-dark">
                Penarikan Tidak Valid
              </Text>
            </View>
            <Text className="font-body text-sm text-muted dark:text-muted-dark">
              {validationAlert}
            </Text>
            <Button title="Mengerti" onPress={() => setValidationAlert(null)} />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
