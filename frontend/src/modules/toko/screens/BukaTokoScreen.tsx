import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { useThemeColors } from '../../../shared/theme/colors';
import { Badge, Button, Card, Input, Screen } from '../../../shared/ui';
import { AuthGuard, useAuth } from '../../auth';
import { openStore } from '../services/storeService';

export function BukaTokoScreen() {
  const { colors } = useThemeColors();
  const { isTablet } = useResponsive();
  const { session, profile, activateStore, setAppMode } = useAuth();
  const token = session?.access_token;

  const [namaToko, setNamaToko] = useState(
    profile?.nama ? `Kebun ${profile.nama}` : '',
  );
  const [alamatToko, setAlamatToko] = useState('');
  const [noHp, setNoHp] = useState(profile?.no_hp ?? '');
  const [jamBuka, setJamBuka] = useState('08:00 - 17:00 WIB');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleOpenStore = async () => {
    if (!namaToko.trim() || !alamatToko.trim() || !noHp.trim()) {
      setError('Nama toko, alamat toko, dan nomor HP wajib diisi.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await openStore(
        {
          nama_toko: namaToko.trim(),
          alamat_toko: alamatToko.trim(),
          no_hp: noHp.trim(),
          jam_buka: jamBuka.trim() || '08:00 - 17:00 WIB',
          rekening_bank: '',
          qris_info: '',
          aktif_ambil_sendiri: true,
          catatan_pickup: 'Tunjukkan kode pesanan saat mengambil tanaman.',
        },
        token,
      );
      await activateStore();
      await setAppMode('toko');
      router.replace('/toko');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengaktifkan toko.');
    } finally {
      setSaving(false);
    }
  };

  const heroCard = (
    <View className="relative overflow-hidden rounded-3xl border border-ink/10 bg-ink p-5 shadow-sm dark:border-border-dark dark:bg-paper-dark">
      <View
        pointerEvents="none"
        className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-leaf/25"
      />
      <View className="flex-row items-center gap-3">
        <View className="h-12 w-12 items-center justify-center rounded-2xl bg-paper/15">
          <Ionicons name="storefront-outline" size={24} color="#FBF7EC" />
        </View>
        <View className="flex-1 gap-1">
          <Badge
            tone="primary"
            className="border-paper/20 bg-paper/15"
            textClassName="text-paper"
          >
            BUKA TOKO GRATIS
          </Badge>
          <Text className="font-display text-[20px] text-paper">
            Mulai Jual Tanaman Anda
          </Text>
        </View>
      </View>
      <Text className="mt-3 font-body text-[13px] leading-5 text-paper/80">
        Satu akun PlantLog bisa membeli dari toko lain sekaligus mengelola toko Anda sendiri. Pesanan dari toko Anda akan otomatis terpisah dari belanjaan pribadi.
      </Text>
    </View>
  );

  const formCard = (
    <Card elevated className="gap-3.5">
      <Text className="font-display text-[18px] text-ink dark:text-ink-dark">
        Identitas Toko Baru
      </Text>

      {error ? (
        <View className="flex-row items-center gap-2 rounded-xl border border-danger/40 bg-danger/10 px-3 py-2.5">
          <Ionicons name="alert-circle-outline" size={17} color={colors.danger} />
          <Text className="flex-1 font-body text-[13px] text-danger">{error}</Text>
        </View>
      ) : null}

      <Input
        label="Nama Toko"
        placeholder="Contoh: Kebun Hijau Cempaka"
        value={namaToko}
        onChangeText={setNamaToko}
        required
      />
      <Input
        label="Alamat Kebun / Toko"
        placeholder="Jl. Mawar No. 12, Bogor"
        value={alamatToko}
        onChangeText={setAlamatToko}
        multiline
        required
      />
      <Input
        label="Nomor HP / WhatsApp Toko"
        placeholder="081234567890"
        keyboardType="phone-pad"
        value={noHp}
        onChangeText={setNoHp}
        required
      />
      <Input
        label="Jam Operasional"
        placeholder="08:00 - 17:00 WIB"
        value={jamBuka}
        onChangeText={setJamBuka}
      />

      <Button
        label="Aktifkan Toko Sekarang"
        icon="checkmark-circle-outline"
        loading={saving}
        onPress={() => void handleOpenStore()}
        fullWidth
      />
    </Card>
  );

  return (
    <AuthGuard title="Buka Toko">
      <Screen
        title="Buka Toko"
        subtitle="JUAL & BELI DALAM SATU AKUN"
        showBack
        scroll
        keyboardAvoiding
      >
        {isTablet ? (
          <View className="flex-row items-start gap-5">
            <View className="flex-1">{heroCard}</View>
            <View className="flex-[1.3]">{formCard}</View>
          </View>
        ) : (
          <View className="gap-4">
            {heroCard}
            {formCard}
          </View>
        )}
      </Screen>
    </AuthGuard>
  );
}
