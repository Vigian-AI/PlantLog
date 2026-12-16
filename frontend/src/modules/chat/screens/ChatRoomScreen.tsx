import { useCallback, useEffect, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { goBack } from '../../../shared/lib/navigation';
import { useThemeColors } from '../../../shared/theme/colors';
import { Icon3D } from '../../../shared/ui';
import { useAuth } from '../../auth';
import { getConversationById, listMessages, sendMessage } from '../services/chatService';
import type { ChatMessage } from '../types';

function formatMsgTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

export function ChatRoomScreen() {
  const router = useRouter();
  const { colors } = useThemeColors();
  const { user } = useAuth();
  const params = useLocalSearchParams<{
    id: string;
    title?: string;
    plantName?: string;
  }>();
  const conversationId = params.id ?? '';
  const [headerTitle, setHeaderTitle] = useState(params.title || 'Chat Penjual');
  const [plantLabel, setPlantLabel] = useState(params.plantName || '');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const loadRoom = useCallback(async () => {
    if (!conversationId) return;
    setError('');
    try {
      const [conv, msgs] = await Promise.all([
        getConversationById(conversationId, user?.id),
        listMessages(conversationId),
      ]);
      if (conv?.nama_lawan && !params.title) {
        setHeaderTitle(conv.nama_lawan);
      }
      if (conv?.nama_tanaman && !params.plantName) {
        setPlantLabel(conv.nama_tanaman);
      }
      setMessages(msgs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat riwayat pesan.');
    }
  }, [conversationId, params.plantName, params.title, user?.id]);

  useEffect(() => {
    void loadRoom();
  }, [loadRoom]);

  useEffect(() => {
    if (!conversationId) return;
    const timer = setInterval(() => {
      void listMessages(conversationId).then(setMessages).catch(() => undefined);
    }, 5000);
    return () => clearInterval(timer);
  }, [conversationId]);

  const handleSend = async () => {
    const clean = draft.trim();
    if (!clean || !conversationId || !user?.id || sending) return;
    setSending(true);
    setError('');
    try {
      const sent = await sendMessage({
        conversationId,
        senderId: user.id,
        text: clean,
      });
      setMessages((prev) => [...prev, sent]);
      setDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim pesan. Coba lagi.');
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="flex-row items-center justify-between border-b border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => goBack(router, '/chat')}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="back" size={32} />
        </Pressable>
        <View className="mx-3 flex-1 items-center">
          <Text className="font-display text-[19px] text-ink dark:text-ink-dark" numberOfLines={1}>
            {headerTitle}
          </Text>
          {plantLabel ? (
            <Text className="font-mono text-[10px] text-leaf dark:text-leaf-dark" numberOfLines={1}>
              Produk: {plantLabel}
            </Text>
          ) : null}
        </View>
        <View className="h-9 w-9" />
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {error ? (
          <View className="mx-auto w-full max-w-4xl px-4 pt-3">
            <View className="flex-row items-center justify-between gap-2 rounded-xl border border-rust/40 bg-paper p-3 dark:border-rust-dark/40 dark:bg-paper-dark">
              <View className="flex-1 flex-row items-center gap-2">
                <Icon3D name="alert" size={18} />
                <Text className="flex-1 font-body text-xs text-rust dark:text-rust-dark">
                  {error}
                </Text>
              </View>
              <Pressable
                onPress={() => void loadRoom()}
                className="rounded-lg border border-rust/40 px-2.5 py-1"
              >
                <Text className="font-mono text-[10px] text-rust dark:text-rust-dark">Muat Ulang</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <FlatList
          className="mx-auto w-full max-w-4xl flex-1"
          contentContainerStyle={{ padding: 16, gap: 10 }}
          data={messages}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={
            <View className="items-center py-10">
              <Text className="font-body text-xs text-muted dark:text-muted-dark">
                Kirim pesan untuk menanyakan stok, kondisi daun, atau pengiriman tanaman.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isMine = item.pengirim_id === user?.id;
            return (
              <View className={isMine ? 'items-end' : 'items-start'}>
                <View
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 ${
                    isMine
                      ? 'bg-ink dark:bg-leaf-dark'
                      : 'border border-border bg-paper dark:border-border-dark dark:bg-paper-dark'
                  }`}
                >
                  <Text
                    className={`font-body text-sm ${
                      isMine ? 'text-paper dark:text-canvas-dark' : 'text-ink dark:text-ink-dark'
                    }`}
                  >
                    {item.isi}
                  </Text>
                  <Text
                    className={`mt-1 text-right font-mono text-[9px] ${
                      isMine
                        ? 'text-paper/70 dark:text-canvas-dark/70'
                        : 'text-muted dark:text-muted-dark'
                    }`}
                  >
                    {formatMsgTime(item.created_at)}
                  </Text>
                </View>
              </View>
            );
          }}
        />

        <View className="mx-auto w-full max-w-4xl flex-row items-center gap-2 border-t border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Tulis pesan ke penjual..."
            placeholderTextColor={colors.muted}
            onSubmitEditing={() => void handleSend()}
            returnKeyType="send"
            className="h-11 flex-1 rounded-full border border-border bg-canvas px-4 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Kirim Pesan"
            disabled={!draft.trim() || sending}
            onPress={() => void handleSend()}
            className="h-11 w-11 items-center justify-center rounded-full bg-ink active:opacity-80 disabled:opacity-40 dark:bg-leaf-dark"
          >
            <Icon3D name="send" size={20} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
