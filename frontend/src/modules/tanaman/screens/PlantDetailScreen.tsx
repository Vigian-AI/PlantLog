import { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { rupiah } from '../../../shared/lib/format';
import { goBack } from '../../../shared/lib/navigation';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { colors } from '../../../shared/theme/colors';
import { Badge, Button, Card, Icon3D } from '../../../shared/ui';
import { useAuth } from '../../auth';
import { useCart } from '../../pesanan/services/cartStore';
import { getPlantPhotos, updatePlantPhotos, useLocalCatalog } from '../services/catalog';
import type { Difficulty } from '../types';

const difficultyLabel: Record<Difficulty, { label: string; tone: 'moss' | 'neutral' | 'rust' }> = {
  mudah: { label: 'Mudah dirawat', tone: 'moss' },
  sedang: { label: 'Sedang', tone: 'neutral' },
  sulit: { label: 'Sulit', tone: 'rust' },
};

export function PlantDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const plantId = id ?? '';
  const { user } = useAuth();
  const { isTablet, isWideTablet } = useResponsive();
  const catalog = useLocalCatalog();
  const { items: cartItems, addToCart } = useCart();

  const plant = useMemo(
    () => catalog.find((p) => p.id === plantId) ?? null,
    [catalog, plantId],
  );
  const isOwnPlant = Boolean(user?.id && plant?.penjual_id && plant.penjual_id === user.id);
  const photos = useMemo(() => (plant ? getPlantPhotos(plant) : []), [plant]);

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [urlInput, setUrlInput] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const safeIdx = selectedIdx < photos.length ? selectedIdx : 0;
  const activePhoto = photos[safeIdx] ?? '';
  const qtyInCart = cartItems.find((c) => c.tanaman_id === plantId)?.jumlah ?? 0;

  const appendPhoto = (uri: string) => {
    if (!plant) {
      return;
    }
    const clean = uri.trim();
    if (!clean) {
      return;
    }
    const next = [...photos, clean];
    updatePlantPhotos(plant.id, next);
    setSelectedIdx(next.length - 1);
    setMessage('Foto produk ditambahkan.');
    setError('');
  };

  const handlePickPhoto = async (useCamera: boolean) => {
    setError('');
    setMessage('');
    const permission = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Izin kamera atau galeri diperlukan untuk menambah foto produk.');
      return;
    }
    const result = useCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.75 })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsMultipleSelection: !useCamera,
          quality: 0.75,
        });
    if (result.canceled || !result.assets?.length) {
      return;
    }
    const newUris = result.assets.map((a) => a.uri).filter(Boolean);
    if (plant && newUris.length > 0) {
      const next = [...photos, ...newUris];
      updatePlantPhotos(plant.id, next);
      setSelectedIdx(next.length - 1);
      setMessage(`${newUris.length} foto ditambahkan.`);
    }
  };

  const handleRemovePhoto = (idx: number) => {
    if (!plant) {
      return;
    }
    const next = photos.filter((_, i) => i !== idx);
    updatePlantPhotos(plant.id, next);
    setSelectedIdx(0);
    setMessage('Foto dihapus dari galeri produk.');
  };

  const handleSetMainPhoto = (idx: number) => {
    if (!plant || idx === 0 || idx >= photos.length) {
      return;
    }
    const target = photos[idx];
    const next = [target, ...photos.filter((_, i) => i !== idx)];
    updatePlantPhotos(plant.id, next);
    setSelectedIdx(0);
    setMessage('Foto utama produk diperbarui.');
  };

  const galleryCard = (
    <Card className="gap-3">
      <View
        className="w-full max-w-[340px] self-center items-center justify-center overflow-hidden rounded border border-line bg-canvas"
        style={{ aspectRatio: 3 / 4 }}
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
                  active ? 'border-ink' : 'border-line'
                }`}
                style={{ width: 56, aspectRatio: 3 / 4 }}
              >
                <Image source={{ uri }} className="h-full w-full" resizeMode="cover" />
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {photos.length > 0 ? (
        <View className="flex-row items-center justify-between">
          <Text className="font-mono text-[10px] text-muted">
            Foto {safeIdx + 1} dari {photos.length}
          </Text>
          <View className="flex-row gap-2">
            {safeIdx > 0 ? (
              <Pressable
                onPress={() => handleSetMainPhoto(safeIdx)}
                className="rounded border border-border bg-canvas px-2.5 py-1"
              >
                <Text className="font-mono text-[10px] text-moss">Jadikan Utama</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => handleRemovePhoto(safeIdx)}
              className="rounded border border-rust/40 bg-canvas px-2.5 py-1"
            >
              <Text className="font-mono text-[10px] text-rust">Hapus Foto</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <View className="flex-row gap-2 border-t border-line pt-2.5">
        <View className="flex-1">
          <Button
            title="Tambah Galeri"
            icon="gallery"
            variant="secondary"
            onPress={() => void handlePickPhoto(false)}
          />
        </View>
        <View className="flex-1">
          <Button
            title="Kamera"
            icon="camera"
            variant="secondary"
            onPress={() => void handlePickPhoto(true)}
          />
        </View>
      </View>

      <View className="flex-row items-center gap-2">
        <TextInput
          value={urlInput}
          onChangeText={setUrlInput}
          placeholder="Atau tempel URL foto tambahan..."
          placeholderTextColor={colors.muted}
          className="h-10 flex-1 rounded border border-border bg-canvas px-3 font-body text-xs text-ink"
        />
        <Pressable
          onPress={() => {
            if (urlInput.trim()) {
              appendPhoto(urlInput);
              setUrlInput('');
            }
          }}
          className="h-10 items-center justify-center rounded bg-ink px-3"
        >
          <Text className="font-medium text-xs text-paper">Tambah</Text>
        </Pressable>
      </View>
    </Card>
  );

  const infoCard = plant ? (
    <View className="gap-3">
      <Card className="gap-3">
        <View className="flex-row items-start justify-between gap-2">
          <View className="flex-1 gap-1">
            <Text className="font-display text-2xl text-ink">{plant.nama_tanaman}</Text>
            <Text className="font-mono text-[11px] uppercase tracking-wider text-muted">
              {plant.kode_spesimen ? `PL · ${plant.kode_spesimen}` : 'TANAMAN PILIHAN'}
            </Text>
          </View>
          {plant.tingkat_kesulitan ? (
            <Badge tone={difficultyLabel[plant.tingkat_kesulitan].tone}>
              {difficultyLabel[plant.tingkat_kesulitan].label}
            </Badge>
          ) : null}
        </View>

        <View className="flex-row items-center justify-between border-y border-line py-3">
          <View>
            <Text className="font-mono text-[10px] uppercase text-muted">Harga Jual</Text>
            <Text className="font-bold text-2xl text-rust">{rupiah(plant.harga)}</Text>
          </View>
          <View className="items-end">
            <Text className="font-mono text-[10px] uppercase text-muted">Ketersediaan</Text>
            <Text className="font-mono text-sm text-moss">
              {plant.stok_pot > 0 ? `STOK ${plant.stok_pot} POT` : 'STOK HABIS'}
            </Text>
          </View>
        </View>

        <View className="gap-1">
          <Text className="font-mono text-[10px] uppercase text-muted">Deskripsi Produk</Text>
          <Text className="font-body text-sm leading-5 text-ink">
            {plant.deskripsi?.trim() ||
              'Tanaman sehat terawat di nursery, siap diambil langsung di toko atau dikirim dengan pelindung tanaman.'}
          </Text>
        </View>
      </Card>

      <Card className="flex-row items-center justify-between gap-3">
        <View className="flex-row items-center gap-3">
          <View className="h-11 w-11 items-center justify-center rounded-2xl bg-canvas">
            <Icon3D name="store" size={24} />
          </View>
          <View>
            <Text className="font-bold text-sm text-ink">
              {plant.nama_toko || 'PlantLog Nursery'}
            </Text>
            <Text className="font-mono text-[10px] text-muted">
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
          className="rounded-xl border border-ink px-3 py-2 active:opacity-80"
        >
          <Text className="font-bold text-xs text-ink">Kunjungi Toko</Text>
        </Pressable>
      </Card>

      <Card className="gap-2.5">
        <Button
          title="Lihat Jurnal Produk"
          icon="book"
          variant="secondary"
          onPress={() =>
            router.push({
              pathname: '/jurnal/[tanamanId]',
              params: { tanamanId: plant.id },
            })
          }
        />
      </Card>
    </View>
  ) : (
    <Card className="items-center gap-2 py-12">
      <Icon3D name="plant" size={44} />
      <Text className="font-display text-base text-ink">Produk tidak ditemukan</Text>
    </Card>
  );

  return (
    <SafeAreaView className="flex-1 bg-canvas">
      <View className="flex-row items-center justify-between border-b border-line bg-paper px-4 py-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => goBack(router, '/')}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="back" size={32} />
        </Pressable>
        <Text className="flex-1 text-center font-display text-lg text-ink" numberOfLines={1}>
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
        <View className="border-t border-line bg-paper px-4 py-3">
          <View className="mx-auto w-full max-w-5xl flex-row items-center gap-2.5">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Kunjungi Toko"
              onPress={() =>
                router.push({
                  pathname: '/toko/etalase/[pemilikId]',
                  params: { pemilikId: plant.penjual_id || 'plantlog-official' },
                })
              }
              className="h-11 w-11 items-center justify-center rounded-xl border border-border bg-canvas"
            >
              <Icon3D name="chat" size={22} />
            </Pressable>
            <View className="flex-1">
              <Button
                title={
                  isOwnPlant
                    ? 'Produk Toko Anda'
                    : plant.stok_pot <= 0
                      ? 'Stok Habis'
                      : qtyInCart > 0
                        ? `Keranjang (${qtyInCart})`
                        : '+ Keranjang'
                }
                variant="secondary"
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
