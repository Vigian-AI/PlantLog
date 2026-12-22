import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { useThemeColors } from '../../../shared/theme/colors';
import { Badge, Card, EmptyState, Screen, SkeletonCard } from '../../../shared/ui';
import { AlamatForm } from '../components/AlamatForm';
import { AuthGuard } from '../components/AuthGuard';
import { useAuth } from '../hooks/AuthProvider';
import {
  useCreateAlamat,
  useStoreAlamat,
  useUpdateAlamat,
} from '../hooks/useAlamat';
import { getMyStoreProfile, updateStoreProfile } from '../../toko/services/storeService';
import type { AlamatPayload } from '../types';

/**
 * Seller-only screen to configure the origin shipping address (is_toko = true).
 */
export function StoreAddressScreen() {
  const { colors } = useThemeColors();
  const { isTablet } = useResponsive();
  const { session, user } = useAuth();
  const storeQuery = useStoreAlamat();
  const createMutation = useCreateAlamat();
  const updateMutation = useUpdateAlamat();
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const handleSubmit = async (payload: AlamatPayload) => {
    setSavedNotice(null);
    const storePayload: AlamatPayload = { ...payload, is_toko: true };
    if (storeQuery.data?.id) {
      await updateMutation.mutateAsync({
        id: storeQuery.data.id,
        payload: storePayload,
      });
    } else {
      await createMutation.mutateAsync(storePayload);
    }

    const formattedStoreAddress = [
      payload.alamat_lengkap,
      payload.kota,
      payload.provinsi,
      payload.kode_pos,
    ]
      .filter(Boolean)
      .join(', ');

    try {
      const existingStore = await getMyStoreProfile(session?.access_token, user?.id);
      if (existingStore) {
        await updateStoreProfile(
          {
            ...existingStore,
            alamat_toko: formattedStoreAddress,
          },
          session?.access_token,
        );
      }
    } catch {
      // Abaikan bila sinkronisasi ringkasan alamat ke toko_profil gagal
    }

    setSavedNotice('Alamat asal pengiriman toko berhasil disimpan.');
  };

  const infoHeroCard = (
    <View className="relative overflow-hidden rounded-3xl border border-ink/10 bg-ink p-5 shadow-sm dark:border-border-dark dark:bg-paper-dark">
      <View
        pointerEvents="none"
        className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-rust/25"
      />
      <View className="flex-row items-center gap-3">
        <View className="h-11 w-11 items-center justify-center rounded-2xl bg-paper/15">
          <Ionicons name="storefront-outline" size={22} color="#FBF7EC" />
        </View>
        <View className="flex-1 gap-1">
          <Badge
            tone="rust"
            className="border-paper/20 bg-paper/15"
            textClassName="text-paper"
          >
            ASAL PENGIRIMAN
          </Badge>
          <Text className="font-display text-[19px] text-paper">
            Lokasi Kebun / Gudang
          </Text>
        </View>
      </View>
      <Text className="mt-3 font-body text-[13px] leading-5 text-paper/75">
        Alamat ini digunakan sebagai titik asal saat menghitung estimasi ongkir kurir untuk setiap pesanan pembeli.
      </Text>
    </View>
  );

  const savedBanner = savedNotice ? (
    <View className="flex-row items-center gap-2 rounded-xl border border-success/40 bg-success/10 px-3.5 py-2.5">
      <Ionicons name="checkmark-circle-outline" size={18} color={colors.success} />
      <Text className="font-body text-[13px] text-success">{savedNotice}</Text>
    </View>
  ) : null;

  const formContent = storeQuery.isLoading ? (
    <SkeletonCard />
  ) : storeQuery.error ? (
    <EmptyState
      icon="alert-circle-outline"
      title="Gagal memuat alamat toko"
      description={
        storeQuery.error instanceof Error
          ? storeQuery.error.message
          : 'Terjadi kesalahan saat mengambil alamat toko.'
      }
      actionLabel="Coba Lagi"
      onAction={() => void storeQuery.refetch()}
    />
  ) : (
    <Card elevated>
      <AlamatForm
        key={storeQuery.data?.id ?? 'new-store'}
        initial={storeQuery.data ?? null}
        isStoreMode
        submitLabel={
          storeQuery.data ? 'Perbarui Alamat Toko' : 'Simpan Alamat Toko'
        }
        loading={createMutation.isPending || updateMutation.isPending}
        onSubmit={handleSubmit}
      />
    </Card>
  );

  return (
    <AuthGuard allowedRoles={['penjual']} title="Pengaturan Alamat Toko">
      <Screen
        title="Alamat Toko"
        subtitle="KHUSUS PENJUAL · ASAL PENGIRIMAN"
        showBack
        scroll
        keyboardAvoiding
      >
        {isTablet ? (
          <View className="flex-row items-start gap-5">
            <View className="flex-1 gap-4">
              {infoHeroCard}
              {savedBanner}
            </View>
            <View className="flex-[1.3]">{formContent}</View>
          </View>
        ) : (
          <View className="gap-4">
            {infoHeroCard}
            {savedBanner}
            {formContent}
          </View>
        )}
      </Screen>
    </AuthGuard>
  );
}
