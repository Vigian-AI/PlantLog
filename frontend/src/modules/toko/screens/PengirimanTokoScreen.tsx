import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getApiUrl } from '../../../core/api/client';
import { goBack } from '../../../shared/lib/navigation';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { colors } from '../../../shared/theme/colors';
import { Button, Card, Icon3D } from '../../../shared/ui';
import { useAuth } from '../../auth';
import { getMyStoreProfile, getStoreProfile, updateStoreProfile } from '../services/storeService';
import type { StoreProfile } from '../types';

const courierChoices = [
  { key: 'jne', label: 'JNE Reguler / YES', desc: 'Pengiriman nasional terluas' },
  { key: 'sicepat', label: 'SiCepat REG / BEST', desc: 'Cepat untuk tanaman pot' },
  { key: 'jnt', label: 'J&T Express EZ', desc: 'Pickup harian setiap sore' },
  { key: 'gosend', label: 'Instan / Same Day', desc: 'Khusus dalam kota' },
];

const packingChoices = [
  { key: 'standar', label: 'Packing Standar', desc: 'Kertas & pelindung daun (Rp 0)' },
  { key: 'kardus', label: 'Kardus Tebal', desc: 'Lapisan kardus ganda (+Rp 10.000)' },
  { key: 'kayu', label: 'Packing Kayu', desc: 'Rangka kayu aman untuk spesimen (+Rp 25.000)' },
];

export function PengirimanTokoScreen() {
  const router = useRouter();
  const { session, user } = useAuth();
  const { isTablet } = useResponsive();
  const token = session?.access_token;
  const userId = user?.id;

  const [profile, setProfile] = useState<StoreProfile | null>(null);
  const [kurirAktif, setKurirAktif] = useState<string[]>(['jne', 'sicepat', 'jnt']);
  const [packingAktif, setPackingAktif] = useState<string[]>(['standar', 'kardus', 'kayu']);
  const [estimasiProses, setEstimasiProses] = useState('1-2 hari kerja');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    if (getApiUrl() && !token) {
      return;
    }
    setError('');
    try {
      const data = getApiUrl()
        ? await getMyStoreProfile(token, userId)
        : await getStoreProfile(token);
      if (!data) {
        setProfile(null);
        setError('Profil toko Anda belum ditemukan. Silakan aktifkan toko terlebih dahulu.');
        return;
      }
      setProfile(data);
      if (data.kurir_aktif && data.kurir_aktif.length > 0) {
        setKurirAktif(data.kurir_aktif);
      }
      if (data.packing_aktif && data.packing_aktif.length > 0) {
        setPackingAktif(data.packing_aktif);
      }
      if (data.estimasi_proses) {
        setEstimasiProses(data.estimasi_proses);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat pengaturan pengiriman.');
    }
  }, [token, userId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const toggleItem = (list: string[], setList: (next: string[]) => void, key: string) => {
    if (list.includes(key)) {
      if (list.length <= 1) return;
      setList(list.filter((item) => item !== key));
    } else {
      setList([...list, key]);
    }
  };

  const handleSave = async () => {
    if (!profile) {
      setError('Profil toko belum termuat. Silakan muat ulang terlebih dahulu.');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const updated = await updateStoreProfile(
        {
          nama_toko: profile.nama_toko,
          alamat_toko: profile.alamat_toko,
          no_hp: profile.no_hp,
          jam_buka: profile.jam_buka ?? '08:00 - 17:00 WIB',
          rekening_bank: profile.rekening_bank ?? '',
          qris_info: profile.qris_info ?? '',
          aktif_ambil_sendiri: profile.aktif_ambil_sendiri ?? true,
          catatan_pickup: profile.catatan_pickup ?? '',
          kurir_aktif: kurirAktif,
          packing_aktif: packingAktif,
          estimasi_proses: estimasiProses.trim() || '1-2 hari kerja',
        },
        token,
      );
      setProfile(updated);
      setMessage('Pengaturan pengiriman toko berhasil disimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan pengiriman.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-canvas dark:bg-canvas-dark" edges={['top', 'left', 'right']}>
      <View className="mx-auto w-full max-w-4xl flex-row items-center justify-between border-b border-line bg-paper px-4 py-3 dark:border-line-dark dark:bg-paper-dark">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => goBack(router, '/toko')}
          className="h-10 w-10 items-center justify-center rounded-full border border-line bg-canvas dark:border-line-dark dark:bg-canvas-dark"
        >
          <Icon3D name="back" size={24} />
        </Pressable>
        <Text className="font-display text-lg text-ink dark:text-ink-dark">
          Pengaturan Pengiriman
        </Text>
        <View className="w-10" />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName={
          isTablet ? 'mx-auto w-full max-w-3xl gap-4 p-6 pb-10' : 'gap-3 p-4 pb-8'
        }
      >
        {error ? (
          <View className="flex-row items-center gap-2 rounded-xl border border-rust/40 bg-paper p-3">
            <Icon3D name="alert" size={20} />
            <Text className="flex-1 font-body text-xs text-rust">{error}</Text>
          </View>
        ) : null}
        {message ? (
          <View className="flex-row items-center gap-2 rounded-xl border border-leaf/40 bg-paper p-3">
            <Icon3D name="check" size={20} />
            <Text className="flex-1 font-body text-xs text-leaf">{message}</Text>
          </View>
        ) : null}

        <Card className="gap-3 rounded-2xl">
          <View className="flex-row items-center gap-2">
            <Icon3D name="truck" size={24} />
            <Text className="font-display text-base text-ink dark:text-ink-dark">
              Layanan Kurir Aktif
            </Text>
          </View>
          {courierChoices.map((c) => {
            const active = kurirAktif.includes(c.key);
            return (
              <Pressable
                key={c.key}
                onPress={() => toggleItem(kurirAktif, setKurirAktif, c.key)}
                className={`flex-row items-center justify-between rounded-xl border p-3 ${
                  active
                    ? 'border-leaf bg-leaf/10 dark:border-leaf-dark'
                    : 'border-line bg-canvas dark:border-line-dark dark:bg-canvas-dark'
                }`}
              >
                <View className="flex-1 pr-3">
                  <Text className="font-bold text-sm text-ink dark:text-ink-dark">{c.label}</Text>
                  <Text className="font-body text-xs text-muted dark:text-muted-dark">{c.desc}</Text>
                </View>
                <View
                  className={`h-6 w-6 items-center justify-center rounded-md border ${
                    active ? 'border-ink bg-ink dark:border-leaf-dark dark:bg-leaf-dark' : 'border-border bg-paper'
                  }`}
                >
                  {active ? <Text className="font-bold text-xs text-paper">✓</Text> : null}
                </View>
              </Pressable>
            );
          })}
        </Card>

        <Card className="gap-3 rounded-2xl">
          <View className="flex-row items-center gap-2">
            <Icon3D name="box" size={24} />
            <Text className="font-display text-base text-ink dark:text-ink-dark">
              Opsi Packing yang Disediakan
            </Text>
          </View>
          {packingChoices.map((p) => {
            const active = packingAktif.includes(p.key);
            return (
              <Pressable
                key={p.key}
                onPress={() => toggleItem(packingAktif, setPackingAktif, p.key)}
                className={`flex-row items-center justify-between rounded-xl border p-3 ${
                  active
                    ? 'border-leaf bg-leaf/10 dark:border-leaf-dark'
                    : 'border-line bg-canvas dark:border-line-dark dark:bg-canvas-dark'
                }`}
              >
                <View className="flex-1 pr-3">
                  <Text className="font-bold text-sm text-ink dark:text-ink-dark">{p.label}</Text>
                  <Text className="font-body text-xs text-muted dark:text-muted-dark">{p.desc}</Text>
                </View>
                <View
                  className={`h-6 w-6 items-center justify-center rounded-md border ${
                    active ? 'border-ink bg-ink dark:border-leaf-dark dark:bg-leaf-dark' : 'border-border bg-paper'
                  }`}
                >
                  {active ? <Text className="font-bold text-xs text-paper">✓</Text> : null}
                </View>
              </Pressable>
            );
          })}
        </Card>

        <Card className="gap-2.5 rounded-2xl">
          <Text className="font-display text-base text-ink dark:text-ink-dark">
            Estimasi Waktu Pengemasan
          </Text>
          <TextInput
            value={estimasiProses}
            onChangeText={setEstimasiProses}
            placeholder="Contoh: 1-2 hari kerja"
            placeholderTextColor={colors.muted}
            className="h-11 rounded-xl border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
          />
          <Button
            title={saving ? 'Menyimpan...' : 'Simpan Pengaturan Pengiriman'}
            icon="check"
            disabled={saving}
            onPress={() => void handleSave()}
          />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
