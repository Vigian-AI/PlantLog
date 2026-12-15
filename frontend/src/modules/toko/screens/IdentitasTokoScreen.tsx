import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { goBack } from '../../../shared/lib/navigation';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { colors } from '../../../shared/theme/colors';
import { Button, Card, Icon3D } from '../../../shared/ui';
import { getStoreProfile, updateStoreProfile } from '../services/storeService';
import type { StoreProfile } from '../types';

export function IdentitasTokoScreen() {
  const router = useRouter();
  const { isTablet } = useResponsive();

  const [profile, setProfile] = useState<StoreProfile | null>(null);
  const [namaToko, setNamaToko] = useState('PlantLog Nursery');
  const [noHp, setNoHp] = useState('0812-3456-7890');
  const [jamBuka, setJamBuka] = useState('08:00 - 17:00 WIB');
  const [alamatToko, setAlamatToko] = useState('Jl. Cempaka No. 14');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await getStoreProfile();
      setProfile(data);
      setNamaToko(data.nama_toko);
      setNoHp(data.no_hp);
      setJamBuka(data.jam_buka ?? '');
      setAlamatToko(data.alamat_toko);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat identitas toko.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async () => {
    if (!namaToko.trim() || !alamatToko.trim() || !noHp.trim()) {
      setError('Nama toko, alamat toko, dan nomor HP wajib diisi.');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const updated = await updateStoreProfile({
        nama_toko: namaToko.trim(),
        alamat_toko: alamatToko.trim(),
        no_hp: noHp.trim(),
        jam_buka: jamBuka.trim(),
        rekening_bank: profile?.rekening_bank ?? '',
        qris_info: profile?.qris_info ?? '',
        aktif_ambil_sendiri: profile?.aktif_ambil_sendiri ?? true,
        catatan_pickup: profile?.catatan_pickup ?? '',
      });
      setProfile(updated);
      setMessage('Identitas & lokasi toko berhasil disimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan identitas toko.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-canvas">
      <View className="flex-row items-center justify-between border-b border-line bg-paper px-4 py-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => goBack(router, '/toko')}
          className="h-9 w-9 items-center justify-center"
        >
          <Icon3D name="back" size={32} />
        </Pressable>
        <Text className="font-display text-lg text-ink">Identitas & Lokasi Toko</Text>
        <View className="h-9 w-9" />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName={
          isTablet ? 'mx-auto w-full max-w-2xl gap-4 p-6 pb-10' : 'gap-3 p-4 pb-8'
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

        <Card className="gap-3">
          <View className="gap-1">
            <Text className="font-mono text-xs uppercase text-muted">Nama Toko</Text>
            <TextInput
              value={namaToko}
              onChangeText={setNamaToko}
              placeholder="Nama toko / nursery"
              placeholderTextColor={colors.muted}
              className="h-11 rounded border border-border bg-canvas px-3 font-body text-sm text-ink"
            />
          </View>

          <View className="gap-1">
            <Text className="font-mono text-xs uppercase text-muted">Nomor HP / WhatsApp</Text>
            <TextInput
              value={noHp}
              onChangeText={setNoHp}
              keyboardType="phone-pad"
              placeholder="0812-3456-7890"
              placeholderTextColor={colors.muted}
              className="h-11 rounded border border-border bg-canvas px-3 font-body text-sm text-ink"
            />
          </View>

          <View className="gap-1">
            <Text className="font-mono text-xs uppercase text-muted">Jam Operasional</Text>
            <TextInput
              value={jamBuka}
              onChangeText={setJamBuka}
              placeholder="08:00 - 17:00 WIB"
              placeholderTextColor={colors.muted}
              className="h-11 rounded border border-border bg-canvas px-3 font-body text-sm text-ink"
            />
          </View>

          <View className="gap-1">
            <Text className="font-mono text-xs uppercase text-muted">Alamat Toko</Text>
            <TextInput
              value={alamatToko}
              onChangeText={setAlamatToko}
              multiline
              placeholder="Alamat lengkap toko (titik pengambilan & asal kirim)"
              placeholderTextColor={colors.muted}
              className="min-h-[80px] rounded border border-border bg-canvas p-3 font-body text-sm text-ink"
            />
          </View>

          <Button
            title="Simpan Identitas Toko"
            icon="check"
            loading={saving}
            onPress={() => void handleSave()}
          />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
