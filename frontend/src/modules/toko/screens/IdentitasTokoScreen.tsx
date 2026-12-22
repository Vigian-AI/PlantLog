import { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getApiUrl } from '../../../core/api/client';
import { goBack } from '../../../shared/lib/navigation';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { useThemeColors } from '../../../shared/theme/colors';
import { Button, Card, Icon3D } from '../../../shared/ui';
import { useAuth } from '../../auth';
import { compressImage, pickImageFromGallery, uploadMedia } from '../../media';
import { getMyStoreProfile, updateStoreProfile } from '../services/storeService';
import type { StoreProfile } from '../types';

export function IdentitasTokoScreen() {
  const router = useRouter();
  const { isTablet } = useResponsive();
  const { colors } = useThemeColors();
  const { profile: authProfile, session, user, updateProfile } = useAuth();
  const userId = user?.id;
  const accessToken = session?.access_token;

  const personalPhone = authProfile?.no_hp?.trim() ?? '';
  const [profile, setProfile] = useState<StoreProfile | null>(null);
  const [namaToko, setNamaToko] = useState('');
  const [fotoToko, setFotoToko] = useState('');
  const [noHp, setNoHp] = useState(personalPhone);
  const [jamBuka, setJamBuka] = useState('');
  const [alamatToko, setAlamatToko] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    if (!userId || (getApiUrl() && !accessToken)) {
      return;
    }
    setError('');
    try {
      const data = await getMyStoreProfile(accessToken, userId);
      if (!data) {
        setProfile(null);
        setError('Profil toko Anda belum ditemukan. Silakan aktifkan toko terlebih dahulu.');
        return;
      }
      setProfile(data);
      setNamaToko(data.nama_toko);
      setFotoToko(data.foto_toko ?? '');
      setNoHp(personalPhone || data.no_hp);
      setJamBuka(data.jam_buka ?? '');
      setAlamatToko(data.alamat_toko);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat identitas toko.');
    }
  }, [accessToken, personalPhone, userId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const effectivePhone = personalPhone || noHp.trim();

  const handleUploadStorePhoto = async () => {
    setError('');
    setMessage('');
    setUploadingPhoto(true);
    try {
      const picked = await pickImageFromGallery({ aspect: [1, 1], allowsEditing: true });
      if (!picked) {
        return;
      }
      const compressed = await compressImage(picked, { maxWidth: 600, compressQuality: 0.8 });
      const uploaded = await uploadMedia(compressed, 'foto-tanaman');
      setFotoToko(uploaded.url);
      setMessage('Foto profil toko siap disimpan. Tekan Simpan Identitas Toko.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah foto profil toko.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSave = async () => {
    if (!namaToko.trim() || !alamatToko.trim() || !effectivePhone) {
      setError('Nama toko, alamat toko, dan nomor HP wajib diisi.');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const updated = await updateStoreProfile(
        {
          nama_toko: namaToko.trim(),
          foto_toko: fotoToko.trim() || undefined,
          alamat_toko: alamatToko.trim(),
          no_hp: effectivePhone,
          jam_buka: jamBuka.trim(),
          rekening_bank: profile?.rekening_bank ?? '',
          qris_info: profile?.qris_info ?? '',
          aktif_ambil_sendiri: profile?.aktif_ambil_sendiri ?? true,
          catatan_pickup: profile?.catatan_pickup ?? '',
        },
        session?.access_token,
      );
      if (!personalPhone && authProfile) {
        try {
          await updateProfile({ nama: authProfile.nama, no_hp: effectivePhone });
        } catch {
          // Abaikan bila sinkronisasi nomor HP pribadi gagal
        }
      }
      setProfile(updated);
      setMessage('Identitas & lokasi toko berhasil disimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan identitas toko.');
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
        <Text className="font-display text-[21px] text-ink dark:text-ink-dark">Identitas & Lokasi Toko</Text>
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
          <View className="flex-row items-center gap-3">
            <View className="h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-border bg-canvas dark:border-border-dark dark:bg-canvas-dark">
              {fotoToko ? (
                <Image
                  source={{ uri: fotoToko }}
                  style={{ width: 64, height: 64 }}
                  resizeMode="cover"
                />
              ) : (
                <Icon3D name="store" size={28} />
              )}
            </View>
            <View className="flex-1 gap-1.5">
              <Text className="font-mono text-xs uppercase text-muted dark:text-muted-dark">
                Foto Profil Toko
              </Text>
              <Button
                title={uploadingPhoto ? 'Mengunggah...' : 'Pilih Foto Toko'}
                icon="camera"
                variant="secondary"
                loading={uploadingPhoto}
                onPress={() => void handleUploadStorePhoto()}
              />
            </View>
          </View>

          <View className="gap-1">
            <Text className="font-mono text-xs uppercase text-muted dark:text-muted-dark">Nama Toko</Text>
            <TextInput
              value={namaToko}
              onChangeText={setNamaToko}
              placeholder="Nama toko / nursery"
              placeholderTextColor={colors.muted}
              className="h-11 rounded border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
            />
          </View>

          <View className="gap-1">
            <Text className="font-mono text-xs uppercase text-muted dark:text-muted-dark">Nomor HP / WhatsApp</Text>
            <TextInput
              value={effectivePhone}
              onChangeText={setNoHp}
              editable={!personalPhone}
              keyboardType="phone-pad"
              placeholder="0812-3456-7890"
              placeholderTextColor={colors.muted}
              className="h-11 rounded border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
            />
            <Text className="font-body text-[11px] text-muted dark:text-muted-dark">
              {personalPhone
                ? 'Terhubung otomatis dengan nomor HP akun pribadi Anda.'
                : 'Nomor HP ini juga akan disimpan ke akun pribadi Anda.'}
            </Text>
          </View>

          <View className="gap-1">
            <Text className="font-mono text-xs uppercase text-muted dark:text-muted-dark">Jam Operasional</Text>
            <TextInput
              value={jamBuka}
              onChangeText={setJamBuka}
              placeholder="08:00 - 17:00 WIB"
              placeholderTextColor={colors.muted}
              className="h-11 rounded border border-border bg-canvas px-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
            />
          </View>

          <View className="gap-1">
            <Text className="font-mono text-xs uppercase text-muted dark:text-muted-dark">Alamat Toko</Text>
            <TextInput
              value={alamatToko}
              onChangeText={setAlamatToko}
              multiline
              placeholder="Alamat lengkap toko (titik pengambilan & asal kirim)"
              placeholderTextColor={colors.muted}
              className="min-h-[80px] rounded border border-border bg-canvas p-3 font-body text-sm text-ink dark:border-border-dark dark:bg-canvas-dark dark:text-ink-dark"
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
