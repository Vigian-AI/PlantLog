import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { goBack } from '../../../shared/lib/navigation';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { Card, Icon3D } from '../../../shared/ui';
import { useAuth } from '../../auth';
import { listConversations } from '../services/chatService';
import type { ChatConversation } from '../types';

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ChatListScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { isTablet } = useResponsive();
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError('');
    try {
      const rows = await listConversations(user.id);
      setConversations(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar percakapan.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <SafeAreaView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="flex-row items-center justify-between border-b border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => goBack(router, '/')}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="back" size={32} />
        </Pressable>
        <Text className="font-display text-[21px] text-ink dark:text-ink-dark">Pesan & Chat</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Muat ulang"
          onPress={() => void load()}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="refresh" size={26} />
        </Pressable>
      </View>

      <FlatList
        className="mx-auto w-full max-w-4xl flex-1"
        contentContainerStyle={{ padding: isTablet ? 20 : 16, gap: 12 }}
        data={conversations}
        keyExtractor={(item) => item.id}
        refreshing={loading}
        onRefresh={() => void load()}
        ListHeaderComponent={
          error ? (
            <View className="flex-row items-center justify-between gap-2 rounded-xl border border-rust/40 bg-paper p-3 dark:border-rust-dark/40 dark:bg-paper-dark">
              <View className="flex-1 flex-row items-center gap-2">
                <Icon3D name="alert" size={20} />
                <Text className="flex-1 font-body text-xs text-rust dark:text-rust-dark">
                  {error}
                </Text>
              </View>
              <Pressable
                onPress={() => void load()}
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
              <Icon3D name="chat" size={40} />
              <Text className="font-display text-base text-ink dark:text-ink-dark">
                Belum ada percakapan
              </Text>
              <Text className="text-center font-body text-xs text-muted dark:text-muted-dark">
                Ketuk tombol chat di halaman detail produk untuk menghubungi penjual.
              </Text>
            </Card>
          ) : undefined
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/chat/[id]',
                params: {
                  id: item.id,
                  title: item.nama_lawan || 'Percakapan',
                  plantName: item.nama_tanaman || '',
                },
              } as never)
            }
          >
            <Card className="flex-row items-center gap-3">
              <View className="h-11 w-11 items-center justify-center rounded-full bg-canvas dark:bg-canvas-dark">
                <Icon3D name="store" size={22} />
              </View>
              <View className="flex-1 gap-0.5">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="font-bold text-[15px] text-ink dark:text-ink-dark" numberOfLines={1}>
                    {item.nama_lawan || 'Penjual PlantLog'}
                  </Text>
                  <Text className="font-mono text-[10px] text-muted dark:text-muted-dark">
                    {formatTime(item.last_message_at)}
                  </Text>
                </View>
                <Text className="font-body text-xs text-muted dark:text-muted-dark" numberOfLines={1}>
                  {item.last_message || item.nama_tanaman || 'Mulai percakapan...'}
                </Text>
              </View>
              <Icon3D name="arrowRight" size={18} />
            </Card>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
