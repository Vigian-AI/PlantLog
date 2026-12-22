import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Alert, Image, Platform, Pressable, Text, View } from 'react-native';
import { ApiError } from '../../../core/api';
import { cn, initials } from '../../../shared/lib';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { useThemeColors } from '../../../shared/theme/colors';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Icon3D,
  Input,
  Screen,
  SkeletonCard,
} from '../../../shared/ui';
import { BuyerBottomNav } from '../../tanaman/components/BuyerBottomNav';
import { compressImage, pickImageFromGallery, uploadMedia } from '../../media';
import { useAuth } from '../hooks/AuthProvider';
import { useAlamatList } from '../hooks/useAlamat';
import { getMyStoreProfile, updateStoreProfile } from '../../toko/services/storeService';

type ThemeOption = 'system' | 'light' | 'dark';

const themeOptions: {
  value: ThemeOption;
  label: string;
  icon: 'phone-portrait-outline' | 'sunny-outline' | 'moon-outline';
}[] = [
  { value: 'system', label: 'Sistem', icon: 'phone-portrait-outline' },
  { value: 'light', label: 'Terang', icon: 'sunny-outline' },
  { value: 'dark', label: 'Gelap', icon: 'moon-outline' },
];

export function ProfileScreen() {
  const {
    isAuthenticated,
    isLoading,
    isProfileLoading,
    isSeller,
    hasStore,
    profile,
    profileError,
    user,
    updateProfile,
    refreshProfile,
    signOut,
  } = useAuth();
  const alamatQuery = useAlamatList();
  const { isTablet } = useResponsive();
  const { colors, setColorScheme } = useThemeColors();

  const [selectedTheme, setSelectedTheme] = useState<ThemeOption>('system');
  const [draftNama, setDraftNama] = useState<string | null>(null);
  const [draftNoHp, setDraftNoHp] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const handleUploadProfilePhoto = async () => {
    setFieldErrors({});
    setSaveNotice(null);
    setUploadingPhoto(true);
    try {
      const picked = await pickImageFromGallery({ aspect: [1, 1], allowsEditing: true });
      if (!picked) {
        return;
      }
      const compressed = await compressImage(picked, { maxWidth: 600, compressQuality: 0.8 });
      const uploaded = await uploadMedia(compressed, 'foto-tanaman');
      const nama = (draftNama ?? profile?.nama ?? user?.email?.split('@')[0] ?? 'Pengguna').trim();
      const noHp = (draftNoHp ?? profile?.no_hp ?? '').trim();
      await updateProfile({
        nama,
        no_hp: noHp || null,
        foto_profil: uploaded.url,
      });
      setSaveNotice('Foto profil berhasil diperbarui.');
    } catch (err) {
      setFieldErrors({
        general: err instanceof Error ? err.message : 'Gagal mengunggah foto profil.',
      });
    } finally {
      setUploadingPhoto(false);
    }
  };
  const [saveError, setSaveError] = useState<string | null>(null);

  const nama = draftNama ?? profile?.nama ?? '';
  const noHp = draftNoHp ?? profile?.no_hp ?? '';
  const alamatCount = alamatQuery.data?.length ?? 0;

  const handleSelectTheme = (option: ThemeOption) => {
    setSelectedTheme(option);
    setColorScheme(option);
  };

  const handleSaveProfile = async () => {
    setSaveNotice(null);
    setSaveError(null);
    setFieldErrors({});

    if (!nama.trim()) {
      setFieldErrors({ nama: 'Nama wajib diisi.' });
      return;
    }

    setSaving(true);
    try {
      const nextPhone = noHp.trim() ? noHp.trim() : null;
      await updateProfile({
        nama: nama.trim(),
        no_hp: nextPhone,
      });
      if (hasStore && nextPhone) {
        try {
          const myStore = await getMyStoreProfile(undefined, user?.id);
          if (myStore && myStore.no_hp !== nextPhone) {
            await updateStoreProfile({
              nama_toko: myStore.nama_toko,
              alamat_toko: myStore.alamat_toko,
              no_hp: nextPhone,
              jam_buka: myStore.jam_buka ?? '',
              rekening_bank: myStore.rekening_bank ?? '',
              qris_info: myStore.qris_info ?? '',
              aktif_ambil_sendiri: myStore.aktif_ambil_sendiri,
              catatan_pickup: myStore.catatan_pickup ?? '',
            });
          }
        } catch {
          // Abaikan bila sinkronisasi ke profil toko gagal
        }
      }
      setDraftNama(null);
      setDraftNoHp(null);
      setSaveNotice('Profil berhasil diperbarui.');
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        setFieldErrors(err.fields);
      }
      setSaveError(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    const performLogout = async () => {
      setLoggingOut(true);
      try {
        await signOut();
      } finally {
        setLoggingOut(false);
      }
    };

    if (Platform.OS === 'web') {
      if (typeof window === 'undefined' || window.confirm('Apakah Anda yakin ingin keluar dari sesi PlantLog?')) {
        void performLogout();
      }
      return;
    }

    Alert.alert('Keluar Akun', 'Apakah Anda yakin ingin keluar dari sesi PlantLog?', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Keluar', style: 'destructive', onPress: () => void performLogout() },
    ]);
  };

  const themeSelectorCard = (
    <Card elevated className="gap-3">
      <View className="flex-row items-center gap-2.5">
        <View className="h-9 w-9 items-center justify-center rounded-xl bg-canvas dark:bg-canvas-dark">
          <Ionicons name="contrast-outline" size={18} color={colors.leaf} />
        </View>
        <View className="flex-1">
          <Text className="font-display text-[17px] text-ink dark:text-ink-dark">
            Tampilan Aplikasi
          </Text>
          <Text className="font-body text-[12px] text-muted dark:text-muted-dark">
            Pilih tema nyaman untuk mata Anda
          </Text>
        </View>
      </View>

      <View className="flex-row gap-2">
        {themeOptions.map((option) => {
          const active = selectedTheme === option.value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => handleSelectTheme(option.value)}
              className={cn(
                'min-h-11 flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border px-2',
                active
                  ? 'border-ink bg-ink dark:border-leaf-dark dark:bg-leaf-dark'
                  : 'border-border bg-canvas/70 dark:border-border-dark dark:bg-canvas-dark',
              )}
            >
              <Ionicons
                name={option.icon}
                size={15}
                color={active ? colors.canvas : colors.moss}
              />
              <Text
                className={cn(
                  'font-mono text-[11px]',
                  active
                    ? 'text-canvas dark:text-canvas-dark'
                    : 'text-moss dark:text-moss-dark',
                )}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );

  if (isLoading) {
    return (
      <Screen
        title="Profil"
        subtitle="AKUN & PENGATURAN"
        showBack
        scroll
        edges={['top', 'left', 'right']}
        bottomSlot={<BuyerBottomNav active="profil" />}
      >
        <View className="gap-3">
          <SkeletonCard />
          <SkeletonCard />
        </View>
      </Screen>
    );
  }

  if (!isAuthenticated) {
    const authPromptCard = (
      <Card elevated className={isTablet ? 'flex-1' : undefined}>
        <EmptyState
          icon="person-circle-outline"
          title="Belum masuk akun"
          description="Masuk atau buat akun PlantLog untuk mengelola profil, buku alamat, dan transaksi tanaman hias."
          className="py-6"
        />
        <View className="flex-row gap-2.5">
          <Button
            label="Masuk"
            onPress={() => router.push('/(auth)/login')}
            className="flex-1"
          />
          <Button
            label="Daftar"
            variant="secondary"
            onPress={() => router.push('/(auth)/register')}
            className="flex-1"
          />
        </View>
      </Card>
    );

    return (
      <Screen
        title="Profil"
        subtitle="AKUN & PENGATURAN"
        showBack
        scroll
        edges={['top', 'left', 'right']}
        bottomSlot={<BuyerBottomNav active="profil" />}
      >
        {isTablet ? (
          <View className="mx-auto w-full max-w-4xl flex-row items-start gap-5">
            {authPromptCard}
            <View className="flex-1">{themeSelectorCard}</View>
          </View>
        ) : (
          <View className="gap-4">
            {authPromptCard}
            {themeSelectorCard}
          </View>
        )}
      </Screen>
    );
  }

  const heroCard = (
    <View className="relative overflow-hidden rounded-3xl border border-ink/10 bg-ink p-5 shadow-sm dark:border-border-dark dark:bg-paper-dark">
          <View
            pointerEvents="none"
            className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-leaf/25"
          />
          <View className="flex-row items-center gap-4">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ubah foto profil"
              disabled={uploadingPhoto}
              onPress={() => void handleUploadProfilePhoto()}
              className="relative h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-paper/25 bg-leaf/45 active:opacity-80"
            >
              {profile?.foto_profil ? (
                <Image
                  source={{ uri: profile.foto_profil }}
                  style={{ width: 64, height: 64 }}
                  resizeMode="cover"
                />
              ) : (
                <Text className="font-display text-[22px] text-paper">
                  {initials(profile?.nama ?? user?.email ?? 'PL')}
                </Text>
              )}
              <View className="absolute bottom-0 right-0 rounded-tl-lg bg-ink/80 px-1.5 py-0.5">
                <Ionicons
                  name={uploadingPhoto ? 'hourglass-outline' : 'camera'}
                  size={12}
                  color="#FBF7EC"
                />
              </View>
            </Pressable>
            <View className="flex-1 gap-1">
              <View className="flex-row items-center gap-2">
                <Text
                  numberOfLines={1}
                  className="flex-shrink font-display text-[20px] text-paper"
                >
                  {profile?.nama ?? 'Pengguna PlantLog'}
                </Text>
              </View>
              <Text numberOfLines={1} className="font-mono text-[11px] text-paper/70">
                {profile?.email ?? user?.email ?? '-'}
              </Text>
              <View className="mt-1 flex-row items-center gap-2">
                <Badge
                  tone={hasStore ? 'rust' : 'primary'}
                  className="border-paper/20 bg-paper/15"
                  textClassName="text-paper"
                >
                  {hasStore ? 'Pembeli · Toko Aktif' : 'Pembeli'}
                </Badge>
              </View>
            </View>
          </View>

          <View className="mt-4 flex-row gap-2.5 border-t border-paper/15 pt-4">
            <View className="flex-1 rounded-xl bg-paper/10 px-3 py-2.5">
              <Text className="font-mono text-[9px] uppercase tracking-wider text-paper/65">
                Buku Alamat
              </Text>
              <Text className="mt-0.5 font-display text-[17px] text-paper">
                {alamatCount} Tersimpan
              </Text>
            </View>
            <View className="flex-1 rounded-xl bg-paper/10 px-3 py-2.5">
              <Text className="font-mono text-[9px] uppercase tracking-wider text-paper/65">
                Status Akun
              </Text>
              <Text className="mt-0.5 font-display text-[17px] text-paper">
                {hasStore ? 'Toko Aktif' : 'Belum Buka Toko'}
              </Text>
            </View>
          </View>
        </View>
  );

  const profileErrorCard = profileError ? (
    <Card className="flex-row items-center justify-between gap-3 border-danger/40 bg-danger/10">
      <Text className="flex-1 font-body text-[13px] text-danger">{profileError}</Text>
      <Button
        label="Muat Ulang"
        size="sm"
        variant="secondary"
        loading={isProfileLoading}
        onPress={() => void refreshProfile()}
      />
    </Card>
  ) : null;

  const profileMenuItems = [
    {
      title: 'Buku Alamat',
      subtitle: 'Kelola alamat tujuan pengiriman tanaman',
      icon: 'location-outline' as const,
      iconColor: colors.leaf,
      iconBg: 'bg-primary-100 dark:bg-leaf-dark/20',
      route: '/profile/alamat',
    },
    ...(hasStore
      ? [
          {
            title: 'Dashboard Toko Saya',
            subtitle: 'Kelola produk, pesanan masuk, dompet & laporan',
            icon: 'storefront-outline' as const,
            iconColor: colors.rust,
            iconBg: 'bg-rust/15 dark:bg-rust-dark/20',
            route: '/toko',
          },
          {
            title: 'Pengaturan Alamat Toko',
            subtitle: 'Alamat asal pengiriman untuk hitung ongkir',
            icon: 'navigate-outline' as const,
            iconColor: colors.rust,
            iconBg: 'bg-rust/15 dark:bg-rust-dark/20',
            route: '/profile/toko',
          },
          {
            title: 'Unggah Foto (Media)',
            subtitle: 'Kamera, galeri, kompresi, & upload ke Storage',
            icon: 'camera-outline' as const,
            iconColor: colors.leaf,
            iconBg: 'bg-primary-100 dark:bg-leaf-dark/20',
            route: '/profile/media',
          },
        ]
      : [
          {
            title: 'Buka Toko Sekarang',
            subtitle: 'Mulai jual tanaman Anda sambil tetap bisa berbelanja',
            icon: 'storefront-outline' as const,
            iconColor: colors.rust,
            iconBg: 'bg-rust/15 dark:bg-rust-dark/20',
            route: '/toko/buka',
          },
        ]),
  ];

  const navigationMenuCard = (
    <Card elevated className="p-0">
      {profileMenuItems.map((item, idx) => (
        <Pressable
          key={item.route}
          accessibilityRole="button"
          onPress={() => router.push(item.route as never)}
          className={`min-h-[68px] flex-row items-center gap-3.5 px-4 py-3.5 active:opacity-75 ${
            idx > 0 ? 'border-t border-line dark:border-line-dark' : ''
          }`}
        >
          <View className={`h-11 w-11 shrink-0 items-center justify-center rounded-xl ${item.iconBg}`}>
            <Ionicons name={item.icon} size={20} color={item.iconColor} />
          </View>
          <View className="min-w-0 flex-1 gap-0.5">
            <Text className="font-bold text-[15px] text-ink dark:text-ink-dark">
              {item.title}
            </Text>
            <Text className="font-body text-[12px] text-muted dark:text-muted-dark">
              {item.subtitle}
            </Text>
          </View>
          <View className="shrink-0">
            <Icon3D name="arrowRight" size={18} />
          </View>
        </Pressable>
      ))}
    </Card>
  );

  const editProfileCard = (
    <Card elevated className="gap-3.5">
          <View className="flex-row items-center gap-2.5">
            <View className="h-9 w-9 items-center justify-center rounded-xl bg-canvas dark:bg-canvas-dark">
              <Ionicons name="person-outline" size={18} color={colors.leaf} />
            </View>
            <View>
              <Text className="font-display text-[17px] text-ink dark:text-ink-dark">
                Informasi Akun
              </Text>
              <Text className="font-body text-[12px] text-muted dark:text-muted-dark">
                Perbarui nama dan nomor kontak Anda
              </Text>
            </View>
          </View>

          {saveNotice ? (
            <View className="flex-row items-center gap-2 rounded-xl border border-success/40 bg-success/10 px-3 py-2.5">
              <Ionicons name="checkmark-circle-outline" size={17} color={colors.success} />
              <Text className="font-body text-[13px] text-success">{saveNotice}</Text>
            </View>
          ) : null}

          {saveError ? (
            <View className="flex-row items-center gap-2 rounded-xl border border-danger/40 bg-danger/10 px-3 py-2.5">
              <Ionicons name="alert-circle-outline" size={17} color={colors.danger} />
              <Text className="font-body text-[13px] text-danger">{saveError}</Text>
            </View>
          ) : null}

          <Input
            label="Nama Lengkap"
            leftIcon="person-outline"
            value={nama}
            onChangeText={setDraftNama}
            error={fieldErrors.nama}
            required
          />

          <Input
            label="Nomor HP"
            leftIcon="call-outline"
            placeholder="081234567890"
            keyboardType="phone-pad"
            value={noHp}
            onChangeText={setDraftNoHp}
            error={fieldErrors.no_hp}
            helperText="Digunakan untuk koordinasi pengiriman tanaman."
          />

          <Button
            label="Simpan Perubahan"
            icon="checkmark-outline"
            onPress={() => void handleSaveProfile()}
            loading={saving}
            fullWidth
          />
        </Card>
  );

  const logoutButton = (
    <Button
      label="Keluar dari Akun"
      variant="danger"
      icon="log-out-outline"
      loading={loggingOut}
      onPress={handleLogout}
      fullWidth
    />
  );

  return (
    <Screen
      title="Profil"
      subtitle="AKUN & PENGATURAN"
      showBack
      rightSlot={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Keluar dari akun"
          onPress={handleLogout}
          disabled={loggingOut}
          className="h-11 flex-row items-center gap-1.5 rounded-full border border-danger/35 bg-danger/10 px-3 active:opacity-75"
        >
          <Ionicons name="log-out-outline" size={16} color={colors.danger} />
          <Text className="font-mono text-[10px] uppercase tracking-wider text-danger">
            Keluar
          </Text>
        </Pressable>
      }
      scroll
      keyboardAvoiding
      edges={['top', 'left', 'right']}
      bottomSlot={<BuyerBottomNav active="profil" />}
    >
      {isTablet ? (
        <View className="gap-4">
          {profileErrorCard}
          <View className="flex-row items-start gap-5">
            <View className="flex-1 gap-4">
              {heroCard}
              {navigationMenuCard}
              {themeSelectorCard}
            </View>
            <View className="flex-1 gap-4">
              {editProfileCard}
              {logoutButton}
            </View>
          </View>
        </View>
      ) : (
        <View className="gap-4">
          {heroCard}
          {profileErrorCard}
          {navigationMenuCard}
          {editProfileCard}
          {themeSelectorCard}
          {logoutButton}
        </View>
      )}
    </Screen>
  );
}
