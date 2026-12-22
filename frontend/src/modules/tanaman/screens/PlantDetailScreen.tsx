import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { rupiah } from '../../../shared/lib/format';
import { goBack } from '../../../shared/lib/navigation';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { useThemeColors } from '../../../shared/theme/colors';
import { Badge, Button, Card, Icon3D } from '../../../shared/ui';
import { useAuth } from '../../auth';
import { openOrCreateConversation } from '../../chat/services/chatService';
import { listJournalEntries } from '../../jurnal/services/journalService';
import type { JournalActivity, JournalEntry } from '../../jurnal/types';
import { useCart } from '../../pesanan/services/cartStore';
import { fetchPlantById, getPlantPhotos, useLocalCatalog } from '../services/catalog';
import { listPlantReviews, type PlantReview } from '../services/reviewService';
import { PLANT_CATEGORY_LABELS, type Difficulty, type Plant } from '../types';

const difficultyLabel: Record<Difficulty, { label: string; tone: 'moss' | 'neutral' | 'rust' }> = {
  mudah: { label: 'Mudah dirawat', tone: 'moss' },
  sedang: { label: 'Sedang', tone: 'neutral' },
  sulit: { label: 'Sulit', tone: 'rust' },
};

const activityLabel: Record<JournalActivity, { label: string; tone: 'moss' | 'neutral' | 'rust' }> = {
  perawatan: { label: 'Perawatan', tone: 'moss' },
  siram: { label: 'Siram', tone: 'moss' },
  pupuk: { label: 'Pupuk', tone: 'moss' },
  repotting: { label: 'Repotting', tone: 'neutral' },
  panen: { label: 'Siap Jual', tone: 'moss' },
  stok: { label: 'Cek Stok', tone: 'rust' },
};

function formatHistoryDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function PlantDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const plantId = id ?? '';
  const { user, profile } = useAuth();
  const { isTablet, isWideTablet } = useResponsive();
  const { colors } = useThemeColors();
  const catalog = useLocalCatalog();
  const { items: cartItems, addToCart } = useCart();

  const cachedPlant = useMemo(
    () => catalog.find((p) => p.id === plantId) ?? null,
    [catalog, plantId],
  );
  const [remotePlant, setRemotePlant] = useState<Plant | null>(null);
  const [plantLoading, setPlantLoading] = useState(!cachedPlant && Boolean(plantId));

  const plant = remotePlant ?? cachedPlant;
  const isOwnPlant = Boolean(user?.id && plant?.penjual_id && plant.penjual_id === user.id);
  const photos = useMemo(() => (plant ? getPlantPhotos(plant) : []), [plant]);

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [historyEntries, setHistoryEntries] = useState<JournalEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [reviews, setReviews] = useState<PlantReview[]>([]);

  useEffect(() => {
    if (!plantId) {
      return;
    }
    let active = true;
    const controller = new AbortController();
    void (async () => {
      await Promise.resolve();
      if (!active) return;
      setPlantLoading(true);
      setHistoryLoading(true);
      setError('');
      try {
        const [fetchedPlant, rows, revs] = await Promise.all([
          fetchPlantById(plantId, controller.signal),
          listJournalEntries({ tanamanId: plantId }).catch(() => []),
          listPlantReviews(plantId).catch(() => []),
        ]);
        if (!active) return;
        setRemotePlant(fetchedPlant);
        setHistoryEntries(rows);
        setReviews(revs);
      } catch (err) {
        if (!active || controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Gagal memuat detail tanaman.');
      } finally {
        if (active) {
          setPlantLoading(false);
          setHistoryLoading(false);
        }
      }
    })();
    return () => {
      active = false;
      controller.abort();
    };
  }, [plantId]);

  const safeIdx = selectedIdx < photos.length ? selectedIdx : 0;
  const activePhoto = photos[safeIdx] ?? '';
  const qtyInCart = cartItems.find((c) => c.tanaman_id === plantId)?.jumlah ?? 0;

  const galleryCard = (
    <Card className="gap-3">
      <View
        className="w-full max-w-[320px] self-center items-center justify-center overflow-hidden rounded border border-line bg-canvas dark:border-line-dark dark:bg-canvas-dark"
        style={{ aspectRatio: 4 / 5 }}
      >
        {activePhoto ? (
          <Image
            source={{ uri: activePhoto }}
            className="h-full w-full"
            resizeMode="cover"
          />
        ) : (
          <Icon3D name="plant" size={56} />
        )}
      </View>

      {photos.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
          {photos.map((uri, idx) => {
            const active = idx === safeIdx;
            return (
              <Pressable
                key={`${uri}-${idx}`}
                onPress={() => setSelectedIdx(idx)}
                className={`overflow-hidden rounded border-2 ${
                  active ? 'border-ink dark:border-leaf-dark' : 'border-line dark:border-line-dark'
                }`}
                style={{ width: 56, aspectRatio: 4 / 5 }}
              >
                <Image source={{ uri }} className="h-full w-full" resizeMode="cover" />
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {photos.length > 1 ? (
        <Text className="font-mono text-[10px] text-muted dark:text-muted-dark">
          Foto {safeIdx + 1} dari {photos.length}
        </Text>
      ) : null}
    </Card>
  );

  const infoCard = plant ? (
    <View className="gap-3">
      <Card className="gap-3">
        <View className="flex-row items-start justify-between gap-2">
          <View className="flex-1 gap-1">
            <Text className="font-display text-2xl text-ink dark:text-ink-dark">{plant.nama_tanaman}</Text>
            <Text className="font-mono text-[11px] uppercase tracking-wider text-muted dark:text-muted-dark">
              {plant.kode_spesimen ? `PL · ${plant.kode_spesimen}` : 'TANAMAN PILIHAN'}
            </Text>
          </View>
          <View className="flex-row flex-wrap items-center gap-1.5">
            {plant.kategori ? (
              <Badge tone="neutral">{PLANT_CATEGORY_LABELS[plant.kategori]}</Badge>
            ) : null}
            {plant.tingkat_kesulitan ? (
              <Badge tone={difficultyLabel[plant.tingkat_kesulitan].tone}>
                {difficultyLabel[plant.tingkat_kesulitan].label}
              </Badge>
            ) : null}
          </View>
        </View>

        <View className="flex-row items-center justify-between border-y border-line py-3 dark:border-line-dark">
          <View>
            <Text className="font-mono text-[10px] uppercase text-muted dark:text-muted-dark">Harga Jual</Text>
            <Text className="font-bold text-2xl text-rust dark:text-rust-dark">{rupiah(plant.harga)}</Text>
          </View>
          <View className="items-end">
            <Text className="font-mono text-[10px] uppercase text-muted dark:text-muted-dark">Ketersediaan</Text>
            <Text className="font-mono text-sm text-moss dark:text-moss-dark">
              {plant.stok_pot > 0 ? `STOK ${plant.stok_pot} POT` : 'STOK HABIS'}
            </Text>
          </View>
        </View>

        <View className="gap-1">
          <Text className="font-mono text-[10px] uppercase text-muted dark:text-muted-dark">Deskripsi Produk</Text>
          <Text className="font-body text-sm leading-5 text-ink dark:text-ink-dark">
            {plant.deskripsi?.trim() ||
              'Tanaman sehat terawat di nursery, siap diambil langsung di toko atau dikirim dengan pelindung tanaman.'}
          </Text>
        </View>
      </Card>

      <Card className="flex-row items-center justify-between gap-3">
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          <View className="h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-canvas dark:bg-canvas-dark">
            <Icon3D name="store" size={24} />
          </View>
          <View className="min-w-0 flex-1">
            <Text className="font-bold text-sm text-ink dark:text-ink-dark" numberOfLines={1}>
              {plant.nama_toko || 'Toko Penjual'}
            </Text>
            <Text className="font-mono text-[10px] text-muted dark:text-muted-dark" numberOfLines={1}>
              {isOwnPlant ? 'TOKO ANDA SENDIRI' : 'ETALASE PENJUAL'}
            </Text>
          </View>
        </View>
        <Pressable
          onPress={() =>
            router.push({
              pathname: '/toko/etalase/[pemilikId]',
              params: { pemilikId: plant.penjual_id || 'plantlog-official' },
            })
          }
          className="shrink-0 rounded-xl border border-ink px-3 py-2 active:opacity-80 dark:border-leaf-dark"
        >
          <Text className="font-bold text-xs text-ink dark:text-ink-dark" numberOfLines={1}>
            Kunjungi Toko
          </Text>
        </Pressable>
      </Card>

      <Card className="gap-3">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <Icon3D name="book" size={20} />
            <Text className="font-display text-base text-ink dark:text-ink-dark">
              Riwayat Tanaman ({historyEntries.length})
            </Text>
          </View>
          {historyLoading ? (
            <Text className="font-mono text-[10px] text-moss dark:text-moss-dark">Memuat...</Text>
          ) : null}
        </View>

        {historyEntries.length === 0 ? (
          <Text className="font-body text-xs text-muted dark:text-muted-dark">
            Belum ada catatan perawatan atau perkembangan untuk tanaman ini.
          </Text>
        ) : (
          <View className="gap-2.5">
            {historyEntries.slice(0, 5).map((entry) => {
              const act = activityLabel[entry.aktivitas] ?? activityLabel.perawatan;
              return (
                <View
                  key={entry.id}
                  className="gap-1.5 rounded-xl border border-line bg-canvas p-3 dark:border-line-dark dark:bg-canvas-dark"
                >
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="flex-1 font-bold text-xs text-ink dark:text-ink-dark" numberOfLines={1}>
                      {entry.judul}
                    </Text>
                    <Badge tone={act.tone}>{act.label}</Badge>
                  </View>
                  <Text className="font-body text-xs leading-4 text-moss dark:text-moss-dark">
                    {entry.catatan}
                  </Text>
                  {entry.foto_url ? (
                    <Image
                      source={{ uri: entry.foto_url }}
                      className="mt-1 h-32 w-full rounded-lg border border-line dark:border-line-dark"
                      resizeMode="cover"
                    />
                  ) : null}
                  <Text className="font-mono text-[10px] text-muted dark:text-muted-dark">
                    {formatHistoryDate(entry.dicatat_pada)}
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        {isOwnPlant ? (
          <Button
            title="Kelola Jurnal Produk"
            icon="book"
            variant="secondary"
            onPress={() =>
              router.push({
                pathname: '/jurnal/[tanamanId]',
                params: { tanamanId: plant.id },
              })
            }
          />
        ) : null}
      </Card>

      <Card className="gap-3">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <Icon3D name="star" size={20} />
            <Text className="font-display text-base text-ink dark:text-ink-dark">
              Ulasan Pembeli ({reviews.length})
            </Text>
          </View>
          {reviews.length > 0 ? (
            <Text className="font-mono text-xs font-bold text-rust dark:text-rust-dark">
              {(reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)} / 5
            </Text>
          ) : null}
        </View>
        {reviews.length === 0 ? (
          <Text className="font-body text-xs text-muted dark:text-muted-dark">
            Belum ada ulasan untuk tanaman ini.
          </Text>
        ) : (
          <View className="gap-2">
            {reviews.slice(0, 5).map((rev) => (
              <View
                key={rev.id}
                className="gap-1 rounded-xl border border-line bg-canvas p-3 dark:border-line-dark dark:bg-canvas-dark"
              >
                <View className="flex-row items-center justify-between">
                  <Text className="font-mono text-xs font-bold text-rust dark:text-rust-dark">
                    {'★'.repeat(rev.rating)}
                    {'☆'.repeat(5 - rev.rating)}
                  </Text>
                  <Text className="font-mono text-[10px] text-muted dark:text-muted-dark">
                    {formatHistoryDate(rev.created_at)}
                  </Text>
                </View>
                {rev.komentar ? (
                  <Text className="font-body text-xs text-ink dark:text-ink-dark">
                    {rev.komentar}
                  </Text>
                ) : null}
                {rev.foto_url ? (
                  <Image
                    source={{ uri: rev.foto_url }}
                    className="mt-1 h-24 w-24 rounded-lg border border-border"
                    resizeMode="cover"
                  />
                ) : null}
              </View>
            ))}
          </View>
        )}
      </Card>
    </View>
  ) : plantLoading ? (
    <Card className="items-center gap-3 py-12">
      <ActivityIndicator color={colors.leaf} />
      <Text className="font-body text-xs text-muted dark:text-muted-dark">
        Memuat detail tanaman...
      </Text>
    </Card>
  ) : (
    <Card className="items-center gap-2 py-12">
      <Icon3D name="plant" size={44} />
      <Text className="font-display text-base text-ink dark:text-ink-dark">Produk tidak ditemukan</Text>
    </Card>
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
        <Text className="flex-1 text-center font-display text-[21px] text-ink dark:text-ink-dark" numberOfLines={1}>
          Detail Tanaman
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Keranjang"
          onPress={() => router.push('/keranjang')}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="cart" size={22} />
        </Pressable>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName={
          isTablet ? 'mx-auto w-full max-w-5xl gap-4 p-6 pb-10' : 'gap-3 p-4 pb-8'
        }
      >
        {error ? (
          <View className="flex-row items-center gap-2 rounded border border-rust/40 bg-paper p-3">
            <Icon3D name="alert" size={20} />
            <Text className="flex-1 font-body text-xs text-rust">{error}</Text>
          </View>
        ) : null}

        {message ? (
          <View className="flex-row items-center gap-2 rounded border border-leaf/40 bg-paper p-3">
            <Icon3D name="check" size={20} />
            <Text className="flex-1 font-body text-xs text-leaf">{message}</Text>
          </View>
        ) : null}

        {plant ? (
          isTablet ? (
            <View className="flex-row items-start gap-5">
              <View style={{ width: isWideTablet ? 400 : 340 }}>{galleryCard}</View>
              <View className="flex-1">{infoCard}</View>
            </View>
          ) : (
            <>
              {galleryCard}
              {infoCard}
            </>
          )
        ) : (
          infoCard
        )}
      </ScrollView>

      {plant ? (
        <View className="border-t border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
          <View className="mx-auto w-full max-w-5xl flex-row items-center gap-2.5">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Chat Penjual"
              onPress={() => {
                if (!user?.id) {
                  router.push('/(auth)/login');
                  return;
                }
                if (isOwnPlant) {
                  router.push('/chat');
                  return;
                }
                void openOrCreateConversation({
                  buyerId: user.id,
                  buyerName: profile?.nama || user.email?.split('@')[0] || 'Pembeli',
                  sellerId: plant.penjual_id || 'plantlog-official',
                  sellerName: plant.nama_toko || 'Toko Penjual',
                  tanamanId: plant.id,
                  plantName: plant.nama_tanaman,
                })
                  .then((conv) => {
                    router.push({
                      pathname: '/chat/[id]',
                      params: {
                        id: conv.id,
                        title: conv.nama_lawan || plant.nama_toko || 'Chat Penjual',
                        plantName: plant.nama_tanaman,
                      },
                    } as never);
                  })
                  .catch((err) => {
                    setError(err instanceof Error ? err.message : 'Gagal membuka percakapan.');
                  });
              }}
              className="h-11 w-11 items-center justify-center rounded-xl border border-border bg-canvas dark:border-border-dark dark:bg-canvas-dark"
            >
              <Icon3D name="chat" size={22} />
            </Pressable>
            <View className="flex-1">
              <Button
                title={
                  isOwnPlant
                    ? 'Produk Anda'
                    : plant.stok_pot <= 0
                      ? 'Stok Habis'
                      : qtyInCart > 0
                        ? `Keranjang (${qtyInCart})`
                        : '+ Keranjang'
                }
                size="sm"
                variant="secondary"
                className="px-2.5"
                textClassName="text-[12px]"
                disabled={isOwnPlant || plant.stok_pot <= 0 || qtyInCart >= plant.stok_pot}
                onPress={() => {
                  const res = addToCart(plant, user?.id);
                  if (res.added) {
                    setMessage(`${plant.nama_tanaman} ditambahkan ke keranjang.`);
                  }
                }}
              />
            </View>
            <View className="flex-1">
              <Button
                title="Beli Sekarang"
                size="sm"
                className="px-2.5"
                textClassName="text-[12px]"
                disabled={isOwnPlant || plant.stok_pot <= 0}
                onPress={() => {
                  if (qtyInCart === 0) {
                    addToCart(plant, user?.id);
                  }
                  router.push('/checkout');
                }}
              />
            </View>
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}
