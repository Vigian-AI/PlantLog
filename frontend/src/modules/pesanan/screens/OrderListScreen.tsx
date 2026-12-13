import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { rupiah } from '../../../shared/lib/format';
import { Card, Icon3D, type Icon3DName } from '../../../shared/ui';
import { OrderStatusBadge } from '../components/OrderStatusBadge';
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

export function OrderListScreen() {
  const router = useRouter();
  const [scope, setScope] = useState<'pembeli' | 'toko'>('pembeli');
  const [activeTab, setActiveTab] = useState<StatusTab>('semua');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listOrders(scope);
      setOrders(data);
    } catch (err) {
      setOrders([]);
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar pesanan.');
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    let active = true;
    listOrders(scope)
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
  }, [scope]);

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
        <Text className="font-display text-lg text-ink">Pesanan Saya</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Muat ulang"
          onPress={() => void loadOrders()}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="refresh" size={30} />
        </Pressable>
      </View>

      <View className="flex-row gap-2 bg-paper px-4 pt-3 pb-2">
        <Pressable
          onPress={() => setScope('pembeli')}
          className={`flex-1 flex-row items-center justify-center gap-1.5 rounded border py-2 ${
            scope === 'pembeli' ? 'border-ink bg-ink' : 'border-border bg-canvas'
          }`}
        >
          <Icon3D name="receipt" size={18} />
          <Text
            className={`font-medium text-xs ${
              scope === 'pembeli' ? 'text-paper' : 'text-ink'
            }`}
          >
            Belanja Saya
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setScope('toko')}
          className={`flex-1 flex-row items-center justify-center gap-1.5 rounded border py-2 ${
            scope === 'toko' ? 'border-ink bg-ink' : 'border-border bg-canvas'
          }`}
        >
          <Icon3D name="store" size={18} />
          <Text
            className={`font-medium text-xs ${
              scope === 'toko' ? 'text-paper' : 'text-ink'
            }`}
          >
            Pesanan Toko
          </Text>
        </Pressable>
      </View>

      <View className="border-b border-line bg-paper">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="px-2"
        >
          {statusTabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                className={`flex-row items-center gap-1.5 border-b-2 px-3.5 py-2.5 ${
                  active ? 'border-rust' : 'border-transparent'
                }`}
              >
                <Icon3D name={tab.icon} size={16} />
                <Text
                  className={`font-medium text-xs ${
                    active ? 'text-rust' : 'text-muted'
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
        <View className="mx-4 mt-3 flex-row items-center gap-2 rounded border border-rust/40 bg-paper p-3">
          <Icon3D name="alert" size={20} />
          <Text className="flex-1 font-body text-xs text-rust">{error}</Text>
        </View>
      ) : null}

      <FlatList
        data={filteredOrders}
        keyExtractor={(item) => item.id}
        contentContainerClassName="gap-3 p-4"
        refreshing={loading}
        onRefresh={() => void loadOrders()}
        ListEmptyComponent={
          !loading ? (
            <Card className="items-center gap-2 py-10">
              <View className="h-16 w-16 items-center justify-center rounded-full bg-canvas">
                <Icon3D name="box" size={44} />
              </View>
              <Text className="font-display text-base text-ink">Belum ada pesanan</Text>
              <Text className="text-center font-body text-xs text-muted">
                Pesanan Anda pada tab ini akan muncul di sini.
              </Text>
            </Card>
          ) : undefined
        }
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push(`/pesanan/${item.id}`)}>
            <Card className="gap-3">
              <View className="flex-row items-center justify-between border-b border-line pb-2">
                <View className="flex-row items-center gap-1.5">
                  <Icon3D name="store" size={18} />
                  <Text className="font-mono text-xs text-ink">{item.kode}</Text>
                </View>
                <OrderStatusBadge status={item.status} />
              </View>

              <View className="flex-row items-center gap-3">
                <View className="h-12 w-12 items-center justify-center rounded border border-line bg-canvas">
                  <Icon3D name="plant" size={36} />
                </View>
                <View className="flex-1 gap-1">
                  <Text className="font-medium text-sm text-ink">
                    {item.items?.[0]?.nama_tanaman ?? 'Pesanan Tanaman PlantLog'}
                  </Text>
                  <View className="flex-row items-center gap-2">
                    {item.kurir ? (
                      <View className="flex-row items-center gap-1 rounded bg-canvas px-2 py-0.5">
                        <Icon3D name="truck" size={14} />
                        <Text className="font-mono text-[10px] uppercase text-moss">
                          {item.kurir} {item.no_resi ? `· ${item.no_resi}` : ''}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </View>

              <View className="flex-row items-center justify-between border-t border-line pt-2">
                <View>
                  <Text className="font-body text-[11px] text-muted">Total Pesanan</Text>
                  <Text className="font-bold text-base text-rust">{rupiah(item.total)}</Text>
                </View>
                <View className="flex-row items-center gap-1 rounded border border-border bg-canvas px-3 py-1.5">
                  <Text className="font-medium text-xs text-ink">
                    {item.status === 'menunggu_bayar'
                      ? 'Bayar Sekarang'
                      : item.status === 'dikirim'
                        ? 'Lacak'
                        : 'Lihat Detail'}
                  </Text>
                  <Icon3D name="arrowRight" size={16} />
                </View>
              </View>
            </Card>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
