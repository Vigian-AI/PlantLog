import { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { goBack } from '../../../shared/lib/navigation';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { useThemeColors } from '../../../shared/theme/colors';
import { Badge, Button, Card, Icon3D } from '../../../shared/ui';
import { useAuth } from '../../auth';
import { compressImage, uploadMedia } from '../../media/services/media';
import { fetchPlantById, updatePlantPhotos } from '../../tanaman/services/catalog';
import type { Plant } from '../../tanaman/types';
import {
  createJournalEntry,
  deleteJournalEntry,
  listJournalEntries,
  updateJournalEntry,
} from '../services/journalService';
import type { JournalActivity, JournalEntry } from '../types';

const activityOptions: {
  value: JournalActivity;
  label: string;
}[] = [
  { value: 'perawatan', label: 'Perawatan' },
  { value: 'siram', label: 'Siram' },
  { value: 'pupuk', label: 'Pupuk' },
  { value: 'repotting', label: 'Repotting' },
  { value: 'panen', label: 'Siap Jual' },
  { value: 'stok', label: 'Cek Stok' },
];

const activityMeta: Record<JournalActivity, { label: string; tone: 'neutral' | 'moss' | 'rust' }> = {
  perawatan: { label: 'Perawatan', tone: 'moss' },
  siram: { label: 'Siram', tone: 'moss' },
  pupuk: { label: 'Pupuk', tone: 'moss' },
  repotting: { label: 'Repotting', tone: 'neutral' },
  panen: { label: 'Siap Jual', tone: 'moss' },
  stok: { label: 'Cek Stok', tone: 'rust' },
};

function formatJournalDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function JurnalDetailScreen() {
  const router = useRouter();
  const { tanamanId } = useLocalSearchParams<{ tanamanId: string }>();
  const plantId = tanamanId ?? '';
  const { isTablet, isWideTablet } = useResponsive();
  const { colors } = useThemeColors();
  const { session } = useAuth();
  const token = session?.access_token;

  const [plant, setPlant] = useState<Plant | null>(null);
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showMobileForm, setShowMobileForm] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [judul, setJudul] = useState('');
  const [catatan, setCatatan] = useState('');
  const [aktivitas, setAktivitas] = useState<JournalActivity>('perawatan');
  const [fotoUrl, setFotoUrl] = useState('');
  const [updateFotoTanaman, setUpdateFotoTanaman] = useState(true);

  const loadData = useCallback(async () => {
    if (!plantId) {
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [foundPlant, plantEntries] = await Promise.all([
        fetchPlantById(plantId),
        listJournalEntries({ tanamanId: plantId }),
      ]);
      setPlant(foundPlant);
      setEntries(plantEntries);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat detail jurnal tanaman.');
    } finally {
      setLoading(false);
    }
  }, [plantId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const photoHistory = useMemo(
    () => entries.filter((item) => Boolean(item.foto_url)),
    [entries],
  );

  const resetForm = () => {
    setEditingId(null);
    setJudul('');
    setCatatan('');
    setAktivitas('perawatan');
    setFotoUrl('');
    setUpdateFotoTanaman(true);
    setShowMobileForm(false);
  };

  const handlePickPhoto = async (useCamera: boolean) => {
    setError('');
    const permission = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Izin kamera atau galeri diperlukan untuk memperbarui foto tanaman.');
      return;
    }
    const result = useCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.75 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.75 });
    if (!result.canceled && result.assets?.[0]?.uri) {
      setFotoUrl(result.assets[0].uri);
    }
  };

  const handleSave = async () => {
    if (!judul.trim() || !catatan.trim()) {
      setError('Judul dan catatan perkembangan wajib diisi.');
      return;
    }
    setSubmitting(true);
    setError('');
    setMessage('');
    try {
      let resolvedFotoUrl = fotoUrl.trim();
      if (resolvedFotoUrl && !/^https?:\/\//i.test(resolvedFotoUrl)) {
        let picked;
        try {
          picked = await compressImage({ uri: resolvedFotoUrl });
        } catch {
          picked = {
            uri: resolvedFotoUrl,
            width: 0,
            height: 0,
            mimeType: 'image/jpeg',
            fileName: `jurnal-${Date.now()}.jpg`,
          };
        }
        const uploaded = await uploadMedia(picked, 'foto-jurnal');
        resolvedFotoUrl = uploaded.url;
      }

      const payload = {
        tanaman_id: plantId || undefined,
        nama_tanaman: plant?.nama_tanaman || undefined,
        judul: judul.trim(),
        catatan: catatan.trim(),
        aktivitas,
        foto_url: resolvedFotoUrl || undefined,
        update_foto_tanaman: Boolean(plantId && resolvedFotoUrl && updateFotoTanaman),
      };
      if (editingId) {
        await updateJournalEntry(editingId, payload, token);
        setMessage('Riwayat jurnal diperbarui.');
      } else {
        await createJournalEntry(payload, token);
        if (payload.update_foto_tanaman && plantId && resolvedFotoUrl) {
          const existingGallery = plant?.galeri_foto ?? [];
          updatePlantPhotos(plantId, [resolvedFotoUrl, ...existingGallery]);
        }
        setMessage(
          payload.update_foto_tanaman
            ? 'Riwayat dicatat dan foto utama produk diperbarui.'
            : 'Riwayat jurnal berhasil dicatat.',
        );
      }
      resetForm();
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan riwayat jurnal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (entry: JournalEntry) => {
    setEditingId(entry.id);
    setJudul(entry.judul);
    setCatatan(entry.catatan);
    setAktivitas(entry.aktivitas);
    setFotoUrl(entry.foto_url ?? '');
    setUpdateFotoTanaman(false);
    setShowMobileForm(true);
    setError('');
    setMessage('');
  };

  const handleDelete = async (id: string) => {
    setLoading(true);
    setError('');
    setMessage('');
    try {
      await deleteJournalEntry(id, token);
      if (editingId === id) {
        resetForm();
      }
      setMessage('Catatan jurnal dihapus.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus catatan jurnal.');
    } finally {
      setLoading(false);
    }
  };

  const formCard = (
    <Card className="gap-3">
      <View className="flex-row items-center justify-between">
        <View className="flex-1 gap-0.5">
          <Text className="font-bold text-sm text-ink">
            {editingId ? 'Edit Riwayat Jurnal' : 'Catat Perkembangan'}
          </Text>
          {plant ? (
            <Text className="font-mono text-[11px] text-moss">{plant.nama_tanaman}</Text>
          ) : null}
        </View>
        {editingId || !isTablet ? (
          <Pressable onPress={resetForm} className="rounded bg-canvas px-2.5 py-1">
            <Text className="font-mono text-[10px] text-rust">Tutup</Text>
          </Pressable>
        ) : null}
      </View>

      <TextInput
        value={judul}
        onChangeText={setJudul}
        placeholder="Judul perkembangan (mis. Daun baru tumbuh)"
        placeholderTextColor={colors.muted}
        className="h-10 rounded border border-border bg-canvas px-3 font-body text-sm text-ink"
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-1.5">
        {activityOptions.map((opt) => {
          const active = aktivitas === opt.value;
          return (
            <Pressable
              key={opt.value}
              onPress={() => setAktivitas(opt.value)}
              className={`rounded-full border px-3 py-1.5 ${
                active ? 'border-ink bg-ink' : 'border-border bg-canvas'
              }`}
            >
              <Text className={`font-mono text-[10px] ${active ? 'text-paper' : 'text-ink'}`}>
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <TextInput
        value={catatan}
        onChangeText={setCatatan}
        multiline
        placeholder="Tulis kondisi tanaman, perawatan, atau kesiapan jual..."
        placeholderTextColor={colors.muted}
        className="min-h-[80px] rounded border border-border bg-canvas p-3 font-body text-sm text-ink"
      />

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

      {fotoUrl ? (
        <View className="gap-2">
          <Image
            source={{ uri: fotoUrl }}
            className="h-36 w-full rounded border border-border"
            resizeMode="cover"
          />
          {plant && !editingId ? (
            <View className="flex-row items-center justify-between rounded border border-line bg-canvas px-3 py-2">
              <Text className="flex-1 pr-2 font-body text-xs text-ink">
                Perbarui foto utama {plant.nama_tanaman}
              </Text>
              <Switch
                value={updateFotoTanaman}
                onValueChange={setUpdateFotoTanaman}
                trackColor={{ false: colors.muted, true: colors.leaf }}
              />
            </View>
          ) : null}
          <Pressable onPress={() => setFotoUrl('')} className="self-end">
            <Text className="font-mono text-[10px] text-rust">Hapus Foto</Text>
          </Pressable>
        </View>
      ) : null}

      <Button
        title={editingId ? 'Perbarui Riwayat' : 'Simpan Riwayat'}
        icon="check"
        loading={submitting}
        onPress={() => void handleSave()}
      />
    </Card>
  );

  const historyList = (
    <View className="gap-3">
      {plant ? (
        <Card className="gap-3">
          <View className="flex-row items-center gap-3">
            <View
              className="items-center justify-center overflow-hidden rounded border border-line bg-canvas"
              style={{ width: 60, aspectRatio: 3 / 4 }}
            >
              {plant.foto_tanaman ? (
                <Image
                  source={{ uri: plant.foto_tanaman }}
                  className="h-full w-full"
                  resizeMode="cover"
                />
              ) : (
                <Icon3D name="plant" size={32} />
              )}
            </View>
            <View className="flex-1 gap-1">
              <Text className="font-display text-lg text-ink">{plant.nama_tanaman}</Text>
              <Text className="font-mono text-[10px] text-muted">
                {plant.kode_spesimen ? `PL · ${plant.kode_spesimen}` : 'SPESIMEN TOKO'} · STOK {plant.stok_pot}
              </Text>
              <Text className="font-body text-xs text-moss">
                {entries.length} catatan riwayat · {photoHistory.length} foto perkembangan
              </Text>
            </View>
          </View>

          {photoHistory.length > 0 ? (
            <View className="gap-1.5 border-t border-line pt-2.5">
              <Text className="font-mono text-[10px] uppercase text-muted">Riwayat Foto</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
                {photoHistory.map((item) => (
                  <View key={item.id} className="w-20 gap-1">
                    <Image
                      source={{ uri: item.foto_url }}
                      className="w-20 rounded border border-line"
                      style={{ aspectRatio: 3 / 4 }}
                      resizeMode="cover"
                    />
                    <Text className="font-mono text-[9px] text-muted" numberOfLines={1}>
                      {formatJournalDate(item.dicatat_pada)}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            </View>
          ) : null}
        </Card>
      ) : null}

      <View className="flex-row items-center justify-between px-1">
        <Text className="font-mono text-[11px] uppercase text-muted">
          Riwayat Perkembangan ({entries.length})
        </Text>
        {loading ? <Text className="font-mono text-[10px] text-moss">Memuat...</Text> : null}
      </View>

      {entries.length === 0 ? (
        <Card className="items-center gap-2 py-10">
          <Icon3D name="book" size={40} />
          <Text className="font-display text-base text-ink">Belum ada riwayat jurnal</Text>
          <Text className="text-center font-body text-xs text-muted">
            Catat perkembangan pertama untuk tanaman ini.
          </Text>
        </Card>
      ) : (
        entries.map((entry) => {
          const meta = activityMeta[entry.aktivitas] ?? activityMeta.perawatan;
          return (
            <Card key={entry.id} className="gap-2.5">
              <View className="flex-row items-start justify-between gap-2">
                <Text className="flex-1 font-bold text-sm text-ink">{entry.judul}</Text>
                <Badge tone={meta.tone}>{meta.label}</Badge>
              </View>

              <Text className="font-body text-xs leading-5 text-ink">{entry.catatan}</Text>

              {entry.foto_url ? (
                <Image
                  source={{ uri: entry.foto_url }}
                  className="h-44 w-full rounded border border-line"
                  resizeMode="cover"
                />
              ) : null}

              <View className="flex-row items-center justify-between border-t border-line pt-2">
                <Text className="font-mono text-[10px] text-muted">
                  {formatJournalDate(entry.dicatat_pada)}
                </Text>
                <View className="flex-row items-center gap-2">
                  <Pressable
                    onPress={() => handleEdit(entry)}
                    className="rounded border border-border bg-canvas px-2.5 py-1"
                  >
                    <Text className="font-medium text-xs text-ink">Edit</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void handleDelete(entry.id)}
                    className="rounded border border-rust/40 bg-canvas px-2.5 py-1"
                  >
                    <Text className="font-medium text-xs text-rust">Hapus</Text>
                  </Pressable>
                </View>
              </View>
            </Card>
          );
        })
      )}
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-canvas">
      <View className="flex-row items-center justify-between border-b border-line bg-paper px-4 py-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => goBack(router, '/jurnal')}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="back" size={32} />
        </Pressable>
        <Text className="flex-1 text-center font-display text-lg text-ink" numberOfLines={1}>
          {plant?.nama_tanaman ?? 'Detail Jurnal'}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Muat ulang"
          onPress={() => void loadData()}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="refresh" size={28} />
        </Pressable>
      </View>

      <View
        className={
          isTablet
            ? 'mx-auto min-h-0 w-full max-w-6xl flex-1 gap-4 px-6 pt-6'
            : 'min-h-0 flex-1'
        }
      >
        {error ? (
          <View className={isTablet ? 'flex-row items-center gap-2 rounded border border-rust/40 bg-paper p-3' : 'mx-4 mt-3 flex-row items-center gap-2 rounded border border-rust/40 bg-paper p-3'}>
            <Icon3D name="alert" size={20} />
            <Text className="flex-1 font-body text-xs text-rust">{error}</Text>
          </View>
        ) : null}

        {message ? (
          <View className={isTablet ? 'flex-row items-center gap-2 rounded border border-leaf/40 bg-paper p-3' : 'mx-4 mt-3 flex-row items-center gap-2 rounded border border-leaf/40 bg-paper p-3'}>
            <Icon3D name="check" size={20} />
            <Text className="flex-1 font-body text-xs text-leaf">{message}</Text>
          </View>
        ) : null}

        {isTablet ? (
          <View className="min-h-0 flex-1 flex-row gap-5">
            <ScrollView
              className="min-h-0 flex-1"
              contentContainerClassName="pb-10"
              showsVerticalScrollIndicator={false}
            >
              {historyList}
            </ScrollView>
            <View style={{ width: isWideTablet ? 380 : 330 }} className="min-h-0">
              <ScrollView
                className="min-h-0 flex-1"
                contentContainerClassName="pb-10"
                showsVerticalScrollIndicator={false}
              >
                {formCard}
              </ScrollView>
            </View>
          </View>
        ) : (
          <>
            <ScrollView
              className="min-h-0 flex-1"
              contentContainerClassName="gap-3 p-4 pb-6"
              showsVerticalScrollIndicator={false}
            >
              {historyList}
            </ScrollView>

            {showMobileForm ? (
              <View
                key="mobile-form-panel"
                className="border-t border-line bg-paper px-4 pt-3 pb-4 dark:border-line-dark dark:bg-paper-dark"
              >
                <ScrollView className="max-h-[420px]" showsVerticalScrollIndicator={false}>
                  {formCard}
                </ScrollView>
              </View>
            ) : (
              <View
                key="mobile-form-cta"
                className="border-t border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark"
              >
                <Button
                  title="Catat Perkembangan"
                  icon="book"
                  onPress={() => setShowMobileForm(true)}
                />
              </View>
            )}
          </>
        )}
      </View>
    </SafeAreaView>
  );
}
