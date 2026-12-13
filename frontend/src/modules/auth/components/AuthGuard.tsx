import type { ReactNode } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useThemeColors } from '../../../shared/theme/colors';
import { EmptyState, Screen } from '../../../shared/ui';
import { useAuth } from '../hooks/AuthProvider';
import type { UserRole } from '../types';

export type AuthGuardProps = {
  children: ReactNode;
  allowedRoles?: UserRole[];
  title?: string;
};

/**
 * Declarative session and role guard for protected screens (e.g. Buku Alamat, Pengaturan Toko).
 */
export function AuthGuard({ children, allowedRoles, title }: AuthGuardProps) {
  const { isAuthenticated, isLoading, isProfileLoading, role } = useAuth();
  const { colors } = useThemeColors();

  if (isLoading || (isAuthenticated && allowedRoles && isProfileLoading && !role)) {
    return (
      <Screen title={title} showBack>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.leaf} />
        </View>
      </Screen>
    );
  }

  if (!isAuthenticated) {
    return (
      <Screen title={title} showBack>
        <EmptyState
          icon="lock-closed-outline"
          title="Masuk terlebih dahulu"
          description="Fitur ini memerlukan akun PlantLog agar data Anda tersimpan dengan aman."
          actionLabel="Masuk ke Akun"
          onAction={() => router.push('/(auth)/login')}
        />
      </Screen>
    );
  }

  if (allowedRoles && (!role || !allowedRoles.includes(role))) {
    return (
      <Screen title={title} showBack>
        <EmptyState
          icon="shield-outline"
          title="Akses terbatas"
          description="Halaman ini hanya dapat diakses oleh akun penjual PlantLog."
          actionLabel="Kembali"
          onAction={() => router.back()}
        />
      </Screen>
    );
  }

  return <>{children}</>;
}
