import '../../global.css';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { IBMPlexMono_400Regular } from '@expo-google-fonts/ibm-plex-mono/400Regular';
import { Karla_400Regular } from '@expo-google-fonts/karla/400Regular';
import { Karla_600SemiBold } from '@expo-google-fonts/karla/600SemiBold';
import { Karla_700Bold } from '@expo-google-fonts/karla/700Bold';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { queryClient } from '../core/api';
import { AuthProvider, useAuth } from '../modules/auth';
import { useThemeColors } from '../shared/theme/colors';

function RootNavigator() {
  const { colors, isDark } = useThemeColors();
  const { isAuthenticated, isSeller, isLoading } = useAuth();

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
        <Stack.Protected guard={!isAuthenticated}>
          <Stack.Screen name="(auth)/login" />
          <Stack.Screen name="(auth)/register" />
        </Stack.Protected>

        <Stack.Protected guard={isAuthenticated}>
          <Stack.Screen name="index" />
          <Stack.Screen name="checkout" />
          <Stack.Screen name="pesanan/index" />
          <Stack.Screen name="pesanan/[id]" />
          <Stack.Screen name="pembayaran/[pesananId]" />
          <Stack.Screen name="profile/index" />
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
          <Stack.Screen name="toko/pembayaran" options={{ animation: 'fade', gestureEnabled: false }} />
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
