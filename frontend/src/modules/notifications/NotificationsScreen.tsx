import { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { goBack } from '../../shared/lib/navigation';
import { useResponsive } from '../../shared/lib/useResponsive';
import { Card, Icon3D, type Icon3DName } from '../../shared/ui';
import { useCart } from '../pesanan/services/cartStore';

type NotifTab = 'semua' | 'transaksi' | 'restock' | 'info';

type NotifItem = {
  id: string;
  category: Exclude<NotifTab, 'semua'>;
  tag: string;
  date: string;
  title: string;
  body: string;
  previewTitle?: string;
  previewSubtitle?: string;
  icon: Icon3DName;
  route?: string;
};

const sampleNotifications: NotifItem[] = [
  {
    id: 'n-1',
    category: 'transaksi',
    tag: 'TRANSAKSI',
    date: 'Hari ini',
    title: 'Pesanan siap diproses penjual',
    body: 'Pembayaran telah dikonfirmasi. Penjual sedang menyiapkan tanaman dengan packing aman.',
    previewTitle: 'Monstera Thai Constellation',
    previewSubtitle: 'Pantau status pengiriman di Belanjaan Saya',
    icon: 'truck',
    route: '/pesanan',
  },
  {
    id: 'n-2',
    category: 'restock',
    tag: 'RESTOCK WISHLIST',
    date: 'Kemarin',
    title: 'Tanaman wishlist tersedia kembali',
    body: 'Stok pot baru saja ditambahkan oleh kebun. Segera masukkan ke keranjang sebelum habis.',
    previewTitle: 'Philodendron Pink Princess',
    previewSubtitle: 'Stok tersedia · Kunjungi Katalog',
    icon: 'plant',
    route: '/',
  },
  {
    id: 'n-3',
    category: 'info',
    tag: 'INFO AKUN',
    date: '2 hari lalu',
    title: 'Satu akun untuk Beli & Jual',
    body: 'Anda kini dapat berbelanja lintas toko sekaligus membuka toko sendiri lewat menu Buka Toko.',
    icon: 'store',
    route: '/toko/buka',
  },
];

const tabs: { key: NotifTab; label: string }[] = [
  { key: 'semua', label: 'Semua' },
  { key: 'transaksi', label: 'Transaksi' },
  { key: 'restock', label: 'Restock' },
  { key: 'info', label: 'Info' },
];

export function NotificationsScreen() {
  const router = useRouter();
  const { isTablet } = useResponsive();
  const { totalCount } = useCart();
  const [activeTab, setActiveTab] = useState<NotifTab>('semua');

  const items = useMemo(
    () =>
      activeTab === 'semua'
        ? sampleNotifications
        : sampleNotifications.filter((n) => n.category === activeTab),
    [activeTab],
  );

  return (
    <SafeAreaView className="flex-1 bg-canvas dark:bg-canvas-dark" edges={['top', 'left', 'right']}>
      <View className="mx-auto w-full max-w-5xl flex-row items-center justify-between border-b border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => goBack(router, '/')}
          className="h-10 w-10 items-center justify-center rounded-full border border-line bg-canvas dark:border-line-dark dark:bg-canvas-dark"
        >
          <Icon3D name="back" size={24} />
        </Pressable>
        <Text className="font-display text-lg text-ink dark:text-ink-dark">Notifikasi</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Keranjang"
          onPress={() => router.push('/keranjang')}
          className="relative h-10 w-10 items-center justify-center rounded-full border border-line bg-canvas dark:border-line-dark dark:bg-canvas-dark"
        >
          <Icon3D name="cart" size={22} />
          {totalCount > 0 ? (
            <View className="absolute -right-1 -top-1 h-5 min-w-5 items-center justify-center rounded-full bg-rust px-1">
              <Text className="font-mono text-[10px] text-paper">{totalCount}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      <View className="mx-auto w-full max-w-5xl flex-row gap-2 border-b border-line bg-paper px-4 py-2.5 dark:border-line-dark dark:bg-paper-dark">
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setActiveTab(tab.key)}
              className={`rounded-full px-3.5 py-1.5 ${
                active ? 'bg-ink dark:bg-leaf-dark' : 'bg-canvas dark:bg-canvas-dark'
              }`}
            >
              <Text
                className={`font-mono text-xs ${
                  active ? 'text-paper' : 'text-moss dark:text-moss-dark'
                }`}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <FlatList
        className="mx-auto w-full max-w-5xl flex-1"
        contentContainerStyle={{ padding: isTablet ? 20 : 16, gap: 12 }}
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <Card className="gap-2.5 rounded-2xl">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-2">
                <Icon3D name={item.icon} size={22} />
                <Text className="font-mono text-[10px] uppercase tracking-wider text-leaf dark:text-leaf-dark">
                  {item.tag}
                </Text>
              </View>
              <Text className="font-mono text-[10px] text-muted dark:text-muted-dark">
                {item.date}
              </Text>
            </View>
            <Text className="font-bold text-sm text-ink dark:text-ink-dark">{item.title}</Text>
            <Text className="font-body text-xs leading-5 text-moss dark:text-moss-dark">
              {item.body}
            </Text>
            {item.previewTitle ? (
              <Pressable
                onPress={() => item.route && router.push(item.route as never)}
                className="mt-1 flex-row items-center justify-between rounded-xl border border-line bg-canvas px-3 py-2.5 dark:border-line-dark dark:bg-canvas-dark"
              >
                <View className="flex-1 gap-0.5">
                  <Text className="font-medium text-xs text-ink dark:text-ink-dark">
                    {item.previewTitle}
                  </Text>
                  <Text className="font-mono text-[10px] text-muted dark:text-muted-dark">
                    {item.previewSubtitle}
                  </Text>
                </View>
                <Icon3D name="arrowRight" size={20} />
              </Pressable>
            ) : null}
          </Card>
        )}
      />
    </SafeAreaView>
  );
}
