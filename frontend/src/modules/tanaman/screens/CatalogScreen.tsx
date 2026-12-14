import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { useFonts } from 'expo-font';
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { IBMPlexMono_400Regular } from '@expo-google-fonts/ibm-plex-mono/400Regular';
import { Karla_400Regular } from '@expo-google-fonts/karla/400Regular';
import { Karla_600SemiBold } from '@expo-google-fonts/karla/600SemiBold';
import { Karla_700Bold } from '@expo-google-fonts/karla/700Bold';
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
import { Button, Icon3D } from '../../../shared/ui';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { colors } from '../../../shared/theme/colors';
import { ProductThumb } from '../../pesanan/components/ProductThumb';
import { useCart } from '../../pesanan/services/cartStore';

const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim() ?? '';

const categories: { label: string; value: Difficulty | 'semua' }[] = [
  { label: 'Semua', value: 'semua' },
  { label: 'Mudah dirawat', value: 'mudah' },
  { label: 'Sedang', value: 'sedang' },
  { label: 'Sulit', value: 'sulit' },
];

function rupiah(value: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  })
    .format(value)
    .replace(/\s/g, '');
}

function PlantCard({
  plant,
  qtyInCart,
  onOpenDetail,
  onAddOrder,
}: {
  plant: Plant;
  qtyInCart: number;
  onOpenDetail: (plant: Plant) => void;
  onAddOrder: (plant: Plant) => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const photoCount = getPlantPhotos(plant).length;

  return (
    <View className="overflow-hidden rounded border border-line bg-paper">
      <Pressable onPress={() => onOpenDetail(plant)}>
        <View
          className="relative w-full overflow-hidden bg-image-fallback"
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
            <View className="absolute bottom-2 right-2 rounded bg-ink/80 px-1.5 py-0.5">
              <Text className="font-mono text-[9px] text-paper">{photoCount} Foto</Text>
            </View>
          ) : null}
        </View>
      </Pressable>
      <View className="gap-1 p-3">
        <Pressable onPress={() => onOpenDetail(plant)}>
          <Text className="min-h-8 font-display text-[15px] leading-[17px] text-ink">
            {plant.nama_tanaman}
          </Text>
          <Text className="font-mono text-[9px] uppercase tracking-wider text-muted">
            {plant.kode_spesimen
              ? `PL · ${plant.kode_spesimen}`
              : 'TANAMAN PILIHAN'}
          </Text>
        </Pressable>
        <View className="mt-1 flex-row items-center justify-between">
          <Text className="font-bold text-[14px] text-rust">{rupiah(plant.harga)}</Text>
          <Text className="font-mono text-[9px] text-moss">
            {plant.stok_pot > 0 ? `STOK ${plant.stok_pot}` : 'HABIS'}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Tambah ${plant.nama_tanaman} ke pesanan`}
          disabled={plant.stok_pot <= 0 || qtyInCart >= plant.stok_pot}
          onPress={() => onAddOrder(plant)}
          className={`mt-2 h-8 items-center justify-center rounded ${
            qtyInCart > 0 ? 'bg-leaf' : 'bg-ink'
          } ${plant.stok_pot <= 0 || qtyInCart >= plant.stok_pot ? 'opacity-40' : 'active:opacity-85'}`}
        >
          <Text className="font-medium text-xs text-paper">
            {plant.stok_pot <= 0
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
  const [fontsLoaded] = useFonts({
    Fraunces_600SemiBold,
    IBMPlexMono_400Regular,
    Karla_400Regular,
    Karla_600SemiBold,
    Karla_700Bold,
  });
  const localCatalog = useLocalCatalog();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Difficulty | 'semua'>('semua');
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
        .then(setRemotePlants)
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
        selectedCategory === 'semua' ||
        plant.tingkat_kesulitan === selectedCategory,
    );
    if (search.trim()) {
      const needle = search.trim().toLocaleLowerCase('id-ID');
      return matching.filter((plant) =>
        plant.nama_tanaman.toLocaleLowerCase('id-ID').includes(needle),
      );
    }
    return matching;
  }, [plants, search, selectedCategory]);

  if (!fontsLoaded) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-canvas">
        <ActivityIndicator color={colors.leaf} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      className="flex-1 bg-canvas"
      edges={['top', 'left', 'right']}
    >
      <View className={`w-full max-w-6xl self-center flex-row items-center justify-between pb-3 pt-2 ${isTablet ? 'px-6' : 'px-[18px]'}`}>
        <View>
          <Text className="font-display text-[28px] tracking-tight text-ink">PlantLog</Text>
          <Text className="font-mono text-[8px] tracking-wider text-muted">
            KATALOG TOKO · JL. CEMPAKA 14
          </Text>
        </View>
        <View className="flex-row items-center gap-2">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tambah Produk"
            className="h-9 flex-row items-center gap-1 rounded border border-ink bg-ink px-3"
            onPress={() => router.push('/tanaman/tambah')}
          >
            <Text className="font-medium text-xs text-paper">+ Produk</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Pesanan Toko"
            className="h-11 w-11 items-center justify-center"
            onPress={() => router.push('/pesanan')}
          >
            <Icon3D name="receipt" size={26} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Notifikasi"
            className="h-11 w-11 items-center justify-center"
          >
            <Icon3D name="bell" size={26} />
          </Pressable>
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
            <View className="mb-3 h-12 flex-row items-center gap-2 rounded border border-border bg-paper px-3">
              <Icon3D name="search" size={22} />
              <TextInput
                accessibilityLabel="Cari tanaman"
                className="flex-1 font-body text-[15px] text-ink"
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
                      active ? 'bg-ink' : 'border border-border bg-paper'
                    }`}
                  >
                    <Text
                      className={`font-mono text-[10px] ${
                        active ? 'text-canvas' : 'text-moss'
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
                <Text numberOfLines={1} className="font-display text-[18px] text-ink">
                  Stok Tanaman Toko
                </Text>
                <Text numberOfLines={1} className="font-mono text-[9px] tracking-wider text-muted">
                  PILIH TANAMAN UNTUK CATAT PESANAN
                </Text>
              </View>
              <Text className="shrink-0 whitespace-nowrap font-mono text-[10px] text-moss">
                {visiblePlants.length.toString().padStart(2, '0')} SPESIMEN
              </Text>
            </View>
            {apiUrl ? (
              error ? (
                <View className="mb-3 rounded border border-rust/30 bg-paper px-3 py-2">
                  <Text className="font-body text-[13px] text-rust">{error}</Text>
                </View>
              ) : null
            ) : (
              <View className="mb-3 flex-row items-center gap-2 rounded border border-border bg-paper px-3 py-2">
                <View className="h-2 w-2 rounded-full bg-rust" />
                <Text className="font-mono text-[9px] text-moss">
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
                onOpenDetail={(plant) =>
                  router.push({
                    pathname: '/tanaman/[id]',
                    params: { id: plant.id },
                  })
                }
                onAddOrder={(plant) => addToCart(plant)}
              />
            </View>
          );
        }}
        ListEmptyComponent={
          loading ? (
            <View className="items-center py-12">
              <ActivityIndicator color={colors.leaf} />
              <Text className="mt-3 font-body text-[14px] text-moss">Memuat katalog...</Text>
            </View>
          ) : (
            <View className="items-center py-12">
              <Icon3D name="plant" size={48} />
              <Text className="mt-3 font-display text-[18px] text-ink">
                Belum ada tanaman
              </Text>
              <Text className="mt-1 text-center font-body text-[13px] text-muted">
                Coba kata kunci lain atau periksa koneksi katalog.
              </Text>
            </View>
          )
        }
        showsVerticalScrollIndicator={false}
      />

        {isTablet ? (
          <View
            style={{ width: isWideTablet ? 360 : 300 }}
            className="min-h-0 border-l border-line bg-paper"
          >
            <View className="flex-row items-center justify-between border-b border-line px-4 py-3">
              <View>
                <Text className="font-display text-base text-ink">Ringkasan Pesanan</Text>
                <Text className="font-mono text-[10px] text-muted">
                  {totalCount} TANAMAN DIPILIH
                </Text>
              </View>
              {cartItems.length > 0 ? (
                <Pressable onPress={clearCart} className="rounded bg-canvas px-2.5 py-1">
                  <Text className="font-mono text-[10px] text-rust">Kosongkan</Text>
                </Pressable>
              ) : null}
            </View>

            <ScrollView
              className="min-h-0 flex-1"
              contentContainerClassName="gap-2.5 p-4"
              showsVerticalScrollIndicator={false}
            >
              {cartItems.length === 0 ? (
                <View className="items-center gap-2 py-12">
                  <Icon3D name="receipt" size={38} />
                  <Text className="font-display text-sm text-ink">Belum ada item</Text>
                  <Text className="text-center font-body text-xs text-muted">
                    Tap "+ Pesanan" pada katalog di sebelah kiri untuk menambahkan satu atau lebih tanaman.
                  </Text>
                </View>
              ) : (
                cartItems.map((c) => (
                  <View
                    key={c.tanaman_id}
                    className="flex-row items-center gap-2.5 rounded border border-line bg-canvas p-2.5"
                  >
                    <ProductThumb
                      fotoTanaman={c.foto_tanaman}
                      tanamanId={c.tanaman_id}
                      namaTanaman={c.nama_tanaman}
                      width={38}
                    />
                    <View className="flex-1 gap-0.5">
                      <Text className="font-medium text-xs text-ink" numberOfLines={2}>
                        {c.nama_tanaman}
                      </Text>
                      <Text className="font-mono text-[11px] text-rust">
                        {rupiah(c.harga * c.jumlah)}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-1.5">
                      <Pressable
                        onPress={() => updateCartQty(c.tanaman_id, -1)}
                        className="h-7 w-7 items-center justify-center rounded border border-border bg-paper"
                      >
                        <Text className="font-bold text-sm text-ink">-</Text>
                      </Pressable>
                      <Text className="w-5 text-center font-mono text-xs text-ink">
                        {c.jumlah}
                      </Text>
                      <Pressable
                        onPress={() => updateCartQty(c.tanaman_id, 1)}
                        className="h-7 w-7 items-center justify-center rounded border border-border bg-paper"
                      >
                        <Text className="font-bold text-sm text-ink">+</Text>
                      </Pressable>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>

            <View className="gap-2.5 border-t border-line bg-paper p-4">
              <View className="flex-row items-center justify-between">
                <Text className="font-body text-xs text-muted">Subtotal</Text>
                <Text className="font-bold text-lg text-rust">{rupiah(subtotal)}</Text>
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
        <View className="flex-row items-center justify-between border-t border-line bg-paper px-4 py-2.5">
          <View>
            <Text className="font-mono text-[10px] text-muted">{totalCount} TANAMAN DIPILIH</Text>
            <Text className="font-bold text-base text-rust">{rupiah(subtotal)}</Text>
          </View>
          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={clearCart}
              className="rounded border border-border bg-canvas px-2.5 py-2"
            >
              <Text className="font-mono text-[10px] text-rust">Reset</Text>
            </Pressable>
            <View className="w-36">
              <Button
                title="Catat Pesanan"
                icon="arrowRight"
                onPress={() => router.push('/checkout')}
              />
            </View>
          </View>
        </View>
      ) : null}

      <View className="border-t border-border bg-paper px-2 pb-2 pt-2">
        <View className="w-full max-w-xl flex-row justify-around self-center">
        {[
          { label: 'Katalog', icon: 'plant' as const, active: true },
          { label: 'Pesanan', icon: 'receipt' as const, active: false },
          { label: 'Jurnal', icon: 'book' as const, active: false },
          { label: 'Toko', icon: 'store' as const, active: false },
        ].map((item) => (
          <Pressable
            key={item.label}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: item.active }}
            className="min-w-[64px] items-center justify-center gap-1 px-2 py-1"
            onPress={() => {
              if (item.label === 'Pesanan') {
                router.push('/pesanan');
              } else if (item.label === 'Jurnal') {
                router.push('/jurnal');
              } else if (item.label === 'Toko') {
                router.push('/toko');
              }
            }}
          >
            <Icon3D name={item.icon} size={24} />
            <Text
              className={`font-mono text-[9px] ${
                item.active ? 'text-ink' : 'text-muted'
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
