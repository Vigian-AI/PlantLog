import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { previewPlants } from '../data/previewPlants';
import { fetchCatalog, getPlantPhotos, useLocalCatalog } from '../services/catalog';
import { loadWishlist, toggleWishlistItem } from '../services/wishlistService';
import type { Difficulty, Plant } from '../types';
import { useAuth } from '../../auth';
import { searchStores } from '../../toko/services/storeService';
import type { StoreProfile } from '../../toko/types';
import { rupiah } from '../../../shared/lib';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { useThemeColors } from '../../../shared/theme/colors';
import { Icon3D, type Icon3DName } from '../../../shared/ui';
import { useCart } from '../../pesanan/services/cartStore';

const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim() ?? '';

const categoryTiles: {
  label: string;
  value: Difficulty | 'semua' | 'wishlist';
  icon: Icon3DName;
}[] = [
  { label: 'Semua', value: 'semua', icon: 'grid' },
  { label: 'Mudah', value: 'mudah', icon: 'plant' },
  { label: 'Sedang', value: 'sedang', icon: 'star' },
  { label: 'Sulit', value: 'sulit', icon: 'flash' },
  { label: 'Wishlist', value: 'wishlist', icon: 'heart' },
];

function PlantCard({
  plant,
  qtyInCart,
  isOwnPlant,
  isFavorite,
  onToggleFavorite,
  onOpenDetail,
  onOpenStore,
  onAddOrder,
}: {
  plant: Plant;
  qtyInCart: number;
  isOwnPlant: boolean;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onOpenDetail: (plant: Plant) => void;
  onOpenStore: (plant: Plant) => void;
  onAddOrder: (plant: Plant) => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const photoCount = getPlantPhotos(plant).length;

  return (
    <View className="overflow-hidden rounded-2xl border border-line bg-paper dark:border-line-dark dark:bg-paper-dark">
      <Pressable onPress={() => onOpenDetail(plant)}>
        <View
          className="relative w-full overflow-hidden bg-image-fallback dark:bg-image-fallback-dark"
          style={{ aspectRatio: 4 / 3 }}
        >
          {plant.foto_tanaman && !imageFailed ? (
            <Image
              source={{ uri: plant.foto_tanaman }}
              className="h-full w-full"
              resizeMode="cover"
              onError={() => setImageFailed(true)}
              accessibilityLabel={`Foto ${plant.nama_tanaman}`}
            />
          ) : (
            <View className="h-full items-center justify-center">
              <Icon3D name="plant" size={48} />
            </View>
          )}
          <View className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-0.5 ${plant.unggulan ? 'bg-ink' : 'bg-rust'}`}>
            <Text className="font-mono text-[10px] uppercase text-paper">
              {plant.unggulan
                ? 'Pilihan'
                : plant.stok_pot > 0
                  ? `Stok ${plant.stok_pot}`
                  : 'Habis'}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isFavorite ? 'Hapus dari wishlist' : 'Tambah ke wishlist'}
            onPress={() => onToggleFavorite(plant.id)}
            className="absolute right-2.5 top-2.5 h-9 w-9 items-center justify-center rounded-full bg-paper/95 dark:bg-paper-dark/95"
          >
            <Icon3D name={isFavorite ? 'heart' : 'heartMuted'} size={18} />
          </Pressable>
          {photoCount > 1 ? (
            <View className="absolute bottom-2 right-2 rounded-full bg-ink/80 px-2 py-0.5">
              <Text className="font-mono text-[10px] text-paper">{photoCount} Foto</Text>
            </View>
          ) : null}
        </View>
      </Pressable>

      <View className="gap-1.5 p-3">
        <Pressable onPress={() => onOpenDetail(plant)}>
          <Text numberOfLines={2} className="min-h-10 font-display text-[15px] leading-5 text-ink dark:text-ink-dark">
            {plant.nama_tanaman}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => onOpenStore(plant)}
          className="flex-row items-center gap-1 active:opacity-75"
        >
          <Icon3D name="store" size={13} />
          <Text numberOfLines={1} className="min-w-0 flex-1 font-mono text-[10px] uppercase tracking-wider text-leaf dark:text-leaf-dark">
            {plant.nama_toko || 'PlantLog Nursery'}
          </Text>
        </Pressable>

        <View className="mt-1 flex-row items-center justify-between gap-1.5">
          <Text numberOfLines={1} className="min-w-0 flex-1 font-bold text-sm text-rust dark:text-rust-dark">
            {rupiah(plant.harga)}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              isOwnPlant
                ? `${plant.nama_tanaman} milik toko Anda`
                : `Tambah ${plant.nama_tanaman} ke keranjang`
            }
            disabled={isOwnPlant || plant.stok_pot <= 0 || qtyInCart >= plant.stok_pot}
            onPress={() => onAddOrder(plant)}
            className={`h-8 shrink-0 items-center justify-center rounded-xl px-3 ${
              isOwnPlant
                ? 'bg-border dark:bg-border-dark'
                : qtyInCart > 0
                  ? 'bg-leaf'
                  : 'bg-ink'
            } ${isOwnPlant || plant.stok_pot <= 0 || qtyInCart >= plant.stok_pot ? 'opacity-65' : 'active:opacity-85'}`}
          >
            <Text className={`font-bold text-sm ${isOwnPlant ? 'text-muted dark:text-muted-dark' : 'text-paper'}`}>
              {isOwnPlant
                ? 'Milikmu'
                : plant.stok_pot <= 0
                  ? 'Habis'
                  : qtyInCart > 0
                    ? `+ (${qtyInCart})`
                    : '+'}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export default function App() {
  const router = useRouter();
  const { colors } = useThemeColors();
  const {
    isAuthenticated,
    hasStore,
    appMode,
    isAppModeReady,
    setAppMode,
    profile,
    user,
  } = useAuth();
  const { isTablet, isWideTablet } = useResponsive();
  const numColumns = isWideTablet ? 4 : isTablet ? 3 : 2;
  const { items: cartItems, totalCount, addToCart } = useCart();
  const localCatalog = useLocalCatalog();

  const [search, setSearch] = useState('');
  const [selectedTab, setSelectedTab] = useState<Difficulty | 'semua' | 'wishlist'>('semua');
  const [sortBy, setSortBy] = useState<'unggulan' | 'terbaru' | 'harga_asc' | 'harga_desc'>('unggulan');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [remotePlants, setRemotePlants] = useState<Plant[] | null>(null);
  const [matchedStores, setMatchedStores] = useState<StoreProfile[]>([]);
  const [loading, setLoading] = useState(Boolean(apiUrl));
  const [error, setError] = useState('');
  const [isOfflinePreview, setIsOfflinePreview] = useState(!apiUrl);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let active = true;
    void loadWishlist(user?.id ?? 'guest').then((ids) => {
      if (active) setFavorites(ids);
    });
    return () => {
      active = false;
    };
  }, [user?.id]);

  // Mode Toko ala DANA Bisnis: saat buka app / login kembali dengan mode 'toko', langsung arahkan ke /toko
  useEffect(() => {
    if (isAppModeReady && isAuthenticated && hasStore && appMode === 'toko') {
      router.replace('/toko');
    }
  }, [appMode, hasStore, isAppModeReady, isAuthenticated, router]);

  useEffect(() => {
    if (!apiUrl) {
      return;
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      setLoading(true);
      setError('');
      Promise.all([
        fetchCatalog(apiUrl, search, controller.signal),
        search.trim() ? searchStores(search).catch(() => []) : Promise.resolve([]),
      ])
        .then(([items, stores]) => {
          setRemotePlants(items.length === 0 && !search.trim() ? null : items);
          setMatchedStores(stores);
          setIsOfflinePreview(false);
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setRemotePlants(null);
            setMatchedStores([]);
            setIsOfflinePreview(true);
            setError(
              'Gagal terhubung ke server katalog. Menampilkan katalog lokal/preview untuk sementara.',
            );
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setLoading(false);
          }
        });
    }, 400);

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [retryTick, search]);

  const plants = remotePlants ?? (localCatalog.length > 0 ? localCatalog : previewPlants);

  const visiblePlants = useMemo(() => {
    const matching = plants.filter((plant) => {
      if (inStockOnly && plant.stok_pot <= 0) {
        return false;
      }
      if (selectedTab === 'wishlist') {
        return favorites.includes(plant.id);
      }
      return selectedTab === 'semua' || plant.tingkat_kesulitan === selectedTab;
    });
    const filtered = search.trim()
      ? matching.filter((plant) => {
          const needle = search.trim().toLocaleLowerCase('id-ID');
          return (
            plant.nama_tanaman.toLocaleLowerCase('id-ID').includes(needle) ||
            (plant.nama_toko ?? '').toLocaleLowerCase('id-ID').includes(needle)
          );
        })
      : matching;
    return [...filtered].sort((a, b) => {
      if (sortBy === 'harga_asc') return a.harga - b.harga;
      if (sortBy === 'harga_desc') return b.harga - a.harga;
      if (sortBy === 'terbaru') return b.id.localeCompare(a.id);
      const featDiff = (b.unggulan ? 1 : 0) - (a.unggulan ? 1 : 0);
      if (featDiff !== 0) return featDiff;
      return (a.urutan_unggulan ?? 999) - (b.urutan_unggulan ?? 999);
    });
  }, [favorites, inStockOnly, plants, search, selectedTab, sortBy]);

  const storeSearchResults = useMemo(() => {
    if (!search.trim()) return [];
    if (matchedStores.length > 0) return matchedStores;
    const needle = search.trim().toLocaleLowerCase('id-ID');
    const seen = new Set<string>();
    const localStores: { pemilik_id: string; nama_toko: string }[] = [];
    for (const p of plants) {
      if (p.nama_toko && p.nama_toko.toLocaleLowerCase('id-ID').includes(needle)) {
        const ownerId = p.penjual_id || 'plantlog-official';
        if (!seen.has(ownerId)) {
          seen.add(ownerId);
          localStores.push({ pemilik_id: ownerId, nama_toko: p.nama_toko });
        }
      }
    }
    return localStores;
  }, [matchedStores, plants, search]);

  const toggleFavorite = (id: string) => {
    const currentlyLiked = favorites.includes(id);
    setFavorites((current) =>
      currentlyLiked ? current.filter((item) => item !== id) : [...current, id],
    );
    void toggleWishlistItem(id, currentlyLiked, user?.id ?? 'guest').then(setFavorites);
  };

  const displayName =
    profile?.nama ?? user?.email?.split('@')[0] ?? 'Kolektor PlantLog';

  const handleOpenMyStore = async () => {
    if (hasStore) {
      await setAppMode('toko');
      router.push('/toko');
    } else {
      router.push('/toko/buka');
    }
  };

  return (
    <SafeAreaView
      className="flex-1 bg-canvas dark:bg-canvas-dark"
      edges={['top', 'left', 'right']}
    >
      {/* Header Marketplace (Referensi Screen 1) */}
      <View
        className={`mx-auto w-full max-w-6xl flex-row items-center justify-between pb-3 pt-2 ${
          isTablet ? 'px-6' : 'px-4'
        }`}
      >
        <View className="flex-1 pr-3">
          <Text className="font-mono text-[11px] uppercase tracking-wider text-muted dark:text-muted-dark">
            Selamat datang,
          </Text>
          <Text numberOfLines={1} className="font-display text-2xl tracking-tight text-ink dark:text-ink-dark">
            {displayName}
          </Text>
        </View>
        <View className="flex-row items-center gap-2">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Notifikasi"
            onPress={() => router.push('/notifikasi')}
            className="h-11 w-11 items-center justify-center rounded-full border border-line bg-paper dark:border-line-dark dark:bg-paper-dark"
          >
            <Icon3D name="bell" size={22} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Keranjang Belanja"
            onPress={() => router.push('/keranjang')}
            className="relative h-11 w-11 items-center justify-center rounded-full border border-line bg-paper dark:border-line-dark dark:bg-paper-dark"
          >
            <Icon3D name="cart" size={22} />
            {totalCount > 0 ? (
              <View className="absolute -right-1 -top-1 h-5 min-w-5 items-center justify-center rounded-full bg-rust px-1">
                <Text className="font-mono text-[10px] text-paper">{totalCount}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>
      </View>

      <FlatList
        key={`catalog-${numColumns}`}
        className="mx-auto min-h-0 w-full max-w-6xl flex-1"
        contentContainerStyle={{
          paddingHorizontal: isTablet ? 20 : 12,
          paddingBottom: 24,
        }}
        data={visiblePlants}
        keyExtractor={(item) => item.id}
        numColumns={numColumns}
        ListHeaderComponent={
          <View className="px-1 pb-3">
            {/* Search Pill */}
            <View className="mb-4 h-12 flex-row items-center gap-2.5 rounded-full border border-border bg-paper px-4 dark:border-border-dark dark:bg-paper-dark">
              <Icon3D name="search" size={20} />
              <TextInput
                accessibilityLabel="Cari tanaman atau toko"
                className="flex-1 font-body text-sm text-ink dark:text-ink-dark"
                placeholder="Cari tanaman atau nama toko..."
                placeholderTextColor={colors.muted}
                value={search}
                onChangeText={setSearch}
                returnKeyType="search"
              />
              {search.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Hapus pencarian"
                  onPress={() => setSearch('')}
                  className="h-9 w-9 items-center justify-center"
                >
                  <Icon3D name="close" size={18} />
                </Pressable>
              ) : null}
            </View>

            {/* Horizontal Promo & Mode Toko Banners (2-column full-width on tablet) */}
            {isTablet ? (
              <View className="mb-4 flex-row gap-4">
                <View className="relative flex-1 overflow-hidden rounded-3xl bg-ink p-5 dark:bg-paper-dark">
                  <View pointerEvents="none" className="absolute -right-6 -top-6 h-28 w-28 rounded-full bg-leaf/30" />
                  <Text className="font-display text-xl text-paper">
                    Koleksi Spesimen Pilihan
                  </Text>
                  <Text className="mt-1 font-body text-sm text-paper/80">
                    Belanja lintas toko tanaman hias rumahan dalam satu keranjang.
                  </Text>
                  <View className="mt-3 flex-row items-center gap-2">
                    <Pressable
                      onPress={() => setSelectedTab('semua')}
                      className="rounded-full bg-paper px-4 py-2"
                    >
                      <Text className="font-bold text-xs text-ink">Jelajahi Sekarang</Text>
                    </Pressable>
                  </View>
                </View>

                <View className="relative flex-1 overflow-hidden rounded-3xl bg-leaf p-5">
                  <View pointerEvents="none" className="absolute -bottom-6 -right-6 h-28 w-28 rounded-full bg-paper/15" />
                  <Text className="font-display text-xl text-paper">
                    {hasStore ? 'Kelola Toko Anda' : 'Punya Kebun Tanaman?'}
                  </Text>
                  <Text className="mt-1 font-body text-sm text-paper/85">
                    {hasStore
                      ? 'Masuk ke Mode Toko untuk kelola produk & pesanan masuk.'
                      : 'Aktifkan toko gratis tanpa kehilangan akun personal.'}
                  </Text>
                  <View className="mt-3 flex-row items-center gap-2">
                    <Pressable
                      onPress={() => void handleOpenMyStore()}
                      className="rounded-full bg-ink px-4 py-2"
                    >
                      <Text className="font-bold text-xs text-paper">
                        {hasStore ? 'Masuk Mode Toko' : 'Buka Toko Gratis'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="mb-4"
                contentContainerStyle={{ gap: 12 }}
              >
                <View className="relative w-72 overflow-hidden rounded-3xl bg-ink p-4 dark:bg-paper-dark">
                  <View pointerEvents="none" className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-leaf/30" />
                  <Text className="font-display text-lg text-paper">
                    Koleksi Spesimen Pilihan
                  </Text>
                  <Text className="mt-1 font-body text-xs text-paper/75">
                    Belanja lintas toko tanaman hias dalam satu keranjang.
                  </Text>
                  <View className="mt-3 flex-row items-center gap-2">
                    <Pressable
                      onPress={() => setSelectedTab('semua')}
                      className="rounded-full bg-paper px-3.5 py-1.5"
                    >
                      <Text className="font-bold text-xs text-ink">Jelajahi</Text>
                    </Pressable>
                  </View>
                </View>

                <View className="relative w-72 overflow-hidden rounded-3xl bg-leaf p-4">
                  <View pointerEvents="none" className="absolute -bottom-6 -right-6 h-24 w-24 rounded-full bg-paper/15" />
                  <Text className="font-display text-lg text-paper">
                    {hasStore ? 'Kelola Toko Anda' : 'Punya Kebun Tanaman?'}
                  </Text>
                  <Text className="mt-1 font-body text-xs text-paper/85">
                    {hasStore
                      ? 'Masuk ke Mode Toko untuk kelola produk & pesanan.'
                      : 'Aktifkan toko gratis tanpa kehilangan akun personal.'}
                  </Text>
                  <View className="mt-3 flex-row items-center gap-2">
                    <Pressable
                      onPress={() => void handleOpenMyStore()}
                      className="rounded-full bg-ink px-3.5 py-1.5"
                    >
                      <Text className="font-bold text-xs text-paper">
                        {hasStore ? 'Mode Toko' : 'Buka Toko'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </ScrollView>
            )}

            {/* Strip Kategori Ikon */}
            {isTablet ? (
              <View className="mb-4 flex-row items-center gap-2.5 rounded-2xl border border-line bg-paper p-2.5 dark:border-line-dark dark:bg-paper-dark">
                {categoryTiles.map((cat) => {
                  const active = selectedTab === cat.value;
                  return (
                    <Pressable
                      key={cat.value}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => setSelectedTab(cat.value)}
                      className={`flex-1 flex-row items-center justify-center gap-2 rounded-xl py-2.5 ${
                        active
                          ? 'bg-ink dark:bg-leaf-dark'
                          : 'bg-canvas/70 dark:bg-canvas-dark'
                      }`}
                    >
                      <Icon3D name={cat.icon} size={20} />
                      <Text
                        numberOfLines={1}
                        className={`font-mono text-xs ${
                          active
                            ? 'font-bold text-paper'
                            : 'text-moss dark:text-moss-dark'
                        }`}
                      >
                        {cat.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <View className="mb-4 flex-row justify-between gap-2">
                {categoryTiles.map((cat) => {
                  const active = selectedTab === cat.value;
                  return (
                    <Pressable
                      key={cat.value}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => setSelectedTab(cat.value)}
                      className="flex-1 items-center gap-1.5"
                    >
                      <View
                        className={`h-12 w-12 items-center justify-center rounded-2xl border ${
                          active
                            ? 'border-ink bg-ink dark:border-leaf-dark dark:bg-leaf-dark'
                            : 'border-line bg-paper dark:border-line-dark dark:bg-paper-dark'
                        }`}
                      >
                        <Icon3D name={cat.icon} size={22} />
                      </View>
                      <Text
                        numberOfLines={1}
                        className={`font-mono text-[10px] ${
                          active
                            ? 'font-bold text-ink dark:text-ink-dark'
                            : 'text-moss dark:text-moss-dark'
                        }`}
                      >
                        {cat.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingBottom: 12 }}
            >
              <Pressable
                onPress={() => setInStockOnly((v) => !v)}
                className={`rounded-full border px-3 py-1.5 ${
                  inStockOnly
                    ? 'border-ink bg-ink dark:border-leaf-dark dark:bg-leaf-dark'
                    : 'border-border bg-paper dark:border-border-dark dark:bg-paper-dark'
                }`}
              >
                <Text
                  className={`font-mono text-[11px] ${
                    inStockOnly
                      ? 'text-paper dark:text-canvas-dark'
                      : 'text-ink dark:text-ink-dark'
                  }`}
                >
                  Stok Tersedia
                </Text>
              </Pressable>
              {(
                [
                  { key: 'unggulan', label: 'Unggulan' },
                  { key: 'terbaru', label: 'Terbaru' },
                  { key: 'harga_asc', label: 'Termurah' },
                  { key: 'harga_desc', label: 'Termahal' },
                ] as const
              ).map((opt) => {
                const active = sortBy === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setSortBy(opt.key)}
                    className={`rounded-full border px-3 py-1.5 ${
                      active
                        ? 'border-ink bg-ink dark:border-leaf-dark dark:bg-leaf-dark'
                        : 'border-border bg-paper dark:border-border-dark dark:bg-paper-dark'
                    }`}
                  >
                    <Text
                      className={`font-mono text-[11px] ${
                        active
                          ? 'text-paper dark:text-canvas-dark'
                          : 'text-ink dark:text-ink-dark'
                      }`}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {storeSearchResults.length > 0 ? (
              <View className="mb-4 gap-2">
                <Text className="font-mono text-[10px] uppercase tracking-wider text-muted dark:text-muted-dark">
                  TOKO DITEMUKAN ({storeSearchResults.length})
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                  {storeSearchResults.map((st, idx) => (
                    <Pressable
                      key={st.pemilik_id || `store-${idx}`}
                      onPress={() =>
                        router.push({
                          pathname: '/toko/etalase/[pemilikId]',
                          params: { pemilikId: st.pemilik_id || 'plantlog-official' },
                        })
                      }
                      className="flex-row items-center gap-2 rounded-2xl border border-line bg-paper px-3.5 py-2.5 active:opacity-80 dark:border-line-dark dark:bg-paper-dark"
                    >
                      <Icon3D name="store" size={20} />
                      <View>
                        <Text className="font-bold text-xs text-ink dark:text-ink-dark">
                          {st.nama_toko}
                        </Text>
                        <Text className="font-mono text-[10px] text-leaf dark:text-leaf-dark">
                          Kunjungi Toko →
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            ) : null}

            {/* Section Header */}
            <View className="mb-2 flex-row items-end justify-between">
              <View>
                <Text className="font-display text-xl text-ink dark:text-ink-dark">
                  {selectedTab === 'wishlist' ? 'Wishlist Saya' : 'Tanaman Pilihan'}
                </Text>
                <Text className="font-mono text-[10px] uppercase tracking-wider text-muted dark:text-muted-dark">
                  MARKETPLACE MULTI-TOKO
                </Text>
              </View>
              <Text className="font-mono text-xs text-moss dark:text-moss-dark">
                {visiblePlants.length.toString().padStart(2, '0')} SPESIMEN
              </Text>
            </View>

            {error || isOfflinePreview ? (
              <View className="mb-2 flex-row items-center justify-between gap-2 rounded-xl border border-rust/30 bg-paper px-3 py-2 dark:border-rust-dark/40 dark:bg-paper-dark">
                <View className="flex-1 flex-row items-center gap-2">
                  <Icon3D name="alert" size={18} />
                  <Text className="flex-1 font-body text-xs text-rust dark:text-rust-dark">
                    {error || 'Mode offline/preview: menampilkan katalog tanaman lokal.'}
                  </Text>
                </View>
                {apiUrl ? (
                  <Pressable
                    onPress={() => setRetryTick((t) => t + 1)}
                    className="rounded-lg border border-rust/40 px-2.5 py-1"
                  >
                    <Text className="font-mono text-[10px] text-rust dark:text-rust-dark">
                      Muat Ulang
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item }) => {
          const qtyInCart =
            cartItems.find((c) => c.tanaman_id === item.id)?.jumlah ?? 0;
          return (
            <View style={{ width: `${100 / numColumns}%`, padding: isTablet ? 7 : 5 }}>
              <PlantCard
                plant={item}
                qtyInCart={qtyInCart}
                isOwnPlant={Boolean(user?.id && item.penjual_id && item.penjual_id === user.id)}
                isFavorite={favorites.includes(item.id)}
                onToggleFavorite={toggleFavorite}
                onOpenDetail={(plant) =>
                  router.push({
                    pathname: '/tanaman/[id]',
                    params: { id: plant.id },
                  })
                }
                onOpenStore={(plant) =>
                  router.push({
                    pathname: '/toko/etalase/[pemilikId]',
                    params: { pemilikId: plant.penjual_id || 'plantlog-official' },
                  })
                }
                onAddOrder={(plant) => addToCart(plant, user?.id)}
              />
            </View>
          );
        }}
        ListEmptyComponent={
          loading ? (
            <View className="items-center py-12">
              <ActivityIndicator color={colors.leaf} />
              <Text className="mt-3 font-body text-sm text-moss dark:text-moss-dark">
                Memuat katalog...
              </Text>
            </View>
          ) : (
            <View className="items-center py-12">
              <Icon3D name="plant" size={48} />
              <Text className="mt-3 font-display text-lg text-ink dark:text-ink-dark">
                {selectedTab === 'wishlist' ? 'Wishlist masih kosong' : 'Belum ada tanaman'}
              </Text>
              <Text className="mt-1 text-center font-body text-xs text-muted dark:text-muted-dark">
                {selectedTab === 'wishlist'
                  ? 'Tap ikon hati pada tanaman untuk menyimpannya di wishlist.'
                  : 'Coba kata kunci lain atau pilih kategori lainnya.'}
              </Text>
            </View>
          )
        }
        showsVerticalScrollIndicator={false}
      />

      {/* Bottom Navigation Bar (5 Item) */}
      <View className="border-t border-border bg-paper px-2 pb-2 pt-2 dark:border-border-dark dark:bg-paper-dark">
        <View className="mx-auto w-full max-w-xl flex-row justify-around">
          {[
            { label: 'Katalog', icon: 'plant' as const, active: true },
            { label: 'Pesanan', icon: 'receipt' as const, active: false },
            { label: 'Toko', icon: 'store' as const, active: false },
            { label: 'Notifikasi', icon: 'bell' as const, active: false },
            { label: 'Profil', icon: 'person' as const, active: false },
          ].map((item) => (
            <Pressable
              key={item.label}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              accessibilityState={{ selected: item.active }}
              className="min-w-[58px] items-center justify-center gap-1 px-2 py-1"
              onPress={() => {
                if (item.label === 'Pesanan') {
                  router.push('/pesanan');
                } else if (item.label === 'Toko') {
                  void handleOpenMyStore();
                } else if (item.label === 'Notifikasi') {
                  router.push('/notifikasi');
                } else if (item.label === 'Profil') {
                  router.push('/profile');
                }
              }}
            >
              <Icon3D name={item.icon} size={24} />
              <Text
                className={`font-mono text-[10px] ${
                  item.active
                    ? 'font-bold text-ink dark:text-ink-dark'
                    : 'text-muted dark:text-muted-dark'
                }`}
              >
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </SafeAreaView>
  );
}
