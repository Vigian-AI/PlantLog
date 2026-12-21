import { useState } from 'react';
import { Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { goBack } from '../../../shared/lib/navigation';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { colors } from '../../../shared/theme/colors';
import { Button, Card, Icon3D } from '../../../shared/ui';
import { useAuth } from '../../auth';
import { createPlant, resolveUploadedPhotos } from '../services/catalog';
import {
  PLANT_CATEGORY_OPTIONS,
  PLANT_DIFFICULTY_OPTIONS,
  PLANT_LIGHT_OPTIONS,
  type Difficulty,
  type PlantCategory,
} from '../types';

export function AddPlantScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { isTablet, isWideTablet } = useResponsive();

  const [namaTanaman, setNamaTanaman] = useState('');
  const [harga, setHarga] = useState('');
  const [stokPot, setStokPot] = useState('1');
  const [beratGram, setBeratGram] = useState('500');
  const [kebutuhanCahaya, setKebutuhanCahaya] = useState('Sedang');
  const [frekuensiSiram, setFrekuensiSiram] = useState('3');
  const [kategori, setKategori] = useState<PlantCategory>('daun_hias');
  const [tingkatKesulitan, setTingkatKesulitan] = useState<Difficulty>('mudah');
  const [kodeSpesimen, setKodeSpesimen] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [urlInput, setUrlInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handlePickPhoto = async (useCamera: boolean) => {
    setError('');
    const permission = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Izin kamera atau galeri diperlukan untuk memilih foto produk.');
      return;
    }
    const result = useCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.75 })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsMultipleSelection: true,
          quality: 0.75,
        });
    if (!result.canceled && result.assets?.length) {
      const uris = result.assets.map((a) => a.uri).filter(Boolean);
      setPhotos((prev) => Array.from(new Set([...prev, ...uris])));
    }
  };

  const handleSubmit = async () => {
    const parsedHarga = Number(harga.replace(/[^0-9]/g, ''));
    const parsedStok = Number(stokPot.replace(/[^0-9]/g, ''));
    const parsedBerat = Number(beratGram.replace(/[^0-9]/g, '')) || 500;
    const parsedSiram = Number(frekuensiSiram.replace(/[^0-9]/g, ''));

    if (!namaTanaman.trim()) {
      setError('Nama tanaman wajib diisi.');
      return;
    }
    if (!parsedHarga || parsedHarga <= 0) {
      setError('Masukkan harga produk yang valid.');
      return;
    }
    if (Number.isNaN(parsedStok) || parsedStok < 0) {
      setError('Masukkan jumlah stok pot yang valid.');
      return;
    }
    if (parsedBerat < 1) {
      setError('Berat tanaman minimal 1 gram.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const uploadedPhotos = await resolveUploadedPhotos(photos);
      await createPlant(
        {
          nama_tanaman: namaTanaman.trim(),
          harga: parsedHarga,
          stok_pot: parsedStok,
          berat_gram: parsedBerat,
          kebutuhan_cahaya: kebutuhanCahaya.trim() || undefined,
          frekuensi_siram_hari: parsedSiram > 0 ? parsedSiram : undefined,
          kategori,
          tingkat_kesulitan: tingkatKesulitan,
          kode_spesimen: kodeSpesimen.trim() || undefined,
          deskripsi: deskripsi.trim() || undefined,
          foto_tanaman: uploadedPhotos[0] || undefined,
          galeri_foto: uploadedPhotos,
        },
        session?.access_token,
      );
      goBack(router, '/toko/produk');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambahkan produk.');
    } finally {
      setSubmitting(false);
    }
  };

  const detailFormCard = (
    <Card className="gap-3">
      <View className="flex-row items-center gap-2">
        <Icon3D name="plant" size={22} />
        <Text className="font-bold text-sm text-ink dark:text-ink-dark">Informasi Produk</Text>
      </View>

      <View className="gap-1">
        <Text className="font-mono text-[10px] uppercase text-muted dark:text-muted-dark">Nama Tanaman</Text>
        <TextInput
          value={namaTanaman}
          onChangeText={setNamaTanaman}
          placeholder="Contoh: Monstera Thai Constellation"
          placeholderTextColor={colors.muted}
          className="h-10 rounded border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
        />
      </View>

      <View className="flex-row gap-3">
        <View className="flex-1 gap-1">
          <Text className="font-mono text-[10px] uppercase text-muted dark:text-muted-dark">Harga (Rp)</Text>
          <TextInput
            value={harga}
            onChangeText={setHarga}
            keyboardType="numeric"
            placeholder="150000"
            placeholderTextColor={colors.muted}
            className="h-10 rounded border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
          />
        </View>
        <View className="w-28 gap-1">
          <Text className="font-mono text-[10px] uppercase text-muted dark:text-muted-dark">Stok Pot</Text>
          <TextInput
            value={stokPot}
            onChangeText={setStokPot}
            keyboardType="numeric"
            placeholder="5"
            placeholderTextColor={colors.muted}
            className="h-10 rounded border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
          />
        </View>
      </View>

      <View className="gap-1.5">
        <Text className="font-mono text-[10px] uppercase text-muted dark:text-muted-dark">Jenis Tanaman</Text>
        <View className="flex-row flex-wrap gap-2">
          {PLANT_CATEGORY_OPTIONS.map((opt) => {
            const active = kategori === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setKategori(opt.value)}
                className={`rounded-full border px-3.5 py-2 ${
                  active
                    ? 'border-ink bg-ink dark:border-leaf-dark dark:bg-leaf-dark'
                    : 'border-border bg-canvas dark:border-border-dark dark:bg-canvas-dark'
                }`}
              >
                <Text
                  className={`font-mono text-xs ${
                    active ? 'text-paper dark:text-canvas-dark' : 'text-ink dark:text-ink-dark'
                  }`}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View className="gap-1.5">
        <Text className="font-mono text-[10px] uppercase text-muted dark:text-muted-dark">Tingkat Perawatan</Text>
        <View className="flex-row flex-wrap gap-2">
          {PLANT_DIFFICULTY_OPTIONS.map((opt) => {
            const active = tingkatKesulitan === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setTingkatKesulitan(opt.value)}
                className={`rounded-full border px-3.5 py-2 ${
                  active
                    ? 'border-ink bg-ink dark:border-leaf-dark dark:bg-leaf-dark'
                    : 'border-border bg-canvas dark:border-border-dark dark:bg-canvas-dark'
                }`}
              >
                <Text
                  className={`font-mono text-xs ${
                    active ? 'text-paper dark:text-canvas-dark' : 'text-ink dark:text-ink-dark'
                  }`}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View className="flex-row gap-3">
        <View className="flex-1 gap-1">
          <Text className="font-mono text-[10px] uppercase text-muted dark:text-muted-dark">Berat (gram)</Text>
          <TextInput
            value={beratGram}
            onChangeText={setBeratGram}
            keyboardType="numeric"
            placeholder="500"
            placeholderTextColor={colors.muted}
            className="h-10 rounded border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
          />
        </View>
        <View className="flex-1 gap-1">
          <Text className="font-mono text-[10px] uppercase text-muted dark:text-muted-dark">Siram (hari sekali)</Text>
          <TextInput
            value={frekuensiSiram}
            onChangeText={setFrekuensiSiram}
            keyboardType="numeric"
            placeholder="3"
            placeholderTextColor={colors.muted}
            className="h-10 rounded border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
          />
        </View>
      </View>

      <View className="gap-1.5">
        <Text className="font-mono text-[10px] uppercase text-muted dark:text-muted-dark">Kebutuhan Cahaya</Text>
        <View className="flex-row flex-wrap gap-2">
          {PLANT_LIGHT_OPTIONS.map((opt) => {
            const active = kebutuhanCahaya === opt;
            return (
              <Pressable
                key={opt}
                onPress={() => setKebutuhanCahaya(opt)}
                className={`rounded-full border px-3.5 py-2 ${
                  active
                    ? 'border-ink bg-ink dark:border-leaf-dark dark:bg-leaf-dark'
                    : 'border-border bg-canvas dark:border-border-dark dark:bg-canvas-dark'
                }`}
              >
                <Text
                  className={`font-mono text-xs ${
                    active ? 'text-paper dark:text-canvas-dark' : 'text-ink dark:text-ink-dark'
                  }`}
                >
                  {opt}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View className="gap-1">
        <Text className="font-mono text-[10px] uppercase text-muted dark:text-muted-dark">Kode Spesimen (Opsional)</Text>
        <TextInput
          value={kodeSpesimen}
          onChangeText={setKodeSpesimen}
          placeholder="Contoh: MON-02"
          placeholderTextColor={colors.muted}
          className="h-10 rounded border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
        />
      </View>

      <View className="gap-1">
        <Text className="font-mono text-[10px] uppercase text-muted dark:text-muted-dark">Deskripsi (Opsional)</Text>
        <TextInput
          value={deskripsi}
          onChangeText={setDeskripsi}
          multiline
          placeholder="Catatan tinggi tanaman, kondisi daun, atau jenis pot..."
          placeholderTextColor={colors.muted}
          className="min-h-[80px] rounded border border-border bg-canvas p-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
        />
      </View>
    </Card>
  );

  const photoAndSubmitCard = (
    <Card className="gap-3">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <Icon3D name="camera" size={22} />
          <Text className="font-bold text-sm text-ink dark:text-ink-dark">
            Foto Produk ({photos.length})
          </Text>
        </View>
        {photos.length > 0 ? (
          <Pressable onPress={() => setPhotos([])}>
            <Text className="font-mono text-[10px] text-rust dark:text-rust-dark">Hapus Semua</Text>
          </Pressable>
        ) : null}
      </View>

      <View
        className="w-44 self-center items-center justify-center overflow-hidden rounded border border-line bg-canvas dark:border-line-dark dark:bg-canvas-dark"
        style={{ aspectRatio: 3 / 4 }}
      >
        {photos[0] ? (
          <Image
            source={{ uri: photos[0] }}
            className="h-full w-full"
            resizeMode="cover"
          />
        ) : (
          <View className="items-center gap-1.5 px-4">
            <Icon3D name="plant" size={44} />
            <Text className="text-center font-mono text-[10px] text-muted dark:text-muted-dark">
              Pratinjau 3:4
            </Text>
          </View>
        )}
      </View>

      {photos.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
          {photos.map((uri, idx) => (
            <View key={`${uri}-${idx}`} className="gap-1">
              <Image
                source={{ uri }}
                className="w-14 rounded border border-line dark:border-line-dark"
                style={{ aspectRatio: 3 / 4 }}
                resizeMode="cover"
              />
              <Pressable
                onPress={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                className="items-center"
              >
                <Text className="font-mono text-[9px] text-rust dark:text-rust-dark">Hapus</Text>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      ) : null}

      <View className="flex-row gap-2">
        <View className="flex-1">
          <Button
            title="Galeri"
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
          placeholder="Atau tempel URL foto tanaman"
          placeholderTextColor={colors.muted}
          className="h-10 flex-1 rounded border border-border bg-canvas px-3 font-body text-xs text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
        />
        <Pressable
          onPress={() => {
            const clean = urlInput.trim();
            if (clean) {
              setPhotos((prev) => Array.from(new Set([...prev, clean])));
              setUrlInput('');
            }
          }}
          className="h-10 items-center justify-center rounded border border-border bg-canvas px-3 dark:border-border-dark dark:bg-canvas-dark"
        >
          <Text className="font-medium text-xs text-ink dark:text-ink-dark">+ URL</Text>
        </Pressable>
      </View>

      <Button
        title="Simpan Produk"
        icon="check"
        loading={submitting}
        onPress={() => void handleSubmit()}
      />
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
        <Text className="font-display text-[21px] text-ink dark:text-ink-dark">Tambah Produk</Text>
        <View className="h-9 w-9" />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName={
          isTablet ? 'mx-auto w-full max-w-5xl gap-4 p-6 pb-10' : 'gap-3 p-4 pb-8'
        }
      >
        {error ? (
          <View className="flex-row items-center gap-2 rounded border border-rust/40 bg-paper p-3 dark:border-rust-dark/40 dark:bg-paper-dark">
            <Icon3D name="alert" size={20} />
            <Text className="flex-1 font-body text-xs text-rust dark:text-rust-dark">{error}</Text>
          </View>
        ) : null}

        {isTablet ? (
          <View className="flex-row items-start gap-5">
            <View className="flex-1">{detailFormCard}</View>
            <View style={{ width: isWideTablet ? 360 : 320 }}>{photoAndSubmitCard}</View>
          </View>
        ) : (
          <>
            {detailFormCard}
            {photoAndSubmitCard}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
