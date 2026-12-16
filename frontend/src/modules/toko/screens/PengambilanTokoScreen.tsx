import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { goBack } from '../../../shared/lib/navigation';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { colors } from '../../../shared/theme/colors';
import { Button, Card, Icon3D } from '../../../shared/ui';
import { getStoreProfile, updateStoreProfile } from '../services/storeService';
import type { StoreProfile } from '../types';

export function PengambilanTokoScreen() {
  const router = useRouter();
  const { isTablet } = useResponsive();

  const [profile, setProfile] = useState<StoreProfile | null>(null);
  const [aktifAmbilSendiri, setAktifAmbilSendiri] = useState(true);
  const [catatanPickup, setCatatanPickup] = useState(
    'Tunjukkan kode pesanan saat mengambil tanaman di kasir.',
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await getStoreProfile();
      setProfile(data);
      setAktifAmbilSendiri(data.aktif_ambil_sendiri);
      setCatatanPickup(data.catatan_pickup ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat pengaturan pengambilan.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const updated = await updateStoreProfile({
        nama_toko: profile?.nama_toko ?? 'PlantLog Nursery',
        alamat_toko: profile?.alamat_toko ?? 'Jl. Cempaka No. 14',
        no_hp: profile?.no_hp ?? '0812-3456-7890',
        jam_buka: profile?.jam_buka ?? '08:00 - 17:00 WIB',
        rekening_bank: profile?.rekening_bank ?? '',
        qris_info: profile?.qris_info ?? '',
        aktif_ambil_sendiri: aktifAmbilSendiri,
        catatan_pickup: catatanPickup.trim(),
      });
      setProfile(updated);
      setMessage('Pengaturan pengambilan di toko berhasil disimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan pengambilan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="flex-row items-center justify-between border-b border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => goBack(router, '/toko')}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="back" size={32} />
        </Pressable>
        <Text className="font-display text-[21px] text-ink dark:text-ink-dark">Pengambilan di Toko</Text>
        <View className="h-9 w-9" />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName={
          isTablet ? 'mx-auto w-full max-w-2xl gap-4 p-6 pb-10' : 'gap-3 p-4 pb-8'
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

        <Card className="gap-3">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 pr-3">
              <Text className="font-bold text-base text-ink dark:text-ink-dark">Aktifkan Ambil Sendiri</Text>
              <Text className="font-body text-xs text-muted dark:text-muted-dark">
                Pembeli dapat mengambil tanaman langsung di toko tanpa ongkos kirim (batas jarak maksimal 25 km dari lokasi toko).
              </Text>
            </View>
            <Switch
              value={aktifAmbilSendiri}
              onValueChange={setAktifAmbilSendiri}
              trackColor={{ false: colors.muted, true: colors.leaf }}
            />
          </View>

          <View className="gap-1 border-t border-line pt-3 dark:border-line-dark">
            <Text className="font-mono text-xs uppercase text-muted dark:text-muted-dark">
              Instruksi Pengambilan di Toko
            </Text>
            <TextInput
              value={catatanPickup}
              onChangeText={setCatatanPickup}
              multiline
              placeholder="Contoh: Tunjukkan kode pesanan saat mengambil tanaman di kasir."
              placeholderTextColor={colors.muted}
              className="min-h-[84px] rounded border border-border bg-canvas p-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
            />
          </View>

          <Button
            title="Simpan Pengaturan Pengambilan"
            icon="check"
            loading={saving}
            onPress={() => void handleSave()}
          />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
