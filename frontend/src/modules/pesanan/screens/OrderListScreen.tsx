import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { rupiah } from '../../../shared/lib/format';
import { goBack } from '../../../shared/lib/navigation';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { Card, Icon3D, type Icon3DName } from '../../../shared/ui';
import { useAuth } from '../../auth';
import { TokoBottomNav } from '../../toko/components/TokoBottomNav';
import { BuyerBottomNav } from '../../tanaman/components/BuyerBottomNav';
import { OrderStatusBadge } from '../components/OrderStatusBadge';
import { ProductThumb } from '../components/ProductThumb';
import { listOrders } from '../services/orderService';
import type { Order, OrderStatus } from '../types';

type StatusTab = 'semua' | OrderStatus;

const statusTabs: {
  key: StatusTab;
  label: string;
  icon: Icon3DName;
}[] = [
  { key: 'semua', label: 'Semua', icon: 'receipt' },
  { key: 'menunggu_bayar', label: 'Belum Bayar', icon: 'alarm' },
  { key: 'diproses', label: 'Dikemas', icon: 'box' },
  { key: 'dikirim', label: 'Dikirim', icon: 'truck' },
  { key: 'selesai', label: 'Selesai', icon: 'check' },
  { key: 'dibatalkan', label: 'Dibatalkan', icon: 'close' },
];

export function OrderListScreen({
  initialScope = 'pembeli',
  showTokoNav = false,
}: {
  initialScope?: 'pembeli' | 'toko';
  showTokoNav?: boolean;
} = {}) {
  const router = useRouter();
  const { hasStore, session } = useAuth();
  const { isTablet, isWideTablet } = useResponsive();
  const numColumns = isWideTablet ? 3 : isTablet ? 2 : 1;
  const [scope, setScope] = useState<'pembeli' | 'toko'>(initialScope);
  const [activeTab, setActiveTab] = useState<StatusTab>('semua');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listOrders(scope, session?.access_token);
      setOrders(data);
    } catch (err) {
      setOrders([]);
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar pesanan.');
    } finally {
      setLoading(false);
    }
  }, [scope, session?.access_token]);

  useEffect(() => {
    let active = true;
    listOrders(scope, session?.access_token)
      .then((data) => {
        if (active) {
          setOrders(data);
          setError('');
        }
      })
      .catch((err) => {
        if (active) {
          setOrders([]);
          setError(err instanceof Error ? err.message : 'Gagal memuat daftar pesanan.');
        }
      });
    return () => {
      active = false;
    };
  }, [scope, session?.access_token]);

  useFocusEffect(
    useCallback(() => {
      void loadOrders();
    }, [loadOrders]),
  );

  const filteredOrders = useMemo(() => {
    if (activeTab === 'semua') {
      return orders;
    }
    if (activeTab === 'diproses') {
      return orders.filter((o) => o.status === 'diproses' || o.status === 'dibayar');
    }
    if (activeTab === 'dibatalkan') {
      return orders.filter((o) => o.status === 'dibatalkan' || o.status === 'kedaluwarsa');
    }
    return orders.filter((o) => o.status === activeTab);
  }, [orders, activeTab]);

  return (
    <SafeAreaView className="flex-1 bg-canvas dark:bg-canvas-dark" edges={['top', 'left', 'right']}>
      <View className="flex-row items-center justify-between border-b border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => goBack(router, '/')}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="back" size={32} />
        </Pressable>
        <Text className="font-display text-[21px] text-ink dark:text-ink-dark">
          {scope === 'toko' ? 'Penjualan Toko' : 'Belanjaan Saya'}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Muat ulang"
          onPress={() => void loadOrders()}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="refresh" size={30} />
        </Pressable>
      </View>

      {hasStore && !showTokoNav ? (
        <View className="border-b border-line bg-paper px-4 py-2 dark:border-line-dark dark:bg-paper-dark">
          <View className="mx-auto w-full max-w-md flex-row gap-2 rounded-lg bg-canvas p-1 dark:bg-canvas-dark">
            {([
              { key: 'pembeli', label: 'Belanjaan Saya' },
              { key: 'toko', label: 'Penjualan Toko' },
            ] as const).map((item) => {
              const active = scope === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => setScope(item.key)}
                  className={`flex-1 items-center rounded-md py-2 ${
                    active ? 'bg-ink dark:bg-leaf-dark' : 'bg-transparent'
                  }`}
                >
                  <Text
                    className={`font-mono text-xs ${
                      active ? 'text-paper dark:text-canvas-dark' : 'text-muted dark:text-muted-dark'
                    }`}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <View className="border-b border-line bg-paper dark:border-line-dark dark:bg-paper-dark">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="mx-auto w-full max-w-6xl px-3"
        >
          {statusTabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                className={`flex-row items-center gap-2 border-b-2 px-4 py-3 ${
                  active ? 'border-rust dark:border-rust-dark' : 'border-transparent'
                }`}
              >
                <Icon3D name={tab.icon} size={24} />
                <Text
                  className={`font-medium text-sm ${
                    active ? 'text-rust dark:text-rust-dark' : 'text-muted dark:text-muted-dark'
                  }`}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {error ? (
        <View className="mx-4 mt-3 flex-row items-center gap-2 rounded border border-rust/40 bg-paper p-3 dark:border-rust-dark/40 dark:bg-paper-dark">
          <Icon3D name="alert" size={20} />
          <Text className="flex-1 font-body text-xs text-rust dark:text-rust-dark">{error}</Text>
        </View>
      ) : null}

      <FlatList
        key={`orders-${numColumns}`}
        className="w-full max-w-6xl flex-1 self-center"
        data={filteredOrders}
        keyExtractor={(item) => item.id}
        numColumns={numColumns}
        columnWrapperStyle={numColumns > 1 ? { gap: 12 } : undefined}
        contentContainerClassName={isTablet ? 'gap-3 p-6' : 'gap-3 p-4'}
        refreshing={loading}
        onRefresh={() => void loadOrders()}
        ListEmptyComponent={
          !loading ? (
            <Card className="items-center gap-2 py-10">
              <View className="h-16 w-16 items-center justify-center rounded-full bg-canvas dark:bg-canvas-dark">
                <Icon3D name="box" size={44} />
              </View>
              <Text className="font-display text-base text-ink dark:text-ink-dark">Belum ada pesanan</Text>
              <Text className="text-center font-body text-xs text-muted dark:text-muted-dark">
                Belum ada pesanan toko pada tab ini.
              </Text>
            </Card>
          ) : undefined
        }
        renderItem={({ item }) => {
          const itemCount = item.items?.length ?? 0;
          const orderTitle =
            itemCount > 1
              ? `${item.items![0].nama_tanaman} (+${itemCount - 1} produk lainnya)`
              : itemCount === 1 && item.items![0].nama_tanaman
                ? item.items![0].nama_tanaman
                : item.nama_toko
                  ? `Pesanan dari ${item.nama_toko}`
                  : `Pesanan ${item.kode}`;

          return (
            <Pressable
              className={numColumns > 1 ? 'flex-1' : undefined}
              onPress={() => router.push(`/pesanan/${item.id}`)}
            >
              <Card className="gap-3">
                <View className="flex-row items-center justify-between gap-2 border-b border-line pb-2 dark:border-line-dark">
                  <View className="min-w-0 flex-1 flex-row items-center gap-1.5">
                    <Icon3D name="store" size={20} />
                    <Text
                      className="flex-1 font-mono text-xs text-ink dark:text-ink-dark"
                      numberOfLines={1}
                      ellipsizeMode="middle"
                    >
                      {item.nama_toko ? `${item.nama_toko} · ${item.kode}` : item.kode}
                    </Text>
                  </View>
                  <View className="shrink-0">
                    <OrderStatusBadge status={item.status} />
                  </View>
                </View>

                <View className="flex-row items-center gap-3">
                  <ProductThumb
                    fotoTanaman={item.items?.[0]?.foto_tanaman}
                    tanamanId={item.items?.[0]?.tanaman_id}
                    namaTanaman={item.items?.[0]?.nama_tanaman}
                    width={52}
                  />
                  <View className="flex-1 gap-1.5">
                    <Text className="font-medium text-base text-ink dark:text-ink-dark" numberOfLines={2}>
                      {orderTitle}
                    </Text>
                  <View className="flex-row items-center gap-2">
                    {item.kurir ? (
                      <View className="flex-row items-center gap-1.5 rounded bg-canvas px-2.5 py-1 dark:bg-canvas-dark">
                        <Icon3D
                          name={item.kurir === 'ambil_sendiri' ? 'store' : 'truck'}
                          size={16}
                        />
                        <Text className="font-mono text-xs uppercase text-moss dark:text-moss-dark">
                          {item.kurir === 'ambil_sendiri' ? 'Ambil Sendiri' : item.kurir}
                          {item.no_resi ? ` · ${item.no_resi}` : ''}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </View>

              <View className="flex-row items-center justify-between border-t border-line pt-2.5 dark:border-line-dark">
                <View>
                  <Text className="font-body text-xs text-muted dark:text-muted-dark">Total Pesanan</Text>
                  <Text className="font-bold text-lg text-rust dark:text-rust-dark">{rupiah(item.total)}</Text>
                </View>
                <View className="flex-row items-center gap-1.5 rounded border border-border bg-canvas px-3.5 py-2 dark:border-border-dark dark:bg-canvas-dark">
                  <Text className="font-medium text-sm text-ink dark:text-ink-dark">
                    {item.status === 'menunggu_bayar'
                      ? 'Tagihan & Bayar'
                      : item.status === 'dikirim'
                        ? 'Lacak'
                        : 'Lihat Detail'}
                  </Text>
                  <Icon3D name="arrowRight" size={18} />
                </View>
              </View>
            </Card>
          </Pressable>
          );
        }}
      />
      {showTokoNav ? <TokoBottomNav active="pesanan" /> : <BuyerBottomNav active="pesanan" />}
    </SafeAreaView>
  );
}
