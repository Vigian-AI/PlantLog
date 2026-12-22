import { useCallback, useMemo, useState } from 'react';
import { FlatList, Image, Pressable, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { goBack } from '../../../shared/lib/navigation';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { colors } from '../../../shared/theme/colors';
import { Badge, Card, Icon3D } from '../../../shared/ui';
import { useAuth } from '../../auth';
import { TokoBottomNav } from '../../toko/components/TokoBottomNav';
import type { Plant } from '../../tanaman/types';
import { listJournalEntries, listMonitorablePlants } from '../services/journalService';
import type { JournalActivity, JournalEntry } from '../types';

const activityLabels: Record<JournalActivity, { label: string; tone: 'neutral' | 'moss' | 'rust' }> = {
  perawatan: { label: 'Perawatan', tone: 'moss' },
  siram: { label: 'Siram', tone: 'moss' },
  pupuk: { label: 'Pupuk', tone: 'moss' },
  repotting: { label: 'Repotting', tone: 'neutral' },
  panen: { label: 'Siap Jual', tone: 'moss' },
  stok: { label: 'Cek Stok', tone: 'rust' },
};

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function JurnalScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const userId = user?.id;
  const { isTablet, isWideTablet } = useResponsive();
  const numColumns = isWideTablet ? 3 : isTablet ? 2 : 1;

  const [plants, setPlants] = useState<Plant[]>([]);
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [plantList, journalList] = await Promise.all([
        listMonitorablePlants(userId),
        listJournalEntries(),
      ]);
      setPlants(plantList);
      setEntries(journalList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar jurnal produk.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void loadAll();
    }, [loadAll]),
  );

  const visiblePlants = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('id-ID');
    if (!q) {
      return plants;
    }
    return plants.filter((p) => p.nama_tanaman.toLocaleLowerCase('id-ID').includes(q));
  }, [plants, search]);

  const entriesByPlant = useMemo(() => {
    const map = new Map<string, JournalEntry[]>();
    for (const entry of entries) {
      if (!entry.tanaman_id) {
        continue;
      }
      const list = map.get(entry.tanaman_id) ?? [];
      list.push(entry);
      map.set(entry.tanaman_id, list);
    }
    return map;
  }, [entries]);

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
        <Text className="font-display text-[21px] text-ink dark:text-ink-dark">Jurnal Produk</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Muat ulang"
          onPress={() => void loadAll()}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="refresh" size={28} />
        </Pressable>
      </View>

      <View className="mx-auto w-full max-w-6xl px-4 pt-3 pb-1">
        <View className="h-11 flex-row items-center gap-2 rounded border border-border bg-paper px-3 dark:border-border-dark dark:bg-paper-dark">
          <Icon3D name="search" size={18} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Cari produk untuk lihat jurnalnya..."
            placeholderTextColor={colors.muted}
            className="flex-1 font-body text-sm text-ink dark:text-ink-dark"
          />
        </View>
      </View>

      {error ? (
        <View className="mx-auto mt-2 w-full max-w-6xl px-4">
          <View className="flex-row items-center gap-2 rounded border border-rust/40 bg-paper p-3 dark:border-rust-dark/40 dark:bg-paper-dark">
            <Icon3D name="alert" size={20} />
            <Text className="flex-1 font-body text-xs text-rust dark:text-rust-dark">{error}</Text>
          </View>
        </View>
      ) : null}

      <FlatList
        key={`jurnal-products-${numColumns}`}
        className="mx-auto w-full max-w-6xl flex-1"
        data={visiblePlants}
        keyExtractor={(item) => item.id}
        numColumns={numColumns}
        refreshing={loading}
        onRefresh={() => void loadAll()}
        contentContainerStyle={{ paddingHorizontal: isTablet ? 18 : 10, paddingVertical: 12 }}
        ListEmptyComponent={
          !loading ? (
            <View className="px-2">
              <Card className="items-center gap-2 py-10">
                <Icon3D name="book" size={40} />
                <Text className="font-display text-base text-ink dark:text-ink-dark">Produk tidak ditemukan</Text>
                <Text className="text-center font-body text-xs text-muted dark:text-muted-dark">
                  Tambahkan produk di katalog untuk mulai mencatat jurnal perkembangannya.
                </Text>
              </Card>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => {
          const plantEntries = entriesByPlant.get(item.id) ?? [];
          const latest = plantEntries[0];
          const latestMeta = latest ? activityLabels[latest.aktivitas] : null;

          return (
            <View style={{ width: `${100 / numColumns}%`, padding: 6 }}>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/jurnal/[tanamanId]',
                    params: { tanamanId: item.id },
                  })
                }
              >
                <Card className="gap-2.5">
                  <View className="flex-row items-center gap-3">
                    <View
                      className="items-center justify-center overflow-hidden rounded border border-line bg-canvas dark:border-line-dark dark:bg-canvas-dark"
                      style={{ width: 56, aspectRatio: 3 / 4 }}
                    >
                      {item.foto_tanaman ? (
                        <Image
                          source={{ uri: item.foto_tanaman }}
                          className="h-full w-full"
                          resizeMode="cover"
                        />
                      ) : (
                        <Icon3D name="plant" size={30} />
                      )}
                    </View>

                    <View className="flex-1 gap-1">
                      <Text className="font-display text-base text-ink dark:text-ink-dark" numberOfLines={1}>
                        {item.nama_tanaman}
                      </Text>
                      <Text className="font-mono text-[10px] text-muted dark:text-muted-dark">
                        {item.kode_spesimen ? `PL · ${item.kode_spesimen}` : 'SPESIMEN'} · STOK {item.stok_pot}
                      </Text>
                      <View className="flex-row items-center gap-2 pt-0.5">
                        <Badge tone={plantEntries.length > 0 ? 'moss' : 'neutral'}>
                          {plantEntries.length} Catatan
                        </Badge>
                        {latestMeta ? (
                          <Badge tone={latestMeta.tone}>{latestMeta.label}</Badge>
                        ) : null}
                      </View>
                    </View>
                  </View>

                  <View className="flex-row items-center justify-between border-t border-line pt-2 dark:border-line-dark">
                    <Text className="flex-1 pr-2 font-body text-xs text-muted dark:text-muted-dark" numberOfLines={1}>
                      {latest
                        ? `${latest.judul} · ${formatShortDate(latest.dicatat_pada)}`
                        : 'Belum ada catatan perkembangan'}
                    </Text>
                    <Icon3D name="arrowRight" size={16} />
                  </View>
                </Card>
              </Pressable>
            </View>
          );
        }}
      />
      <TokoBottomNav active="jurnal" />
    </SafeAreaView>
  );
}
