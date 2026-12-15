import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { Card, EmptyState, Screen, SkeletonCard } from '../../../shared/ui';
import { AlamatForm } from '../components/AlamatForm';
import { AuthGuard } from '../components/AuthGuard';
import {
  useAlamatDetail,
  useCreateAlamat,
  useUpdateAlamat,
} from '../hooks/useAlamat';
import type { AlamatPayload } from '../types';

export function AlamatFormScreen() {
  const { isTablet } = useResponsive();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' && params.id.trim() ? params.id : undefined;
  const isEditing = Boolean(id);

  const detailQuery = useAlamatDetail(id);
  const createMutation = useCreateAlamat();
  const updateMutation = useUpdateAlamat();

  const handleSubmit = async (payload: AlamatPayload) => {
    if (isEditing && id) {
      await updateMutation.mutateAsync({ id, payload });
    } else {
      await createMutation.mutateAsync(payload);
    }
    router.back();
  };

  return (
    <AuthGuard title={isEditing ? 'Ubah Alamat' : 'Tambah Alamat'}>
      <Screen
        title={isEditing ? 'Ubah Alamat' : 'Tambah Alamat'}
        subtitle="BUKU ALAMAT"
        showBack
        scroll
        keyboardAvoiding
        maxWidthClassName={isTablet ? 'max-w-2xl' : undefined}
      >
        {isEditing && detailQuery.isLoading ? (
          <View className="gap-3">
            <SkeletonCard />
            <SkeletonCard />
          </View>
        ) : isEditing && detailQuery.error ? (
          <EmptyState
            icon="alert-circle-outline"
            title="Alamat tidak ditemukan"
            description={
              detailQuery.error instanceof Error
                ? detailQuery.error.message
                : 'Gagal memuat detail alamat.'
            }
            actionLabel="Kembali"
            onAction={() => router.back()}
          />
        ) : (
          <Card>
            <AlamatForm
              key={detailQuery.data?.id ?? 'new'}
              initial={detailQuery.data ?? null}
              submitLabel={isEditing ? 'Perbarui Alamat' : 'Simpan Alamat'}
              loading={createMutation.isPending || updateMutation.isPending}
              onSubmit={handleSubmit}
            />
          </Card>
        )}
      </Screen>
    </AuthGuard>
  );
}
