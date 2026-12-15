import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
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
import type { Difficulty, Plant } from '../types';
import { useAuth } from '../../auth';
import { rupiah } from '../../../shared/lib';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { useThemeColors } from '../../../shared/theme/colors';
import { Button, Icon3D } from '../../../shared/ui';
import { ProductThumb } from '../../pesanan/components/ProductThumb';
import { useCart } from '../../pesanan/services/cartStore';

const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim() ?? '';

const categories: { label: string; value: Difficulty | 'semua' }[] = [
  { label: 'Semua', value: 'semua' },
  { label: 'Mudah dirawat', value: 'mudah' },
  { label: 'Sedang', value: 'sedang' },
  { label: 'Sulit', value: 'sulit' },
];

function PlantCard({
  plant,
  qtyInCart,
  isOwnPlant,
  isFavorite,
  onToggleFavorite,
  onOpenDetail,
  onAddOrder,
}: {
  plant: Plant;
  qtyInCart: number;
  isOwnPlant: boolean;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onOpenDetail: (plant: Plant) => void;
  onAddOrder: (plant: Plant) => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const photoCount = getPlantPhotos(plant).length;

  return (
    <View className="overflow-hidden rounded border border-line bg-paper dark:border-line-dark dark:bg-paper-dark">
      <Pressable onPress={() => onOpenDetail(plant)}>
        <View
          className="relative w-full overflow-hidden bg-image-fallback dark:bg-image-fallback-dark"
          style={{ aspectRatio: 3 / 4 }}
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
          {photoCount > 1 ? (
            <View className="absolute bottom-2 right-2 rounded bg-ink/80 px-2 py-0.5">
              <Text className="font-mono text-xs text-paper">{photoCount} Foto</Text>
            </View>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isFavorite ? 'Hapus dari wishlist' : 'Tambah ke wishlist'}
            onPress={() => onToggleFavorite(plant.id)}
            className="absolute right-2 top-2 h-10 w-10 items-center justify-center rounded-full bg-paper/95 dark:bg-paper-dark/95"
          >
            <Icon3D name={isFavorite ? 'heart' : 'heartMuted'} size={20} />
          </Pressable>
        </View>
      </Pressable>
      <View className="gap-1.5 p-3">
        <Pressable onPress={() => onOpenDetail(plant)}>
          <Text className="min-h-10 font-display text-base leading-5 text-ink">
            {plant.nama_tanaman}
          </Text>
          <Text className="font-mono text-xs uppercase tracking-wider text-muted">
            {plant.nama_toko
              ? plant.nama_toko
              : plant.kode_spesimen
                ? `PL · ${plant.kode_spesimen}`
                : 'TANAMAN PILIHAN'}
          </Text>
        </Pressable>
        <View className="mt-1 flex-row items-center justify-between">
          <Text className="font-bold text-base text-rust dark:text-rust-dark">{rupiah(plant.harga)}</Text>
          <Text className="font-mono text-xs text-moss dark:text-moss-dark">
            {plant.stok_pot > 0 ? `STOK ${plant.stok_pot}` : 'HABIS'}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            isOwnPlant
              ? `${plant.nama_tanaman} milik toko Anda`
              : `Tambah ${plant.nama_tanaman} ke pesanan`
          }
          disabled={isOwnPlant || plant.stok_pot <= 0 || qtyInCart >= plant.stok_pot}
          onPress={() => onAddOrder(plant)}
          className={`mt-2 h-10 items-center justify-center rounded ${
            isOwnPlant ? 'bg-border dark:bg-border-dark' : qtyInCart > 0 ? 'bg-leaf' : 'bg-ink'
          } ${isOwnPlant || plant.stok_pot <= 0 || qtyInCart >= plant.stok_pot ? 'opacity-60' : 'active:opacity-85'}`}
        >
          <Text className={`font-medium text-sm ${isOwnPlant ? 'text-muted dark:text-muted-dark' : 'text-paper'}`}>
            {isOwnPlant
              ? 'Produk Toko Anda'
              : plant.stok_pot <= 0
                ? 'Stok Habis'
                : qtyInCart > 0
                  ? `+ Pesanan (${qtyInCart})`
                  : '+ Pesanan'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function App() {
  const router = useRouter();
  const { colors } = useThemeColors();
  const { isAuthenticated, hasStore, user, signOut } = useAuth();
  const { isTablet, isWideTablet } = useResponsive();
  const numColumns = isWideTablet ? 4 : isTablet ? 3 : 2;
  const {
    items: cartItems,
    totalCount,
    subtotal,
    addToCart,
    updateCartQty,
    clearCart,
  } = useCart();
  const localCatalog = useLocalCatalog();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Difficulty | 'semua'>('semua');
  const [showWishlist, setShowWishlist] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [remotePlants, setRemotePlants] = useState<Plant[] | null>(null);
  const [loading, setLoading] = useState(Boolean(apiUrl));
  const [error, setError] = useState('');

  useEffect(() => {
    if (!apiUrl) {
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => {
      setLoading(true);
      setError('');
      fetchCatalog(apiUrl, search, controller.signal)
        .then((items) => {
          if (items.length === 0 && !search.trim()) {
            setRemotePlants(null);
          } else {
            setRemotePlants(items);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setRemotePlants(null);
            setError('');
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
  }, [search]);

  const plants = remotePlants ?? localCatalog;

  const visiblePlants = useMemo(() => {
    const matching = plants.filter(
      (plant) =>
        (!showWishlist || favorites.includes(plant.id)) &&
        (selectedCategory === 'semua' ||
          plant.tingkat_kesulitan === selectedCategory),
    );
    if (search.trim()) {
      const needle = search.trim().toLocaleLowerCase('id-ID');
      return matching.filter((plant) =>
        plant.nama_tanaman.toLocaleLowerCase('id-ID').includes(needle),
      );
    }
    return matching;
  }, [favorites, plants, search, selectedCategory, showWishlist]);

  const toggleFavorite = (id: string) => {
    setFavorites((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  return (
    <SafeAreaView
      className="flex-1 bg-canvas dark:bg-canvas-dark"
      edges={['top', 'left', 'right']}
    >
      <View className={`w-full max-w-6xl self-center flex-row items-center justify-between pb-3 pt-2 ${isTablet ? 'px-6' : 'px-[18px]'}`}>
        <View>
          <Text className="font-display text-[30px] tracking-tight text-ink dark:text-ink-dark">PlantLog</Text>
          <Text className="font-mono text-xs tracking-wider text-muted dark:text-muted-dark">
            KATALOG TOKO · JL. CEMPAKA 14
          </Text>
        </View>
        <View className="flex-row items-center gap-2">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hasStore ? 'Tambah Produk' : 'Buka Toko'}
            className="h-10 flex-row items-center gap-1 rounded border border-ink bg-ink px-3.5"
            onPress={() => router.push(hasStore ? '/tanaman/tambah' : '/toko/buka')}
          >
            <Text className="font-medium text-sm text-paper">
              {hasStore ? '+ Produk' : 'Buka Toko'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Pesanan Toko"
            className="h-11 w-11 items-center justify-center"
            onPress={() => router.push('/pesanan')}
          >
            <Icon3D name="receipt" size={24} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Wishlist"
            className="h-10 w-10 items-center justify-center"
            onPress={() => setShowWishlist((prev) => !prev)}
          >
            <Icon3D name={showWishlist ? 'heart' : 'heartMuted'} size={24} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Notifikasi"
            className="h-10 w-10 items-center justify-center"
          >
            <Icon3D name="bell" size={24} />
          </Pressable>
          {isAuthenticated ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Keluar (${user?.email ?? 'akun'})`}
              onPress={() => void signOut()}
              className="h-10 flex-row items-center gap-1 rounded-full border border-border bg-paper px-3 active:opacity-75 dark:border-border-dark dark:bg-paper-dark"
            >
              <Ionicons name="log-out-outline" size={15} color={colors.rust} />
              <Text className="font-mono text-[9px] uppercase tracking-wider text-ink dark:text-ink-dark">
                Keluar
              </Text>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Masuk"
              onPress={() => router.push('/(auth)/login')}
              className="h-10 flex-row items-center gap-1 rounded-full bg-ink px-3 active:opacity-75 dark:bg-leaf-dark"
            >
              <Ionicons name="log-in-outline" size={15} color={colors.canvas} />
              <Text className="font-mono text-[9px] uppercase tracking-wider text-canvas dark:text-canvas-dark">
                Masuk
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      <View className={isTablet ? 'min-h-0 w-full max-w-7xl flex-1 flex-row self-center' : 'min-h-0 flex-1'}>
        <FlatList
          key={`catalog-${numColumns}`}
          className="min-h-0 flex-1"
          contentContainerStyle={{ paddingHorizontal: isTablet ? 17 : 13, paddingBottom: 18 }}
          data={visiblePlants}
        keyExtractor={(item) => item.id}
        numColumns={numColumns}
        ListHeaderComponent={
          <View className="pb-3">
            <View className="mb-3 h-12 flex-row items-center gap-2 rounded border border-border bg-paper px-3 dark:border-border-dark dark:bg-paper-dark">
              <Icon3D name="search" size={22} />
              <TextInput
                accessibilityLabel="Cari tanaman"
                className="flex-1 font-body text-[15px] text-ink dark:text-ink-dark"
                placeholder="Cari nama tanaman..."
                placeholderTextColor={colors.muted}
                value={search}
                onChangeText={setSearch}
                returnKeyType="search"
              />
              {search.length > 0 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Hapus pencarian"
                  onPress={() => setSearch('')}
                  className="h-10 w-10 items-center justify-center"
                >
                  <Icon3D name="close" size={20} />
                </Pressable>
              )}
            </View>
            <ScrollView
              className="mb-4"
              contentContainerStyle={{ gap: 8, paddingRight: 18 }}
              horizontal
              showsHorizontalScrollIndicator={false}
            >
              {categories.map((category) => {
                const active = selectedCategory === category.value;
                return (
                  <Pressable
                    key={category.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => setSelectedCategory(category.value)}
                    className={`min-h-11 justify-center rounded-full px-3 ${
                      active
                        ? 'bg-ink dark:bg-leaf-dark'
                        : 'border border-border bg-paper dark:border-border-dark dark:bg-paper-dark'
                    }`}
                  >
                    <Text
                      className={`font-mono text-xs ${
                        active
                          ? 'text-canvas dark:text-canvas-dark'
                          : 'text-moss dark:text-moss-dark'
                      }`}
                    >
                      {category.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <View className="mb-3 flex-row items-end justify-between gap-2">
              <View className="flex-1">
                <Text numberOfLines={1} className="font-display text-xl text-ink dark:text-ink-dark">
                  {showWishlist ? 'Wishlist' : 'Stok Tanaman Toko'}
                </Text>
                <Text numberOfLines={1} className="font-mono text-xs tracking-wider text-muted dark:text-muted-dark">
                  PILIH TANAMAN UNTUK CATAT PESANAN
                </Text>
              </View>
              <Text className="shrink-0 whitespace-nowrap font-mono text-xs text-moss dark:text-moss-dark">
                {visiblePlants.length.toString().padStart(2, '0')} SPESIMEN
              </Text>
            </View>
            {apiUrl ? (
              error ? (
                <View className="mb-3 rounded border border-rust/30 bg-paper px-3 py-2 dark:border-rust-dark/40 dark:bg-paper-dark">
                  <Text className="font-body text-sm text-rust dark:text-rust-dark">{error}</Text>
                </View>
              ) : null
            ) : (
              <View className="mb-3 flex-row items-center gap-2 rounded border border-border bg-paper px-3 py-2 dark:border-border-dark dark:bg-paper-dark">
                <View className="h-2 w-2 rounded-full bg-rust dark:bg-rust-dark" />
                <Text className="font-mono text-xs text-moss dark:text-moss-dark">
                  PRATINJAU · API BELUM TERHUBUNG
                </Text>
              </View>
            )}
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
                onAddOrder={(plant) => addToCart(plant, user?.id)}
              />
            </View>
          );
        }}
        ListEmptyComponent={
          loading ? (
            <View className="items-center py-12">
              <ActivityIndicator color={colors.leaf} />
              <Text className="mt-3 font-body text-[14px] text-moss dark:text-moss-dark">Memuat katalog...</Text>
            </View>
          ) : (
            <View className="items-center py-12">
              <Icon3D name="plant" size={48} />
              <Text className="mt-3 font-display text-[18px] text-ink dark:text-ink-dark">
                {showWishlist ? 'Wishlist masih kosong' : 'Belum ada tanaman'}
              </Text>
              <Text className="mt-1 text-center font-body text-[13px] text-muted dark:text-muted-dark">
                {showWishlist
                  ? 'Simpan tanaman favorit dengan ikon hati.'
                  : 'Coba kata kunci lain atau periksa koneksi katalog.'}
              </Text>
            </View>
          )
        }
        showsVerticalScrollIndicator={false}
      />

        {isTablet ? (
          <View
            style={{ width: isWideTablet ? 360 : 300 }}
            className="min-h-0 border-l border-line bg-paper dark:border-line-dark dark:bg-paper-dark"
          >
            <View className="flex-row items-center justify-between border-b border-line px-4 py-3.5 dark:border-line-dark">
              <View>
                <Text className="font-display text-lg text-ink dark:text-ink-dark">Ringkasan Pesanan</Text>
                <Text className="font-mono text-xs text-muted dark:text-muted-dark">
                  {totalCount} TANAMAN DIPILIH
                </Text>
              </View>
              {cartItems.length > 0 ? (
                <Pressable onPress={clearCart} className="rounded bg-canvas px-3 py-1.5 dark:bg-canvas-dark">
                  <Text className="font-mono text-xs text-rust">Kosongkan</Text>
                </Pressable>
              ) : null}
            </View>

            <ScrollView
              className="min-h-0 flex-1"
              contentContainerClassName="gap-3 p-4"
              showsVerticalScrollIndicator={false}
            >
              {cartItems.length === 0 ? (
                <View className="items-center gap-2 py-12">
                  <Icon3D name="receipt" size={42} />
                  <Text className="font-display text-base text-ink dark:text-ink-dark">Belum ada item</Text>
                  <Text className="text-center font-body text-sm text-muted dark:text-muted-dark">
                    Tap "+ Pesanan" pada katalog di sebelah kiri untuk menambahkan satu atau lebih tanaman.
                  </Text>
                </View>
              ) : (
                cartItems.map((c) => (
                  <View
                    key={c.tanaman_id}
                    className="flex-row items-center gap-3 rounded border border-line bg-canvas p-3 dark:border-line-dark dark:bg-canvas-dark"
                  >
                    <ProductThumb
                      fotoTanaman={c.foto_tanaman}
                      tanamanId={c.tanaman_id}
                      namaTanaman={c.nama_tanaman}
                      width={44}
                    />
                    <View className="flex-1 gap-0.5">
                      <Text className="font-medium text-sm text-ink dark:text-ink-dark" numberOfLines={2}>
                        {c.nama_tanaman}
                      </Text>
                      <Text className="font-mono text-sm text-rust">
                        {rupiah(c.harga * c.jumlah)}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-1.5">
                      <Pressable
                        onPress={() => updateCartQty(c.tanaman_id, -1)}
                        className="h-9 w-9 items-center justify-center rounded border border-border bg-paper dark:border-border-dark dark:bg-paper-dark"
                      >
                        <Text className="font-bold text-base text-ink dark:text-ink-dark">-</Text>
                      </Pressable>
                      <Text className="w-6 text-center font-mono text-sm text-ink dark:text-ink-dark">
                        {c.jumlah}
                      </Text>
                      <Pressable
                        onPress={() => updateCartQty(c.tanaman_id, 1)}
                        className="h-9 w-9 items-center justify-center rounded border border-border bg-paper dark:border-border-dark dark:bg-paper-dark"
                      >
                        <Text className="font-bold text-base text-ink dark:text-ink-dark">+</Text>
                      </Pressable>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>

            <View className="gap-3 border-t border-line bg-paper p-4 dark:border-line-dark dark:bg-paper-dark">
              <View className="flex-row items-center justify-between">
                <Text className="font-body text-sm text-muted dark:text-muted-dark">Subtotal</Text>
                <Text className="font-bold text-xl text-rust">{rupiah(subtotal)}</Text>
              </View>
              <Button
                title="Lanjut Catat Pesanan"
                icon="arrowRight"
                disabled={cartItems.length === 0}
                onPress={() => router.push('/checkout')}
              />
            </View>
          </View>
        ) : null}
      </View>

      {!isTablet && totalCount > 0 ? (
        <View className="flex-row items-center justify-between border-t border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
          <View>
            <Text className="font-mono text-xs text-muted dark:text-muted-dark">{totalCount} TANAMAN DIPILIH</Text>
            <Text className="font-bold text-lg text-rust">{rupiah(subtotal)}</Text>
          </View>
          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={clearCart}
              className="rounded border border-border bg-canvas px-3 py-2.5 dark:border-border-dark dark:bg-canvas-dark"
            >
              <Text className="font-mono text-xs text-rust">Reset</Text>
            </Pressable>
            <View className="w-40">
              <Button
                title="Catat Pesanan"
                icon="arrowRight"
                onPress={() => router.push('/checkout')}
              />
            </View>
          </View>
        </View>
      ) : null}

      <View className="border-t border-border bg-paper px-2 pb-2 pt-2 dark:border-border-dark dark:bg-paper-dark">
        <View className="w-full max-w-xl flex-row justify-around self-center">
        {[
          { label: 'Katalog', icon: 'plant' as const, active: !showWishlist },
          { label: 'Pesanan', icon: 'receipt' as const, active: false },
          { label: 'Jurnal', icon: 'book' as const, active: false },
          { label: 'Toko', icon: 'store' as const, active: false },
          { label: 'Profil', icon: 'person' as const, active: false },
        ].map((item) => (
          <Pressable
            key={item.label}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: item.active }}
            className="min-w-[60px] items-center justify-center gap-1 px-2 py-1"
            onPress={() => {
              if (item.label === 'Katalog') {
                setShowWishlist(false);
              } else if (item.label === 'Pesanan') {
                router.push('/pesanan');
              } else if (item.label === 'Jurnal') {
                router.push('/jurnal');
              } else if (item.label === 'Toko') {
                router.push(hasStore ? '/toko' : '/toko/buka');
              } else if (item.label === 'Profil') {
                router.push('/profile');
              }
            }}
          >
            <Icon3D name={item.icon} size={26} />
            <Text
              className={`font-mono text-xs ${
                item.active ? 'text-ink dark:text-ink-dark' : 'text-muted dark:text-muted-dark'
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
