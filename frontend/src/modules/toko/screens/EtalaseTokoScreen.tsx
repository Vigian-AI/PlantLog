import { useEffect, useMemo, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError, getApiUrl } from '../../../core/api/client';
import { isSupabaseConfigured, supabase } from '../../../core/supabase';
import { rupiah } from '../../../shared/lib';
import { goBack } from '../../../shared/lib/navigation';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { useThemeColors } from '../../../shared/theme/colors';
import { Badge, Card, Icon3D } from '../../../shared/ui';
import { useAuth } from '../../auth';
import { useStoreAlamat } from '../../auth/hooks/useAlamat';
import { addToCart, useCart } from '../../pesanan/services/cartStore';
import { fetchCatalog, useCatalogVersion } from '../../tanaman/services/catalog';
import type { Plant } from '../../tanaman/types';
import { getPublicStoreProfile } from '../services/storeService';
import type { StoreProfile } from '../types';

export function EtalaseTokoScreen() {
  const router = useRouter();
  const { pemilikId } = useLocalSearchParams<{ pemilikId?: string }>();
  const ownerId = typeof pemilikId === 'string' ? pemilikId : '';
  const { colors } = useThemeColors();
  const { user } = useAuth();
  const { isTablet, isWideTablet } = useResponsive();
  const numColumns = isWideTablet ? 4 : isTablet ? 3 : 2;
  const { items: cartItems, totalCount } = useCart();
  const catalogVersion = useCatalogVersion();

  const [store, setStore] = useState<StoreProfile | null>(null);
  const [plants, setPlants] = useState<Plant[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [storeError, setStoreError] = useState('');
  const [storeNotFound, setStoreNotFound] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const apiUrl = getApiUrl();
    const isOfficialFallback = !ownerId || ownerId === 'plantlog-official';

    const loadPlants = async (): Promise<Plant[]> => {
      if (apiUrl) {
        try {
          return await fetchCatalog(
            apiUrl,
            search,
            controller.signal,
            isOfficialFallback ? undefined : ownerId,
          );
        } catch {
          // Lanjut ke fallback Supabase
        }
      }

      if (isSupabaseConfigured) {
        try {
          let query = supabase
            .from('tanaman')
            .select(
              'id,penjual_id,nama_toko,nama_tanaman,harga,stok_pot,foto_tanaman,galeri_foto,deskripsi,kode_spesimen,berat_gram,panjang_cm,lebar_cm,tinggi_cm,kategori,tingkat_kesulitan,kebutuhan_cahaya,frekuensi_siram_hari,aktif',
            )
            .eq('aktif', true);
          if (!isOfficialFallback) {
            query = query.eq('penjual_id', ownerId);
          }
          if (search.trim()) {
            query = query.ilike('nama_tanaman', `%${search.trim()}%`);
          }
          const { data } = await query.limit(50);
          if (Array.isArray(data)) {
            return data as Plant[];
          }
        } catch {
          // Kembalikan kosong bila gagal
        }
      }

      return [];
    };

    const loadAll = async () => {
      await Promise.resolve();
      if (!active) return;
      setLoading(true);
      setStoreError('');
      setStoreNotFound(false);
      let storeData: StoreProfile | null = null;
      if (!isOfficialFallback) {
        try {
          storeData = await getPublicStoreProfile(ownerId);
        } catch (err) {
          if (!active) return;
          if (err instanceof ApiError && err.status === 404) {
            setStore(null);
            setPlants([]);
            setStoreNotFound(true);
            setStoreError('Toko tidak ditemukan atau belum aktif.');
            return;
          }
          setStoreError(
            err instanceof Error ? err.message : 'Gagal memuat profil toko. Menampilkan data tersedia.',
          );
        }
      }
      const plantData = await loadPlants();
      if (!active) return;
      setStore(storeData);
      setPlants(plantData);
    };

    void loadAll().finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [catalogVersion, ownerId, reloadTick, search]);

  const visiblePlants = useMemo(() => {
    if (!search.trim()) return plants;
    const needle = search.trim().toLocaleLowerCase('id-ID');
    return plants.filter((p) =>
      p.nama_tanaman.toLocaleLowerCase('id-ID').includes(needle),
    );
  }, [plants, search]);

  const isOwnStore = Boolean(user?.id && ownerId && user.id === ownerId);
  const storeAlamatQuery = useStoreAlamat();
  const ownStoreAlamat =
    isOwnStore && storeAlamatQuery.data
      ? [
          storeAlamatQuery.data.alamat_lengkap,
          storeAlamatQuery.data.kota,
          storeAlamatQuery.data.provinsi,
          storeAlamatQuery.data.kode_pos,
        ]
          .filter(Boolean)
          .join(', ')
      : '';

  return (
    <SafeAreaView className="flex-1 bg-canvas dark:bg-canvas-dark" edges={['top', 'left', 'right']}>
      <View className="mx-auto w-full max-w-6xl flex-row items-center justify-between border-b border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => goBack(router, '/')}
          className="h-10 w-10 items-center justify-center rounded-full border border-line bg-canvas dark:border-line-dark dark:bg-canvas-dark"
        >
          <Icon3D name="back" size={24} />
        </Pressable>
        <Text numberOfLines={1} className="mx-3 flex-1 text-center font-display text-lg text-ink dark:text-ink-dark">
          {store?.nama_toko ?? 'Etalase Toko'}
        </Text>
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

      {storeNotFound ? (
        <View className="mx-auto flex-1 w-full max-w-md items-center justify-center gap-3 px-6">
          <Icon3D name="store" size={52} />
          <Text className="text-center font-display text-xl text-ink dark:text-ink-dark">
            Toko Tidak Ditemukan
          </Text>
          <Text className="text-center font-body text-sm text-muted dark:text-muted-dark">
            {storeError || 'Profil toko yang Anda cari tidak tersedia atau sudah ditutup.'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => goBack(router, '/')}
            className="mt-2 h-11 items-center justify-center rounded-xl bg-ink px-6 dark:bg-leaf-dark"
          >
            <Text className="font-bold text-sm text-paper dark:text-canvas-dark">
              Kembali ke Katalog
            </Text>
          </Pressable>
        </View>
      ) : (
      <FlatList
        key={`etalase-${numColumns}`}
        className="mx-auto w-full max-w-6xl flex-1"
        contentContainerStyle={{ padding: isTablet ? 20 : 14, paddingBottom: 32 }}
        data={visiblePlants}
        numColumns={numColumns}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <View className="mb-4 gap-3">
            {storeError ? (
              <View className="flex-row items-center justify-between gap-2 rounded-xl border border-rust/40 bg-paper p-3 dark:border-rust-dark/40 dark:bg-paper-dark">
                <View className="flex-1 flex-row items-center gap-2">
                  <Icon3D name="alert" size={18} />
                  <Text className="flex-1 font-body text-xs text-rust dark:text-rust-dark">
                    {storeError}
                  </Text>
                </View>
                <Pressable
                  onPress={() => setReloadTick((t) => t + 1)}
                  className="rounded-lg border border-rust/40 px-2.5 py-1"
                >
                  <Text className="font-mono text-[10px] text-rust dark:text-rust-dark">
                    Coba Lagi
                  </Text>
                </Pressable>
              </View>
            ) : null}

            <View className="relative overflow-hidden rounded-3xl border border-ink/10 bg-ink p-5 dark:border-border-dark dark:bg-paper-dark">
              <View pointerEvents="none" className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-leaf/25" />
              <View className="flex-row items-center gap-3.5">
                <View className="h-14 w-14 items-center justify-center overflow-hidden rounded-2xl bg-paper/15">
                  {store?.foto_toko ? (
                    <Image
                      source={{ uri: store.foto_toko }}
                      style={{ width: 56, height: 56 }}
                      resizeMode="cover"
                    />
                  ) : (
                    <Icon3D name="store" size={32} />
                  )}
                </View>
                <View className="flex-1 gap-1">
                  <Text className="font-display text-xl text-paper">
                    {store?.nama_toko ?? 'Nursery PlantLog'}
                  </Text>
                  <Text className="font-body text-xs text-paper/80">
                    {ownStoreAlamat || store?.alamat_toko || 'Alamat tersedia saat checkout'}
                  </Text>
                </View>
                {store?.aktif_ambil_sendiri ? (
                  <Badge tone="moss">Ambil Sendiri</Badge>
                ) : null}
              </View>
              {store?.jam_buka ? (
                <Text className="mt-3 font-mono text-[11px] text-paper/75">
                  Jam Buka: {store.jam_buka} · {store.no_hp}
                </Text>
              ) : null}
            </View>

            <View className="h-11 flex-row items-center gap-2 rounded-full border border-border bg-paper px-4 dark:border-border-dark dark:bg-paper-dark">
              <Icon3D name="search" size={18} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Cari tanaman di toko ini..."
                placeholderTextColor={colors.muted}
                className="flex-1 font-body text-sm text-ink dark:text-ink-dark"
              />
            </View>
          </View>
        }
        renderItem={({ item }) => {
          const qtyInCart =
            cartItems.find((c) => c.tanaman_id === item.id)?.jumlah ?? 0;
          return (
            <View style={{ width: `${100 / numColumns}%`, padding: 6 }}>
              <Card className="overflow-hidden rounded-2xl p-0">
                <Pressable
                  onPress={() =>
                    router.push({ pathname: '/tanaman/[id]', params: { id: item.id } })
                  }
                >
                  <View className="w-full bg-image-fallback dark:bg-image-fallback-dark" style={{ aspectRatio: 4 / 3 }}>
                    {item.foto_tanaman ? (
                      <Image
                        source={{ uri: item.foto_tanaman }}
                        className="h-full w-full"
                        resizeMode="cover"
                      />
                    ) : (
                      <View className="h-full items-center justify-center">
                        <Icon3D name="plant" size={44} />
                      </View>
                    )}
                  </View>
                </Pressable>
                <View className="gap-1.5 p-3">
                  <Text numberOfLines={2} className="min-h-10 font-display text-sm text-ink dark:text-ink-dark">
                    {item.nama_tanaman}
                  </Text>
                  <View className="flex-row items-center justify-between">
                    <Text className="font-bold text-sm text-rust dark:text-rust-dark">
                      {rupiah(item.harga)}
                    </Text>
                    <Text className="font-mono text-[10px] text-moss dark:text-moss-dark">
                      STOK {item.stok_pot}
                    </Text>
                  </View>
                  <Pressable
                    disabled={isOwnStore || (Boolean(user?.id) && item.penjual_id === user?.id) || item.stok_pot <= 0 || qtyInCart >= item.stok_pot}
                    onPress={() => {
                      if (isOwnStore || (user?.id && item.penjual_id === user.id)) return;
                      addToCart(item, user?.id);
                    }}
                    className={`mt-1 h-9 flex-row items-center justify-center gap-1.5 rounded-xl ${
                      isOwnStore ? 'bg-border' : qtyInCart > 0 ? 'bg-leaf' : 'bg-ink'
                    }`}
                  >
                    <Text className={`font-medium text-xs ${isOwnStore ? 'text-muted' : 'text-paper'}`}>
                      {isOwnStore
                        ? 'Produk Toko Anda'
                        : item.stok_pot <= 0
                          ? 'Stok Habis'
                          : qtyInCart > 0
                            ? `Keranjang (${qtyInCart})`
                            : '+ Keranjang'}
                    </Text>
                  </Pressable>
                </View>
              </Card>
            </View>
          );
        }}
        ListEmptyComponent={
          loading ? (
            <View className="items-center py-12">
              <ActivityIndicator color={colors.leaf} />
            </View>
          ) : (
            <View className="items-center gap-2 py-12">
              <Icon3D name="plant" size={44} />
              <Text className="font-display text-base text-ink dark:text-ink-dark">
                Belum ada produk di toko ini
              </Text>
            </View>
          )
        }
      />
      )}
    </SafeAreaView>
  );
}
