import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Alert, FlatList, Platform, Pressable, Text, View } from 'react-native';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { useThemeColors } from '../../../shared/theme/colors';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Screen,
  SkeletonCard,
} from '../../../shared/ui';
import { AuthGuard } from '../components/AuthGuard';
import { useAlamatList, useDeleteAlamat } from '../hooks/useAlamat';
import type { Alamat } from '../types';

function AlamatItemCard({
  item,
  deleting,
  onEdit,
  onDelete,
}: {
  item: Alamat;
  deleting: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { colors } = useThemeColors();

  return (
    <Card elevated className="mb-3.5 gap-3">
      <View className="flex-row items-start justify-between gap-2.5">
        <View className="flex-1 flex-row items-center gap-3">
          <View
            className={
              item.is_toko
                ? 'h-10 w-10 items-center justify-center rounded-xl bg-rust/15 dark:bg-rust-dark/20'
                : 'h-10 w-10 items-center justify-center rounded-xl bg-primary-100 dark:bg-leaf-dark/20'
            }
          >
            <Ionicons
              name={item.is_toko ? 'storefront-outline' : 'location-outline'}
              size={19}
              color={item.is_toko ? colors.rust : colors.leaf}
            />
          </View>
          <View className="flex-1">
            <View className="flex-row flex-wrap items-center gap-2">
              <Text className="font-display text-[17px] text-ink dark:text-ink-dark">
                {item.label}
              </Text>
              {item.is_toko ? <Badge tone="rust">Alamat Toko</Badge> : null}
            </View>
            <Text className="font-medium text-[13px] text-moss dark:text-moss-dark">
              {item.penerima} · {item.no_hp}
            </Text>
          </View>
        </View>
        {item.kode_pos ? (
          <View className="rounded-lg bg-canvas px-2 py-1 dark:bg-canvas-dark">
            <Text className="font-mono text-[10px] text-muted dark:text-muted-dark">
              {item.kode_pos}
            </Text>
          </View>
        ) : null}
      </View>

      <Text className="font-body text-[13.5px] leading-5 text-ink/85 dark:text-ink-dark/85">
        {item.alamat_lengkap}
      </Text>
      {item.kota || item.provinsi ? (
        <Text className="font-mono text-[10px] uppercase tracking-wider text-muted dark:text-muted-dark">
          {[item.kota, item.provinsi].filter(Boolean).join(' · ')}
        </Text>
      ) : null}

      <View className="flex-row gap-2 border-t border-line pt-3 dark:border-line-dark">
        <Button
          label="Ubah"
          variant="secondary"
          size="sm"
          icon="create-outline"
          onPress={onEdit}
          className="flex-1"
        />
        <Button
          label="Hapus"
          variant="ghost"
          size="sm"
          icon="trash-outline"
          loading={deleting}
          onPress={onDelete}
          textClassName="text-danger"
          className="border border-danger/30"
        />
      </View>
    </Card>
  );
}

export function AlamatListScreen() {
  const { colors } = useThemeColors();
  const { isTablet } = useResponsive();
  const numColumns = isTablet ? 2 : 1;
  const { data: alamatList = [], isLoading, error, refetch, isRefetching } = useAlamatList();
  const deleteMutation = useDeleteAlamat();

  const confirmDelete = (item: Alamat) => {
    const runDelete = () => {
      deleteMutation.mutate(item.id, {
        onError: (err) => {
          const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat menghapus alamat.';
          if (Platform.OS === 'web' && typeof window !== 'undefined') {
            window.alert(msg);
          } else {
            Alert.alert('Gagal Menghapus', msg);
          }
        },
      });
    };

    if (Platform.OS === 'web') {
      if (typeof window === 'undefined' || window.confirm(`Hapus alamat "${item.label}"? Tindakan ini tidak dapat dibatalkan.`)) {
        runDelete();
      }
      return;
    }

    Alert.alert(
      'Hapus Alamat',
      `Hapus alamat "${item.label}"? Tindakan ini tidak dapat dibatalkan.`,
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Hapus', style: 'destructive', onPress: runDelete },
      ],
    );
  };

  return (
    <AuthGuard title="Buku Alamat">
      <Screen
        title="Buku Alamat"
        subtitle="TUJUAN PENGIRIMAN"
        showBack
        rightSlot={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tambah alamat baru"
            onPress={() => router.push('/profile/alamat/form')}
            className="h-11 w-11 items-center justify-center rounded-full bg-ink shadow-sm dark:bg-leaf-dark"
          >
            <Ionicons name="add" size={22} color={colors.canvas} />
          </Pressable>
        }
        contentClassName="p-0"
      >
        {isLoading ? (
          <View className="gap-3 p-5">
            <SkeletonCard />
            <SkeletonCard />
          </View>
        ) : error ? (
          <EmptyState
            icon="alert-circle-outline"
            title="Gagal memuat alamat"
            description={error instanceof Error ? error.message : 'Periksa koneksi Anda.'}
            actionLabel="Coba Lagi"
            onAction={() => void refetch()}
          />
        ) : (
          <FlatList
            key={`alamat-${numColumns}`}
            data={alamatList}
            keyExtractor={(item) => item.id}
            numColumns={numColumns}
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            contentContainerStyle={{ padding: isTablet ? 18 : 20, paddingBottom: 32, flexGrow: 1 }}
            renderItem={({ item }) => (
              <View style={isTablet ? { width: '50%', paddingHorizontal: 6 } : undefined}>
                <AlamatItemCard
                  item={item}
                  deleting={deleteMutation.isPending && deleteMutation.variables === item.id}
                  onEdit={() =>
                    router.push({
                      pathname: '/profile/alamat/form',
                      params: { id: item.id },
                    })
                  }
                  onDelete={() => confirmDelete(item)}
                />
              </View>
            )}
            ListEmptyComponent={
              <EmptyState
                icon="location-outline"
                title="Belum ada alamat tersimpan"
                description="Tambahkan alamat pengiriman agar proses checkout dan hitung ongkir lebih cepat."
                actionLabel="Tambah Alamat"
                onAction={() => router.push('/profile/alamat/form')}
              />
            }
            showsVerticalScrollIndicator={false}
          />
        )}
      </Screen>
    </AuthGuard>
  );
}
