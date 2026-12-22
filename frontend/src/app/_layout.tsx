import '../../global.css';
import { useEffect } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack, router, usePathname, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { IBMPlexMono_400Regular } from '@expo-google-fonts/ibm-plex-mono/400Regular';
import { Karla_400Regular } from '@expo-google-fonts/karla/400Regular';
import { Karla_600SemiBold } from '@expo-google-fonts/karla/600SemiBold';
import { Karla_700Bold } from '@expo-google-fonts/karla/700Bold';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { queryClient } from '../core/api';
import { AuthProvider, useAuth } from '../modules/auth';
import { useThemeColors } from '../shared/theme/colors';

function RootNavigator() {
  const { colors, isDark } = useThemeColors();
  const { isAuthenticated, isSeller, isPasswordRecovery, isLoading } = useAuth();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && isPasswordRecovery && pathname !== '/reset-password') {
      router.replace('/reset-password' as never);
    }
  }, [isLoading, isPasswordRecovery, pathname]);

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas dark:bg-canvas-dark">
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <ActivityIndicator color={colors.leaf} />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-canvas dark:bg-canvas-dark">
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.canvas },
        }}
      >
        <Stack.Screen name="reset-password" />

        <Stack.Protected guard={!isAuthenticated}>
          <Stack.Screen name="(auth)/login" />
          <Stack.Screen name="(auth)/register" />
          <Stack.Screen name="(auth)/forgot-password" />
        </Stack.Protected>

        <Stack.Protected guard={isAuthenticated}>
          <Stack.Screen name="index" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="checkout" />
          <Stack.Screen name="pesanan/index" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="pesanan/[id]" />
          <Stack.Screen name="pembayaran/[pesananId]" />
          <Stack.Screen name="notifikasi" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="profile/index" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="profile/alamat/index" />
          <Stack.Screen name="profile/alamat/form" />
          <Stack.Screen name="profile/media" />
          <Stack.Screen name="chat/index" />
          <Stack.Screen name="chat/[id]" />
          <Stack.Screen name="toko/index" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="toko/buka" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="toko/produk" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="toko/pesanan" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="toko/dompet" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="toko/laporan" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="toko/identitas" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="toko/pengiriman" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="toko/pengambilan" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="jurnal/index" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="jurnal/[tanamanId]" options={{ animation: 'fade', gestureEnabled: false }} />
        </Stack.Protected>

        <Stack.Protected guard={isAuthenticated && isSeller}>
          <Stack.Screen name="profile/toko" options={{ animation: 'fade', gestureEnabled: false }} />
        </Stack.Protected>
      </Stack>
    </View>
  );
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <SafeAreaProvider>
      <SafeAreaView className="flex-1 items-center justify-center bg-canvas px-6 dark:bg-canvas-dark">
        <View className="w-full max-w-md gap-4 rounded-3xl border border-rust/30 bg-paper p-6 dark:border-rust-dark/40 dark:bg-paper-dark">
          <Text className="font-mono text-[11px] uppercase tracking-wider text-rust dark:text-rust-dark">
            Terjadi Kesalahan Aplikasi
          </Text>
          <Text className="font-display text-2xl text-ink dark:text-ink-dark">
            Maaf, halaman mengalami gangguan
          </Text>
          <Text className="font-body text-sm leading-5 text-muted dark:text-muted-dark">
            {error?.message || 'Terjadi kesalahan tak terduga saat menampilkan layar ini.'}
          </Text>
          <View className="mt-2 gap-2.5">
            <Pressable
              accessibilityRole="button"
              onPress={() => void retry()}
              className="h-11 items-center justify-center rounded-xl bg-ink dark:bg-leaf-dark"
            >
              <Text className="font-bold text-sm text-paper dark:text-canvas-dark">Muat Ulang</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.replace('/')}
              className="h-11 items-center justify-center rounded-xl border border-border bg-canvas dark:border-border-dark dark:bg-canvas-dark"
            >
              <Text className="font-bold text-sm text-ink dark:text-ink-dark">
                Kembali ke Beranda
              </Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Fraunces_600SemiBold,
    IBMPlexMono_400Regular,
    Karla_400Regular,
    Karla_600SemiBold,
    Karla_700Bold,
  });
  const { colors, isDark } = useThemeColors();

  if (!fontsLoaded) {
    return (
      <SafeAreaProvider>
        <View className="flex-1 items-center justify-center bg-canvas dark:bg-canvas-dark">
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <ActivityIndicator color={colors.leaf} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
