import { useCallback, useEffect, useMemo, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { ActivityIndicator, Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getApiUrl } from '../../../core/api/client';
import { rupiah } from '../../../shared/lib/format';
import { goBack } from '../../../shared/lib/navigation';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { colors } from '../../../shared/theme/colors';
import { Badge, Button, Card, Icon3D } from '../../../shared/ui';
import { useAuth } from '../../auth';
import { TokoBottomNav } from '../components/TokoBottomNav';
import { ProductThumb } from '../../pesanan/components/ProductThumb';
import {
  deletePlant,
  fetchCatalog,
  getPlantPhotos,
  resolveUploadedPhotos,
  updatePlant,
  useCatalogVersion,
} from '../../tanaman/services/catalog';
import {
  PLANT_CATEGORY_OPTIONS,
  PLANT_DIFFICULTY_OPTIONS,
  PLANT_LIGHT_OPTIONS,
  type Difficulty,
  type Plant,
  type PlantCategory,
} from '../../tanaman/types';

export function ManajemenProdukScreen() {
  const router = useRouter();
  const { user, session } = useAuth();
  const userId = user?.id;
  const { isTablet, isWideTablet } = useResponsive();
  const catalogVersion = useCatalogVersion();

  const [plants, setPlants] = useState<Plant[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editingPlant, setEditingPlant] = useState<Plant | null>(null);
  const [editNama, setEditNama] = useState('');
  const [editHarga, setEditHarga] = useState('');
  const [editStok, setEditStok] = useState('');
  const [editBerat, setEditBerat] = useState('');
  const [editCahaya, setEditCahaya] = useState('Sedang');
  const [editSiram, setEditSiram] = useState('');
  const [editKode, setEditKode] = useState('');
  const [editDeskripsi, setEditDeskripsi] = useState('');
  const [editPhotos, setEditPhotos] = useState<string[]>([]);
  const [editKategori, setEditKategori] = useState<PlantCategory>('daun_hias');
  const [editDiff, setEditDiff] = useState<Difficulty>('mudah');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadPlants = useCallback(async () => {
    const apiUrl = getApiUrl();
    if (!apiUrl || !userId) {
      setPlants([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await fetchCatalog(apiUrl, '', undefined, userId);
      setPlants(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat produk toko.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadPlants();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadPlants, catalogVersion]);

  useFocusEffect(
    useCallback(() => {
      void loadPlants();
    }, [loadPlants]),
  );

  const filteredPlants = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('id-ID');
    if (!q) {
      return plants;
    }
    return plants.filter((p) => p.nama_tanaman.toLocaleLowerCase('id-ID').includes(q));
  }, [plants, search]);

  const startEdit = (plant: Plant) => {
    setEditingPlant(plant);
    setEditNama(plant.nama_tanaman);
    setEditHarga(String(plant.harga));
    setEditStok(String(plant.stok_pot));
    setEditBerat(String(plant.berat_gram ?? 500));
    setEditCahaya(plant.kebutuhan_cahaya || 'Sedang');
    setEditSiram(plant.frekuensi_siram_hari ? String(plant.frekuensi_siram_hari) : '');
    setEditKode(plant.kode_spesimen ?? '');
    setEditDeskripsi(plant.deskripsi ?? '');
    setEditPhotos(getPlantPhotos(plant));
    setEditKategori(plant.kategori ?? 'daun_hias');
    setEditDiff(plant.tingkat_kesulitan ?? 'mudah');
    setError('');
    setMessage('');
  };

  const handlePickEditPhoto = async () => {
    setError('');
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Izin galeri diperlukan untuk memilih foto produk.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.75,
    });
    if (!result.canceled && result.assets?.length) {
      const uris = result.assets.map((a) => a.uri).filter(Boolean);
      setEditPhotos((prev) => Array.from(new Set([...prev, ...uris])));
    }
  };

  const handleAdjustStock = async (plant: Plant, delta: number) => {
    const nextStock = Math.max(0, plant.stok_pot + delta);
    setError('');
    try {
      const updated = await updatePlant(
        plant.id,
        {
          nama_tanaman: plant.nama_tanaman,
          harga: plant.harga,
          stok_pot: nextStock,
          berat_gram: plant.berat_gram ?? 500,
          kategori: plant.kategori ?? 'daun_hias',
          tingkat_kesulitan: plant.tingkat_kesulitan ?? 'mudah',
          foto_tanaman: plant.foto_tanaman,
          galeri_foto: plant.galeri_foto,
          deskripsi: plant.deskripsi,
          kode_spesimen: plant.kode_spesimen,
        },
        session?.access_token,
      );
      setPlants((prev) => prev.map((p) => (p.id === plant.id ? { ...p, ...updated } : p)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui stok.');
    }
  };

  const handleSaveEdit = async () => {
    if (!editingPlant) {
      return;
    }
    const parsedHarga = Number(editHarga.replace(/[^0-9]/g, ''));
    const parsedStok = Number(editStok.replace(/[^0-9]/g, ''));
    const parsedBerat = Number(editBerat.replace(/[^0-9]/g, '')) || 500;
    const parsedSiram = Number(editSiram.replace(/[^0-9]/g, ''));
    if (!editNama.trim() || !parsedHarga || parsedHarga <= 0 || Number.isNaN(parsedStok)) {
      setError('Nama, harga, dan stok produk wajib valid.');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const uploadedPhotos = await resolveUploadedPhotos(editPhotos);
      const updated = await updatePlant(
        editingPlant.id,
        {
          nama_tanaman: editNama.trim(),
          harga: parsedHarga,
          stok_pot: parsedStok,
          berat_gram: parsedBerat,
          kebutuhan_cahaya: editCahaya.trim(),
          frekuensi_siram_hari: parsedSiram > 0 ? parsedSiram : 0,
          kode_spesimen: editKode.trim(),
          deskripsi: editDeskripsi.trim(),
          foto_tanaman: uploadedPhotos[0] ?? '',
          galeri_foto: uploadedPhotos,
          kategori: editKategori,
          tingkat_kesulitan: editDiff,
        },
        session?.access_token,
      );
      setPlants((prev) => prev.map((p) => (p.id === editingPlant.id ? { ...p, ...updated } : p)));
      setMessage(`Produk "${editNama.trim()}" diperbarui.`);
      setEditingPlant(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui produk.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (plant: Plant) => {
    setError('');
    setMessage('');
    try {
      await deletePlant(plant.id, session?.access_token);
      setPlants((prev) => prev.filter((p) => p.id !== plant.id));
      if (editingPlant?.id === plant.id) {
        setEditingPlant(null);
      }
      setMessage(`Produk "${plant.nama_tanaman}" dihapus.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus produk.');
    }
  };

  const editPanel = editingPlant ? (
    <Card className="gap-3">
      <View className="flex-row items-center justify-between">
        <Text className="font-bold text-sm text-ink dark:text-ink-dark">Edit Produk</Text>
        <Pressable
          onPress={() => setEditingPlant(null)}
          className="rounded bg-canvas px-2.5 py-1 dark:bg-canvas-dark"
        >
          <Text className="font-mono text-xs text-rust dark:text-rust-dark">Tutup</Text>
        </Pressable>
      </View>

      <TextInput
        value={editNama}
        onChangeText={setEditNama}
        placeholder="Nama tanaman"
        placeholderTextColor={colors.muted}
        className="h-11 rounded border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
      />

      <View className="flex-row gap-2.5">
        <TextInput
          value={editHarga}
          onChangeText={setEditHarga}
          keyboardType="numeric"
          placeholder="Harga (Rp)"
          placeholderTextColor={colors.muted}
          className="h-11 flex-1 rounded border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
        />
        <TextInput
          value={editStok}
          onChangeText={setEditStok}
          keyboardType="numeric"
          placeholder="Stok"
          placeholderTextColor={colors.muted}
          className="h-11 w-24 rounded border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
        />
      </View>

      <View className="flex-row gap-2.5">
        <TextInput
          value={editBerat}
          onChangeText={setEditBerat}
          keyboardType="numeric"
          placeholder="Berat (gram)"
          placeholderTextColor={colors.muted}
          className="h-11 flex-1 rounded border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
        />
        <TextInput
          value={editSiram}
          onChangeText={setEditSiram}
          keyboardType="numeric"
          placeholder="Siram (hari)"
          placeholderTextColor={colors.muted}
          className="h-11 flex-1 rounded border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
        />
      </View>

      <TextInput
        value={editKode}
        onChangeText={setEditKode}
        placeholder="Kode spesimen (opsional)"
        placeholderTextColor={colors.muted}
        className="h-11 rounded border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
      />

      <TextInput
        value={editDeskripsi}
        onChangeText={setEditDeskripsi}
        multiline
        placeholder="Deskripsi tanaman (opsional)"
        placeholderTextColor={colors.muted}
        className="min-h-[72px] rounded border border-border bg-canvas p-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
      />

      <View className="gap-1.5">
        <View className="flex-row items-center justify-between">
          <Text className="font-mono text-[10px] uppercase text-muted dark:text-muted-dark">
            Foto Produk ({editPhotos.length})
          </Text>
          <Pressable onPress={() => void handlePickEditPhoto()}>
            <Text className="font-mono text-[11px] text-leaf dark:text-leaf-dark">+ Tambah Foto</Text>
          </Pressable>
        </View>
        {editPhotos.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row">
            <View className="flex-row gap-2">
              {editPhotos.map((uri, idx) => (
                <View key={`${uri}-${idx}`} className="relative h-16 w-16 overflow-hidden rounded border border-line dark:border-line-dark">
                  <Image source={{ uri }} className="h-full w-full" resizeMode="cover" />
                  <Pressable
                    onPress={() => setEditPhotos((prev) => prev.filter((_, i) => i !== idx))}
                    className="absolute right-0.5 top-0.5 h-5 w-5 items-center justify-center rounded-full bg-ink/80"
                  >
                    <Text className="font-mono text-[10px] text-paper">x</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          </ScrollView>
        ) : null}
      </View>

      <View className="gap-1.5">
        <Text className="font-mono text-[10px] uppercase text-muted dark:text-muted-dark">Kebutuhan Cahaya</Text>
        <View className="flex-row flex-wrap gap-2">
          {PLANT_LIGHT_OPTIONS.map((opt) => {
            const active = editCahaya === opt;
            return (
              <Pressable
                key={opt}
                onPress={() => setEditCahaya(opt)}
                className={`rounded-full border px-3 py-1.5 ${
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

      <View className="gap-1.5">
        <Text className="font-mono text-[10px] uppercase text-muted dark:text-muted-dark">Jenis Tanaman</Text>
        <View className="flex-row flex-wrap gap-2">
          {PLANT_CATEGORY_OPTIONS.map((opt) => {
            const active = editKategori === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setEditKategori(opt.value)}
                className={`rounded-full border px-3 py-1.5 ${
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
            const active = editDiff === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setEditDiff(opt.value)}
                className={`rounded-full border px-3 py-1.5 ${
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

      <Button
        title="Simpan Perubahan"
        icon="check"
        loading={saving}
        onPress={() => void handleSaveEdit()}
      />
    </Card>
  ) : (
    <Card className="gap-3">
      <View className="flex-row items-center gap-2">
        <Icon3D name="plant" size={22} />
        <Text className="font-bold text-sm text-ink dark:text-ink-dark">Ringkasan Stok Toko</Text>
      </View>
      <View className="flex-row justify-between border-t border-line pt-2.5 dark:border-line-dark">
        <Text className="font-body text-sm text-muted dark:text-muted-dark">Total Jenis Produk</Text>
        <Text className="font-mono text-sm text-ink dark:text-ink-dark">{plants.length}</Text>
      </View>
      <View className="flex-row justify-between">
        <Text className="font-body text-sm text-muted dark:text-muted-dark">Total Stok Pot</Text>
        <Text className="font-mono text-sm text-moss dark:text-moss-dark">
          {plants.reduce((sum, p) => sum + p.stok_pot, 0)} pot
        </Text>
      </View>
      <Button
        title="Tambah Produk Baru"
        icon="plant"
        onPress={() => router.push('/tanaman/tambah')}
      />
    </Card>
  );

  const productList = (
    <View className="gap-3">
      <View className="h-11 flex-row items-center gap-2 rounded border border-border bg-paper px-3 dark:border-border-dark dark:bg-paper-dark">
        <Icon3D name="search" size={18} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Cari nama produk..."
          placeholderTextColor={colors.muted}
          className="flex-1 font-body text-sm text-ink dark:text-ink-dark"
        />
      </View>

      {loading && plants.length === 0 ? (
        <Card className="items-center gap-2 py-10">
          <ActivityIndicator color={colors.leaf} />
          <Text className="font-body text-xs text-muted dark:text-muted-dark">Memuat produk toko...</Text>
        </Card>
      ) : filteredPlants.length === 0 ? (
        <Card className="items-center gap-2 py-10">
          <Icon3D name="plant" size={40} />
          <Text className="font-display text-base text-ink dark:text-ink-dark">Belum ada produk</Text>
        </Card>
      ) : (
        filteredPlants.map((plant) => (
          <Card key={plant.id} className="gap-3">
            <View className="flex-row items-center gap-3">
              <ProductThumb
                fotoTanaman={plant.foto_tanaman || plant.galeri_foto?.[0]}
                tanamanId={plant.id}
                namaTanaman={plant.nama_tanaman}
                width={52}
              />
              <View className="flex-1 gap-0.5">
                <Text className="font-display text-base text-ink dark:text-ink-dark" numberOfLines={1}>
                  {plant.nama_tanaman}
                </Text>
                <Text className="font-bold text-sm text-rust dark:text-rust-dark">{rupiah(plant.harga)}</Text>
                <View className="flex-row items-center gap-2 pt-0.5">
                  <Badge tone={plant.stok_pot > 0 ? 'moss' : 'rust'}>
                    {plant.stok_pot > 0 ? `Stok ${plant.stok_pot}` : 'Habis'}
                  </Badge>
                </View>
              </View>

              <View className="flex-row items-center gap-1.5">
                <Pressable
                  onPress={() => void handleAdjustStock(plant, -1)}
                  className="h-9 w-9 items-center justify-center rounded border border-border bg-canvas dark:border-border-dark dark:bg-canvas-dark"
                >
                  <Text className="font-bold text-base text-ink dark:text-ink-dark">-</Text>
                </Pressable>
                <Text className="w-7 text-center font-mono text-sm text-ink dark:text-ink-dark">
                  {plant.stok_pot}
                </Text>
                <Pressable
                  onPress={() => void handleAdjustStock(plant, 1)}
                  className="h-9 w-9 items-center justify-center rounded border border-border bg-canvas dark:border-border-dark dark:bg-canvas-dark"
                >
                  <Text className="font-bold text-base text-ink dark:text-ink-dark">+</Text>
                </Pressable>
              </View>
            </View>

            <View className="flex-row items-center justify-end gap-2 border-t border-line pt-2.5 dark:border-line-dark">
              <Pressable
                onPress={() => router.push(`/tanaman/${plant.id}`)}
                className="rounded border border-border bg-canvas px-3 py-1.5 dark:border-border-dark dark:bg-canvas-dark"
              >
                <Text className="font-medium text-xs text-ink dark:text-ink-dark">Detail</Text>
              </Pressable>
              <Pressable
                onPress={() => startEdit(plant)}
                className="rounded border border-border bg-canvas px-3 py-1.5 dark:border-border-dark dark:bg-canvas-dark"
              >
                <Text className="font-medium text-xs text-ink dark:text-ink-dark">Edit</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleDelete(plant)}
                className="rounded border border-rust/40 bg-canvas px-3 py-1.5 dark:border-rust-dark/40 dark:bg-canvas-dark"
              >
                <Text className="font-medium text-xs text-rust dark:text-rust-dark">Hapus</Text>
              </Pressable>
            </View>
          </Card>
        ))
      )}
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-canvas dark:bg-canvas-dark" edges={['top', 'left', 'right']}>
      <View className="flex-row items-center justify-between border-b border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => goBack(router, '/toko')}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="back" size={32} />
        </Pressable>
        <Text className="font-display text-[21px] text-ink dark:text-ink-dark">Manajemen Produk</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tambah Produk"
          onPress={() => router.push('/tanaman/tambah')}
          className="h-9 items-center justify-center rounded border border-ink bg-ink px-3 dark:border-leaf-dark dark:bg-leaf-dark"
        >
          <Text className="font-medium text-xs text-paper dark:text-canvas-dark">+ Produk</Text>
        </Pressable>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName={
          isTablet ? 'mx-auto w-full max-w-6xl gap-4 p-6 pb-10' : 'gap-3 p-4 pb-8'
        }
      >
        {error ? (
          <View className="flex-row items-center gap-2 rounded border border-rust/40 bg-paper p-3 dark:border-rust-dark/40 dark:bg-paper-dark">
            <Icon3D name="alert" size={20} />
            <Text className="flex-1 font-body text-xs text-rust dark:text-rust-dark">{error}</Text>
          </View>
        ) : null}

        {message ? (
          <View className="flex-row items-center gap-2 rounded border border-leaf/40 bg-paper p-3 dark:border-leaf-dark/40 dark:bg-paper-dark">
            <Icon3D name="check" size={20} />
            <Text className="flex-1 font-body text-xs text-leaf dark:text-leaf-dark">{message}</Text>
          </View>
        ) : null}

        {isTablet ? (
          <View className="flex-row items-start gap-5">
            <View className="flex-1">{productList}</View>
            <View style={{ width: isWideTablet ? 380 : 330 }}>{editPanel}</View>
          </View>
        ) : (
          <>
            {editingPlant ? editPanel : null}
            {productList}
          </>
        )}
      </ScrollView>
      <TokoBottomNav active="produk" />
    </SafeAreaView>
  );
}
