import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { goBack } from '../../shared/lib/navigation';
import { useResponsive } from '../../shared/lib/useResponsive';
import { Card, Icon3D } from '../../shared/ui';
import { useAuth } from '../auth';
import { BuyerBottomNav } from '../tanaman/components/BuyerBottomNav';
import { useCart } from '../pesanan/services/cartStore';
import {
  fetchUserNotifications,
  getReadNotificationIds,
  markAllNotificationsRead,
  markNotificationRead,
  type NotifCategory,
  type NotificationItem,
} from './notificationService';

type NotifTab = 'semua' | NotifCategory;

const tabs: { key: NotifTab; label: string }[] = [
  { key: 'semua', label: 'Semua' },
  { key: 'transaksi', label: 'Transaksi' },
  { key: 'restock', label: 'Restock' },
  { key: 'info', label: 'Info' },
];

export function NotificationsScreen() {
  const router = useRouter();
  const { user, hasStore, session, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const authUserId = user?.id;
  const accessToken = session?.access_token;
  const { isTablet } = useResponsive();
  const { totalCount } = useCart();
  const [activeTab, setActiveTab] = useState<NotifTab>('semua');
  const [allItems, setAllItems] = useState<NotificationItem[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const userId = authUserId ?? 'guest';

  const loadNotifications = useCallback(async () => {
    if (isAuthLoading) {
      return;
    }
    if (!isAuthenticated || !authUserId) {
      setAllItems([]);
      setError('');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [result, localReadSet] = await Promise.all([
        fetchUserNotifications({
          userId: authUserId,
          hasStore,
          token: accessToken,
        }),
        getReadNotificationIds(userId),
      ]);
      const mergedRead = new Set(localReadSet);
      for (const id of result.remoteReadIds) {
        mergedRead.add(id);
      }
      setAllItems(result.items);
      setReadIds(mergedRead);
      if (result.error) {
        setError(result.error);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat notifikasi.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, authUserId, hasStore, isAuthLoading, isAuthenticated, userId]);

  useFocusEffect(
    useCallback(() => {
      void loadNotifications();
    }, [loadNotifications]),
  );

  const items = useMemo(
    () =>
      activeTab === 'semua'
        ? allItems
        : allItems.filter((n) => n.category === activeTab),
    [activeTab, allItems],
  );

  const unreadCount = useMemo(
    () => allItems.filter((item) => !readIds.has(item.id)).length,
    [allItems, readIds],
  );

  const handleOpenNotification = async (item: NotificationItem) => {
    const nextRead = await markNotificationRead(item, userId, session?.access_token);
    setReadIds(new Set([...readIds, ...nextRead]));
    if (item.route) {
      router.push(item.route as never);
    }
  };

  const handleMarkAllRead = async () => {
    const nextRead = await markAllNotificationsRead(allItems, userId, session?.access_token);
    setReadIds(new Set([...readIds, ...nextRead]));
  };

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
        <View className="items-center">
          <Text className="font-display text-[21px] text-ink dark:text-ink-dark">Notifikasi</Text>
          {unreadCount > 0 ? (
            <Text className="font-mono text-[10px] text-rust dark:text-rust-dark">
              {unreadCount} belum dibaca
            </Text>
          ) : null}
        </View>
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

      <View className="mx-auto w-full max-w-5xl flex-row items-center justify-between gap-2 border-b border-line bg-paper px-4 py-2.5 dark:border-line-dark dark:bg-paper-dark">
        <View className="flex-row gap-2">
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
                    active ? 'text-paper dark:text-canvas-dark' : 'text-moss dark:text-moss-dark'
                  }`}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {unreadCount > 0 ? (
          <Pressable onPress={() => void handleMarkAllRead()}>
            <Text className="font-mono text-[11px] text-leaf dark:text-leaf-dark">
              Tandai Dibaca
            </Text>
          </Pressable>
        ) : null}
      </View>

      <FlatList
        className="mx-auto w-full max-w-5xl flex-1"
        contentContainerStyle={{ padding: isTablet ? 20 : 16, gap: 12 }}
        data={items}
        keyExtractor={(item) => item.id}
        refreshing={loading}
        onRefresh={() => void loadNotifications()}
        ListHeaderComponent={
          error ? (
            <View className="flex-row items-center justify-between gap-2 rounded-xl border border-rust/40 bg-paper p-3 dark:border-rust-dark/40 dark:bg-paper-dark">
              <View className="flex-1 flex-row items-center gap-2">
                <Icon3D name="alert" size={18} />
                <Text className="flex-1 font-body text-xs text-rust dark:text-rust-dark">
                  {error}
                </Text>
              </View>
              <Pressable
                onPress={() => void loadNotifications()}
                className="rounded-lg border border-rust/40 px-2.5 py-1"
              >
                <Text className="font-mono text-[10px] text-rust dark:text-rust-dark">Coba Lagi</Text>
              </Pressable>
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          !loading ? (
            <Card className="items-center gap-2 py-10">
              <Icon3D name="bell" size={40} />
              <Text className="font-display text-base text-ink dark:text-ink-dark">
                Belum ada notifikasi
              </Text>
              <Text className="text-center font-body text-xs text-muted dark:text-muted-dark">
                Pembaruan pesanan dan stok tanaman akan tampil di sini.
              </Text>
            </Card>
          ) : undefined
        }
        renderItem={({ item }) => {
          const isUnread = !readIds.has(item.id);
          return (
            <Pressable onPress={() => void handleOpenNotification(item)}>
              <Card
                className={`gap-2.5 rounded-2xl ${
                  isUnread ? 'border-leaf/50 dark:border-leaf-dark/50' : ''
                }`}
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-2">
                    <Icon3D name={item.icon} size={22} />
                    <Text className="font-mono text-[10px] uppercase tracking-wider text-leaf dark:text-leaf-dark">
                      {item.tag}
                    </Text>
                    {isUnread ? (
                      <View className="h-2 w-2 rounded-full bg-rust dark:bg-rust-dark" />
                    ) : null}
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
                  <View className="mt-1 flex-row items-center justify-between rounded-xl border border-line bg-canvas px-3 py-2.5 dark:border-line-dark dark:bg-canvas-dark">
                    <View className="flex-1 gap-0.5">
                      <Text className="font-medium text-xs text-ink dark:text-ink-dark">
                        {item.previewTitle}
                      </Text>
                      <Text className="font-mono text-[10px] text-muted dark:text-muted-dark">
                        {item.previewSubtitle}
                      </Text>
                    </View>
                    <Icon3D name="arrowRight" size={20} />
                  </View>
                ) : null}
              </Card>
            </Pressable>
          );
        }}
      />
      <BuyerBottomNav active="notifikasi" />
    </SafeAreaView>
  );
}
