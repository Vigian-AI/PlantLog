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
import { fetchCatalog } from '../services/catalog';
import type { Difficulty, Plant } from '../types';
import { Icon3D } from '../../../shared/ui';
import { colors } from '../../../shared/theme/colors';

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
  isFavorite,
  onToggleFavorite,
  onBuy,
}: {
  plant: Plant;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onBuy: (plant: Plant) => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <View className="mb-3 flex-1 overflow-hidden rounded border border-line bg-paper">
      <View className="relative h-40 bg-image-fallback">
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isFavorite ? 'Hapus dari wishlist' : 'Tambah ke wishlist'}
          onPress={() => onToggleFavorite(plant.id)}
          className="absolute right-2 top-2 h-11 w-11 items-center justify-center rounded-full bg-paper/95"
        >
          <Icon3D name={isFavorite ? 'heart' : 'heartMuted'} size={24} />
        </Pressable>
      </View>
      <View className="gap-1 p-3">
        <Text className="min-h-8 font-display text-[15px] leading-[17px] text-ink">
          {plant.nama_tanaman}
        </Text>
        <Text className="font-mono text-[9px] uppercase tracking-wider text-muted">
          {plant.kode_spesimen
            ? `PL · ${plant.kode_spesimen}`
            : 'TANAMAN PILIHAN'}
        </Text>
        <View className="mt-1 flex-row items-center justify-between">
          <Text className="font-bold text-[14px] text-rust">{rupiah(plant.harga)}</Text>
          <Text className="font-mono text-[9px] text-moss">
            {plant.stok_pot > 0 ? `STOK ${plant.stok_pot}` : 'HABIS'}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Beli ${plant.nama_tanaman}`}
          disabled={plant.stok_pot <= 0}
          onPress={() => onBuy(plant)}
          className={`mt-2 h-8 flex-row items-center justify-center gap-1.5 rounded bg-ink ${
            plant.stok_pot <= 0 ? 'opacity-40' : 'active:opacity-85'
          }`}
        >
          <Icon3D name="wallet" size={14} />
          <Text className="font-medium text-xs text-paper">
            {plant.stok_pot > 0 ? 'Beli' : 'Habis'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function App() {
  const router = useRouter();
  const [fontsLoaded] = useFonts({
    Fraunces_600SemiBold,
    IBMPlexMono_400Regular,
    Karla_400Regular,
    Karla_600SemiBold,
    Karla_700Bold,
  });
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Difficulty | 'semua'>('semua');
  const [showWishlist, setShowWishlist] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [plants, setPlants] = useState<Plant[]>(apiUrl ? [] : previewPlants);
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
        .then(setPlants)
        .catch((cause: unknown) => {
          if (!controller.signal.aborted) {
            setError(cause instanceof Error ? cause.message : 'Katalog gagal dimuat.');
            setPlants([]);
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

  const visiblePlants = useMemo(() => {
    const source = showWishlist
      ? plants.filter((plant) => favorites.includes(plant.id))
      : plants;
    const matching = source.filter(
      (plant) =>
        selectedCategory === 'semua' ||
        plant.tingkat_kesulitan === selectedCategory,
    );
    if (!apiUrl && search.trim()) {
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

  if (!fontsLoaded) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-canvas">
        <ActivityIndicator color={colors.leaf} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      className="w-full max-w-[390px] flex-1 self-center bg-canvas"
      edges={['top', 'left', 'right']}
    >
      <View className="flex-row items-center justify-between px-[18px] pb-3 pt-2">
        <View>
          <Text className="font-display text-[28px] tracking-tight text-ink">PlantLog</Text>
          <Text className="font-mono text-[8px] tracking-wider text-muted">
            KATALOG · JL. CEMPAKA 14
          </Text>
        </View>
        <View className="flex-row items-center gap-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Pesanan"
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
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Wishlist"
            className="h-11 w-11 items-center justify-center"
            onPress={() => setShowWishlist(true)}
          >
            <Icon3D name={showWishlist ? 'heart' : 'heartMuted'} size={26} />
          </Pressable>
        </View>
      </View>

      <FlatList
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 18 }}
        columnWrapperStyle={{ gap: 10 }}
        data={visiblePlants}
        keyExtractor={(item) => item.id}
        numColumns={2}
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
                  {showWishlist ? 'Wishlist' : 'Koleksi tanaman'}
                </Text>
                <Text numberOfLines={1} className="font-mono text-[9px] tracking-wider text-muted">
                  TANAMAN PILIHAN · 2026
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
        renderItem={({ item }) => (
          <PlantCard
            plant={item}
            isFavorite={favorites.includes(item.id)}
            onToggleFavorite={toggleFavorite}
            onBuy={(plant) =>
              router.push({
                pathname: '/checkout',
                params: {
                  tanamanId: plant.id,
                  namaTanaman: plant.nama_tanaman,
                  harga: String(plant.harga),
                  jumlah: '1',
                },
              })
            }
          />
        )}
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
                {showWishlist ? 'Wishlist masih kosong' : 'Belum ada tanaman'}
              </Text>
              <Text className="mt-1 text-center font-body text-[13px] text-muted">
                {showWishlist
                  ? 'Simpan tanaman favorit dengan ikon hati.'
                  : 'Coba kata kunci lain atau periksa koneksi katalog.'}
              </Text>
            </View>
          )
        }
        showsVerticalScrollIndicator={false}
      />

      <View className="flex-row justify-around border-t border-border bg-paper px-2 pb-2 pt-2">
        {[
          { label: 'Katalog', icon: 'plant' as const, active: !showWishlist },
          { label: 'Jurnal', icon: 'book' as const, active: false, disabled: true },
          { label: 'Wishlist', icon: (showWishlist ? 'heart' : 'heartMuted') as 'heart' | 'heartMuted', active: showWishlist },
          { label: 'Profil', icon: 'person' as const, active: false, disabled: true },
        ].map((item) => (
          <Pressable
            key={item.label}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: item.active, disabled: item.disabled }}
            disabled={item.disabled}
            className={`min-w-[64px] items-center justify-center gap-1 px-2 py-1 ${item.disabled ? 'opacity-55' : ''}`}
            onPress={() => {
              if (item.label === 'Wishlist') {
                setShowWishlist(true);
              } else if (item.label === 'Katalog') {
                setShowWishlist(false);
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
    </SafeAreaView>
  );
}
