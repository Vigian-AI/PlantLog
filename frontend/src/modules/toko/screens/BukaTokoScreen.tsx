import { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { ApiError } from '../../../core/api/client';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { useThemeColors } from '../../../shared/theme/colors';
import { Badge, Button, Card, Input, Screen } from '../../../shared/ui';
import { AuthGuard, useAuth } from '../../auth';
import { createAlamat } from '../../auth/services/alamat';
import { openStore } from '../services/storeService';

export function BukaTokoScreen() {
  const { colors } = useThemeColors();
  const { isTablet } = useResponsive();
  const { session, profile, hasStore, activateStore, setAppMode, updateProfile } = useAuth();
  const token = session?.access_token;

  const personalPhone = profile?.no_hp?.trim() ?? '';
  const [namaToko, setNamaToko] = useState(
    profile?.nama ? `Kebun ${profile.nama}` : '',
  );
  const [alamatToko, setAlamatToko] = useState('');
  const [kota, setKota] = useState('');
  const [provinsi, setProvinsi] = useState('');
  const [kodePos, setKodePos] = useState('');
  const [noHp, setNoHp] = useState(personalPhone);
  const [jamBuka, setJamBuka] = useState('08:00 - 17:00 WIB');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const clearFieldError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  useEffect(() => {
    if (hasStore) {
      router.replace('/toko');
    }
  }, [hasStore]);

  useEffect(() => {
    if (personalPhone) {
      setNoHp(personalPhone);
    }
  }, [personalPhone]);

  const effectivePhone = personalPhone || noHp.trim();

  const handleOpenStore = async () => {
    const nextFieldErrors: Record<string, string> = {};
    if (!namaToko.trim()) nextFieldErrors.nama_toko = 'Nama toko wajib diisi.';
    if (!alamatToko.trim()) nextFieldErrors.alamat_toko = 'Alamat lengkap wajib diisi.';
    if (!kota.trim()) nextFieldErrors.kota = 'Kota / Kabupaten wajib diisi.';
    if (!provinsi.trim()) nextFieldErrors.provinsi = 'Provinsi wajib diisi.';
    if (!kodePos.trim()) nextFieldErrors.kode_pos = 'Kode pos wajib diisi.';
    if (!effectivePhone) nextFieldErrors.no_hp = 'Nomor HP / WhatsApp toko wajib diisi.';

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setError('Mohon lengkapi kolom wajib yang ditandai di bawah.');
      return;
    }
    setFieldErrors({});
    setSaving(true);
    setError('');
    try {
      const formattedStoreAddress = [
        alamatToko.trim(),
        kota.trim(),
        provinsi.trim(),
        kodePos.trim(),
      ]
        .filter(Boolean)
        .join(', ');
      await openStore(
        {
          nama_toko: namaToko.trim(),
          alamat_toko: formattedStoreAddress,
          no_hp: effectivePhone,
          jam_buka: jamBuka.trim() || '08:00 - 17:00 WIB',
          rekening_bank: '',
          qris_info: '',
          aktif_ambil_sendiri: true,
          catatan_pickup: 'Tunjukkan kode pesanan saat mengambil tanaman.',
        },
        token,
      );
      if (!personalPhone && profile) {
        try {
          await updateProfile({ nama: profile.nama, no_hp: effectivePhone });
        } catch {
          // Abaikan bila sinkronisasi profil gagal saat jaringan bermasalah
        }
      }
      try {
        await createAlamat({
          label: namaToko.trim(),
          penerima: profile?.nama || namaToko.trim(),
          no_hp: effectivePhone,
          alamat_lengkap: alamatToko.trim(),
          kota: kota.trim(),
          provinsi: provinsi.trim(),
          kode_pos: kodePos.trim() || null,
          is_toko: true,
        });
      } catch {
        // Alamat asal pengiriman tetap bisa diatur ulang dari Pengaturan Alamat Toko
      }
      await activateStore();
      await setAppMode('toko');
      router.replace('/toko');
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        setFieldErrors(err.fields);
      }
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
        onChangeText={(v) => {
          setNamaToko(v);
          clearFieldError('nama_toko');
        }}
        error={fieldErrors.nama_toko}
        required
      />
      <Input
        label="Alamat Kebun / Toko"
        placeholder="Jl. Mawar No. 12, Bogor"
        value={alamatToko}
        onChangeText={(v) => {
          setAlamatToko(v);
          clearFieldError('alamat_toko');
        }}
        error={fieldErrors.alamat_toko}
        multiline
        required
      />
      <View className="flex-row gap-3">
        <Input
          label="Kota / Kabupaten"
          placeholder="Kota Bogor"
          value={kota}
          onChangeText={(v) => {
            setKota(v);
            clearFieldError('kota');
          }}
          error={fieldErrors.kota}
          required
          containerClassName="flex-1"
        />
        <Input
          label="Provinsi"
          placeholder="Jawa Barat"
          value={provinsi}
          onChangeText={(v) => {
            setProvinsi(v);
            clearFieldError('provinsi');
          }}
          error={fieldErrors.provinsi}
          required
          containerClassName="flex-1"
        />
      </View>
      <Input
        label="Kode Pos"
        placeholder="16111"
        keyboardType="number-pad"
        value={kodePos}
        onChangeText={(v) => {
          setKodePos(v);
          clearFieldError('kode_pos');
        }}
        error={fieldErrors.kode_pos}
        required
      />
      <Input
        label="Nomor HP / WhatsApp Toko"
        placeholder="081234567890"
        keyboardType="phone-pad"
        value={effectivePhone}
        onChangeText={(v) => {
          setNoHp(v);
          clearFieldError('no_hp');
        }}
        error={fieldErrors.no_hp}
        editable={!personalPhone}
        helperText={
          personalPhone
            ? 'Otomatis menggunakan nomor HP akun pribadi Anda.'
            : 'Nomor HP ini juga akan disimpan ke akun pribadi Anda.'
        }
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
        {hasStore ? (
          <Card elevated className="items-center gap-3 py-8">
            <Ionicons name="storefront" size={40} color={colors.leaf} />
            <Text className="font-display text-[20px] text-ink dark:text-ink-dark">
              Toko Anda Sudah Aktif
            </Text>
            <Text className="text-center font-body text-[13px] text-muted dark:text-muted-dark">
              Anda sudah terdaftar sebagai pemilik toko. Mengarahkan ke Dashboard Toko...
            </Text>
            <Button
              label="Buka Dashboard Toko"
              onPress={() => router.replace('/toko')}
            />
          </Card>
        ) : isTablet ? (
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
