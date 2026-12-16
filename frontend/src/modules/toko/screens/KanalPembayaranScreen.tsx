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

export function KanalPembayaranScreen() {
  const router = useRouter();
  const { isTablet } = useResponsive();

  const [profile, setProfile] = useState<StoreProfile | null>(null);
  const [rekeningBank, setRekeningBank] = useState('BCA 1234567890 a.n. PlantLog Nursery');
  const [qrisInfo, setQrisInfo] = useState('PlantLog Nursery QRIS');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await getStoreProfile();
      setProfile(data);
      setRekeningBank(data.rekening_bank ?? '');
      setQrisInfo(data.qris_info ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat kanal pembayaran.');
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
        rekening_bank: rekeningBank.trim(),
        qris_info: qrisInfo.trim(),
        aktif_ambil_sendiri: profile?.aktif_ambil_sendiri ?? true,
        catatan_pickup: profile?.catatan_pickup ?? '',
      });
      setProfile(updated);
      setMessage('Kanal pembayaran toko berhasil disimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kanal pembayaran.');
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
        <Text className="font-display text-[21px] text-ink dark:text-ink-dark">Kanal Pembayaran Toko</Text>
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
          <Text className="font-bold text-sm text-ink dark:text-ink-dark">Metode Pembayaran Aktif</Text>
          <View className="flex-row gap-2">
            {[
              { label: 'Tunai', icon: 'wallet' as const },
              { label: 'Transfer (TF)', icon: 'bank' as const },
              { label: 'QRIS', icon: 'qr' as const },
            ].map((m) => (
              <View
                key={m.label}
                className="flex-1 items-center gap-1 rounded border border-leaf/30 bg-leaf/5 py-3 dark:border-leaf-dark/30 dark:bg-leaf-dark/10"
              >
                <Icon3D name={m.icon} size={24} />
                <Text className="font-mono text-xs text-moss dark:text-moss-dark">{m.label}</Text>
              </View>
            ))}
          </View>

          <View className="gap-1 pt-1">
            <Text className="font-mono text-xs uppercase text-muted dark:text-muted-dark">
              Rekening Transfer Bank (TF)
            </Text>
            <TextInput
              value={rekeningBank}
              onChangeText={setRekeningBank}
              placeholder="Contoh: BCA 1234567890 a.n. PlantLog Nursery"
              placeholderTextColor={colors.muted}
              className="h-11 rounded border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
            />
          </View>

          <View className="gap-1">
            <Text className="font-mono text-xs uppercase text-muted dark:text-muted-dark">
              Nama Merchant / Info QRIS
            </Text>
            <TextInput
              value={qrisInfo}
              onChangeText={setQrisInfo}
              placeholder="Contoh: PlantLog Nursery QRIS"
              placeholderTextColor={colors.muted}
              className="h-11 rounded border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
            />
          </View>

          <Button
            title="Simpan Kanal Pembayaran"
            icon="check"
            loading={saving}
            onPress={() => void handleSave()}
          />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
