import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { rupiah } from '../../../shared/lib/format';
import { Button, Card } from '../../../shared/ui';
import { OrderStatusBadge } from '../components/OrderStatusBadge';
import { listOrders } from '../services/orderService';
import type { Order } from '../types';

export function OrderListScreen() {
  const router = useRouter();
  const [scope, setScope] = useState<'pembeli' | 'toko'>('pembeli');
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

  return (
    <SafeAreaView className="flex-1 bg-canvas">
      <View className="flex-row items-center justify-between border-b border-line px-4 py-3">
        <Button title="Kembali" variant="ghost" onPress={() => router.back()} />
        <Text className="font-display text-lg text-ink">Pesanan</Text>
        <View className="w-16" />
      </View>

      <View className="flex-row gap-2 px-4 pt-3">
        <Pressable
          onPress={() => setScope('pembeli')}
          className={`flex-1 rounded border py-2 ${
            scope === 'pembeli' ? 'border-ink bg-ink' : 'border-border bg-paper'
          }`}
        >
          <Text
            className={`text-center font-medium text-xs ${
              scope === 'pembeli' ? 'text-paper' : 'text-ink'
            }`}
          >
            Riwayat Saya
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setScope('toko')}
          className={`flex-1 rounded border py-2 ${
            scope === 'toko' ? 'border-ink bg-ink' : 'border-border bg-paper'
          }`}
        >
          <Text
            className={`text-center font-medium text-xs ${
              scope === 'toko' ? 'text-paper' : 'text-ink'
            }`}
          >
            Pesanan Masuk (Penjual)
          </Text>
        </Pressable>
      </View>

      {error ? (
        <View className="mx-4 mt-3 rounded border border-rust/40 bg-paper p-3">
          <Text className="font-body text-xs text-rust">{error}</Text>
        </View>
      ) : null}

      <FlatList
        data={orders}
        keyExtractor={(item) => item.id}
        contentContainerClassName="gap-3 p-4"
        refreshing={loading}
        onRefresh={() => void loadOrders()}
        ListEmptyComponent={
          !loading ? (
            <Card className="items-center py-8">
              <Text className="font-display text-base text-ink">Belum ada pesanan</Text>
              <Text className="mt-1 font-body text-xs text-muted">
                Pesanan Anda akan muncul di sini setelah checkout.
              </Text>
            </Card>
          ) : undefined
        }
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push(`/pesanan/${item.id}`)}>
            <Card className="gap-2">
              <View className="flex-row items-center justify-between">
                <Text className="font-mono text-xs text-muted">{item.kode}</Text>
                <OrderStatusBadge status={item.status} />
              </View>
              <View className="flex-row items-center justify-between">
                <Text className="font-bold text-base text-rust">{rupiah(item.total)}</Text>
                {item.no_resi ? (
                  <Text className="font-mono text-xs text-moss">Resi: {item.no_resi}</Text>
                ) : null}
              </View>
            </Card>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
