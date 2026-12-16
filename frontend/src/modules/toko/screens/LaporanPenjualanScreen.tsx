import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { rupiah } from '../../../shared/lib/format';
import { goBack } from '../../../shared/lib/navigation';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { Badge, Card, Icon3D } from '../../../shared/ui';
import { ProductThumb } from '../../pesanan/components/ProductThumb';
import { listOrders } from '../../pesanan/services/orderService';
import type { Order } from '../../pesanan/types';

type PeriodFilter = 'semua' | 'hari_ini' | '7_hari';

const paidStatuses = new Set<Order['status']>(['dibayar', 'diproses', 'dikirim', 'selesai']);

export function LaporanPenjualanScreen() {
  const router = useRouter();
  const { isTablet, isWideTablet } = useResponsive();

  const [period, setPeriod] = useState<PeriodFilter>('semua');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listOrders('toko');
      setOrders(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat laporan penjualan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    if (period === 'semua') {
      return orders;
    }
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const sevenDaysAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;

    return orders.filter((order) => {
      const ts = new Date(order.created_at).getTime();
      if (Number.isNaN(ts)) {
        return true;
      }
      return period === 'hari_ini' ? ts >= startOfToday : ts >= sevenDaysAgo;
    });
  }, [orders, period]);

  const report = useMemo(() => {
    let omzet = 0;
    let lunasCount = 0;
    let pendingCount = 0;
    let pickupCount = 0;
    let courierCount = 0;
    let totalItemsSold = 0;

    const productMap = new Map<
      string,
      {
        key: string;
        tanaman_id?: string;
        nama_tanaman: string;
        foto_tanaman?: string;
        qty: number;
        revenue: number;
      }
    >();

    for (const order of filteredOrders) {
      if (order.status === 'dibatalkan' || order.status === 'kedaluwarsa') {
        continue;
      }
      if (order.kurir === 'ambil_sendiri') {
        pickupCount += 1;
      } else {
        courierCount += 1;
      }

      if (paidStatuses.has(order.status)) {
        lunasCount += 1;
        omzet += order.total;
      } else if (order.status === 'menunggu_bayar') {
        pendingCount += 1;
      }

      for (const item of order.items ?? []) {
        totalItemsSold += item.jumlah;
        const key = item.tanaman_id ?? item.nama_tanaman;
        const existing = productMap.get(key) ?? {
          key,
          tanaman_id: item.tanaman_id,
          nama_tanaman: item.nama_tanaman,
          foto_tanaman: item.foto_tanaman,
          qty: 0,
          revenue: 0,
        };
        existing.qty += item.jumlah;
        existing.revenue += item.harga * item.jumlah;
        productMap.set(key, existing);
      }
    }

    const topProducts = Array.from(productMap.values()).sort((a, b) => b.qty - a.qty);
    const avgOrder = lunasCount > 0 ? Math.round(omzet / lunasCount) : 0;

    return {
      omzet,
      lunasCount,
      pendingCount,
      pickupCount,
      courierCount,
      totalItemsSold,
      avgOrder,
      topProducts,
    };
  }, [filteredOrders]);

  const summaryColumn = (
    <View className="gap-3">
      <Card className="gap-3">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <Icon3D name="receipt" size={24} />
            <Text className="font-bold text-base text-ink dark:text-ink-dark">Ringkasan Penjualan</Text>
          </View>
          {loading ? <Badge tone="neutral">Memuat</Badge> : null}
        </View>

        <View>
          <Text className="font-mono text-xs text-muted dark:text-muted-dark">TOTAL OMZET LUNAS</Text>
          <Text className="font-display text-3xl text-rust dark:text-rust-dark">{rupiah(report.omzet)}</Text>
        </View>

        <View className="flex-row gap-3 border-t border-line pt-3 dark:border-line-dark">
          <View className="flex-1">
            <Text className="font-mono text-xs text-muted dark:text-muted-dark">PESANAN LUNAS</Text>
            <Text className="font-bold text-lg text-moss dark:text-moss-dark">{report.lunasCount}</Text>
          </View>
          <View className="flex-1">
            <Text className="font-mono text-xs text-muted dark:text-muted-dark">BELUM BAYAR</Text>
            <Text className="font-bold text-lg text-ink dark:text-ink-dark">{report.pendingCount}</Text>
          </View>
        </View>

        <View className="flex-row gap-3 border-t border-line pt-3 dark:border-line-dark">
          <View className="flex-1">
            <Text className="font-mono text-xs text-muted dark:text-muted-dark">POT TERJUAL</Text>
            <Text className="font-bold text-lg text-ink dark:text-ink-dark">{report.totalItemsSold}</Text>
          </View>
          <View className="flex-1">
            <Text className="font-mono text-xs text-muted dark:text-muted-dark">RATA-RATA ORDER</Text>
            <Text className="font-bold text-base text-ink dark:text-ink-dark">{rupiah(report.avgOrder)}</Text>
          </View>
        </View>
      </Card>

      <Card className="gap-2.5">
        <Text className="font-bold text-sm text-ink dark:text-ink-dark">Distribusi Pengiriman</Text>
        <View className="flex-row items-center justify-between border-b border-line py-1.5 dark:border-line-dark">
          <View className="flex-row items-center gap-2">
            <Icon3D name="store" size={18} />
            <Text className="font-body text-sm text-ink dark:text-ink-dark">Ambil Sendiri (Tanpa Ongkir)</Text>
          </View>
          <Badge tone="moss">{report.pickupCount} Order</Badge>
        </View>
        <View className="flex-row items-center justify-between py-1.5">
          <View className="flex-row items-center gap-2">
            <Icon3D name="truck" size={18} />
            <Text className="font-body text-sm text-ink dark:text-ink-dark">Kurir Pengiriman</Text>
          </View>
          <Badge tone="neutral">{report.courierCount} Order</Badge>
        </View>
      </Card>
    </View>
  );

  const topProductsCard = (
    <Card className="gap-3">
      <Text className="font-bold text-sm text-ink dark:text-ink-dark">
        Produk Terlaris ({report.topProducts.length})
      </Text>
      {report.topProducts.length === 0 ? (
        <Text className="py-6 text-center font-body text-sm text-muted dark:text-muted-dark">
          Belum ada data penjualan pada periode ini.
        </Text>
      ) : (
        report.topProducts.map((prod, idx) => (
          <View
            key={prod.key}
            className="flex-row items-center gap-3 border-t border-line pt-2.5 dark:border-line-dark"
          >
            <Text className="w-5 font-mono text-xs text-muted dark:text-muted-dark">#{idx + 1}</Text>
            <ProductThumb
              fotoTanaman={prod.foto_tanaman}
              tanamanId={prod.tanaman_id}
              namaTanaman={prod.nama_tanaman}
              width={42}
            />
            <View className="flex-1 gap-0.5">
              <Text className="font-medium text-sm text-ink dark:text-ink-dark" numberOfLines={1}>
                {prod.nama_tanaman}
              </Text>
              <Text className="font-mono text-xs text-muted dark:text-muted-dark">{prod.qty} pot terjual</Text>
            </View>
            <Text className="font-bold text-sm text-rust dark:text-rust-dark">{rupiah(prod.revenue)}</Text>
          </View>
        ))
      )}
    </Card>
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
        <Text className="font-display text-[21px] text-ink dark:text-ink-dark">Laporan Penjualan</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Muat ulang"
          onPress={() => void loadOrders()}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="refresh" size={28} />
        </Pressable>
      </View>

      <View className="border-b border-line bg-paper px-4 py-2.5 dark:border-line-dark dark:bg-paper-dark">
        <View className="mx-auto w-full max-w-6xl flex-row gap-2">
          {[
            { key: 'semua' as const, label: 'Semua' },
            { key: 'hari_ini' as const, label: 'Hari Ini' },
            { key: '7_hari' as const, label: '7 Hari Terakhir' },
          ].map((tab) => {
            const active = period === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setPeriod(tab.key)}
                className={`rounded-full border px-3.5 py-1.5 ${
                  active
                    ? 'border-ink bg-ink dark:border-leaf-dark dark:bg-leaf-dark'
                    : 'border-border bg-canvas dark:border-border-dark dark:bg-canvas-dark'
                }`}
              >
                <Text
                  className={`font-mono text-xs ${
                    active ? 'text-paper dark:text-canvas-dark' : 'text-ink dark:text-ink-dark'
                  }`}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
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

        {isTablet ? (
          <View className="flex-row items-start gap-5">
            <View style={{ width: isWideTablet ? 400 : 340 }}>{summaryColumn}</View>
            <View className="flex-1">{topProductsCard}</View>
          </View>
        ) : (
          <>
            {summaryColumn}
            {topProductsCard}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
