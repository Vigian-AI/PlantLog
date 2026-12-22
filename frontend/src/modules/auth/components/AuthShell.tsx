import type { ReactNode } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Image, Pressable, Text, View } from 'react-native';
import { isSupabaseConfigured } from '../../../core/supabase';
import { cn } from '../../../shared/lib';
import { useResponsive } from '../../../shared/lib/useResponsive';
import { useThemeColors } from '../../../shared/theme/colors';
import { Card, Button, Screen } from '../../../shared/ui';
import { useAuth } from '../hooks/AuthProvider';

type AuthShellProps = {
  mode: 'login' | 'register' | 'forgot' | 'reset';
  headline: string;
  description: string;
  children: ReactNode;
};

const highlights = [
  { icon: 'leaf-outline' as const, label: 'Tanaman Terawat' },
  { icon: 'book-outline' as const, label: 'Catatan Rawat' },
  { icon: 'shield-checkmark-outline' as const, label: 'Aman Sampai Tujuan' },
];

export function AuthShell({ mode, headline, description, children }: AuthShellProps) {
  const { colors } = useThemeColors();
  const { isTablet } = useResponsive();
  const { enterPreviewMode } = useAuth();

  const heroCard = (
    <View className="relative overflow-hidden rounded-3xl border border-ink/10 bg-ink p-5 shadow-sm dark:border-border-dark dark:bg-paper-dark">
          {/* Decorative translucent botanical rings */}
          <View
            pointerEvents="none"
            className="absolute -right-8 -top-10 h-36 w-36 rounded-full border border-canvas/10 bg-leaf/25"
          />
          <View
            pointerEvents="none"
            className="absolute -bottom-12 -left-8 h-32 w-32 rounded-full border border-canvas/10 bg-rust/20"
          />

          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2.5">
              <View className="h-12 w-12 items-center justify-center overflow-hidden rounded-2xl border border-canvas/20 bg-canvas p-0.5">
                <Image
                  source={require('../../../../assets/logo-badge.png')}
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="contain"
                  accessibilityLabel="Logo PlantLog"
                />
              </View>
              <View>
                <Text className="font-display text-[22px] leading-6 tracking-tight text-paper">
                  PlantLog
                </Text>
                <Text className="font-mono text-[8px] uppercase tracking-[1.5px] text-paper/65">
                  CATATAN &amp; TOKO TANAMAN
                </Text>
              </View>
            </View>
          </View>

          <View className="mt-5 gap-1.5">
            <Text className="font-display text-[25px] leading-8 text-paper">
              {headline}
            </Text>
            <Text className="font-body text-[13.5px] leading-5 text-paper/75">
              {description}
            </Text>
          </View>

          {/* Segmented Auth Mode Switcher or Back to Login */}
          {mode === 'login' || mode === 'register' ? (
            <View className="mt-5 flex-row rounded-2xl bg-paper/10 p-1">
              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: mode === 'login' }}
                onPress={() => {
                  if (mode !== 'login') router.replace('/(auth)/login');
                }}
                className={cn(
                  'min-h-11 flex-1 flex-row items-center justify-center gap-1.5 rounded-xl',
                  mode === 'login' ? 'bg-paper' : 'bg-transparent',
                )}
              >
                <Ionicons
                  name="log-in-outline"
                  size={16}
                  color={mode === 'login' ? '#1C2A22' : '#FBF7EC'}
                />
                <Text
                  className={cn(
                    'font-bold text-[13px]',
                    mode === 'login' ? 'text-ink' : 'text-paper/80',
                  )}
                >
                  Masuk
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: mode === 'register' }}
                onPress={() => {
                  if (mode !== 'register') router.replace('/(auth)/register');
                }}
                className={cn(
                  'min-h-11 flex-1 flex-row items-center justify-center gap-1.5 rounded-xl',
                  mode === 'register' ? 'bg-paper' : 'bg-transparent',
                )}
              >
                <Ionicons
                  name="person-add-outline"
                  size={16}
                  color={mode === 'register' ? '#1C2A22' : '#FBF7EC'}
                />
                <Text
                  className={cn(
                    'font-bold text-[13px]',
                    mode === 'register' ? 'text-ink' : 'text-paper/80',
                  )}
                >
                  Daftar Baru
                </Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.replace('/(auth)/login')}
              className="mt-5 min-h-11 flex-row items-center justify-center gap-1.5 rounded-2xl bg-paper/15 px-4 active:opacity-80"
            >
              <Ionicons name="arrow-back" size={16} color="#FBF7EC" />
              <Text className="font-bold text-[13px] text-paper">
                Kembali ke Halaman Masuk
              </Text>
            </Pressable>
          )}
        </View>
  );

  const featurePillars = (
    <View className="flex-row justify-between gap-2">
      {highlights.map((item) => (
        <View
          key={item.label}
          className="flex-1 items-center gap-1.5 rounded-2xl border border-line/80 bg-paper/75 px-2 py-3 dark:border-line-dark dark:bg-paper-dark/80"
        >
          <View className="h-8 w-8 items-center justify-center rounded-full bg-canvas dark:bg-canvas-dark">
            <Ionicons name={item.icon} size={15} color={colors.leaf} />
          </View>
          <Text
            numberOfLines={1}
            className="font-mono text-[9px] uppercase tracking-wider text-moss dark:text-moss-dark"
          >
            {item.label}
          </Text>
        </View>
      ))}
    </View>
  );

  const previewBanner = !isSupabaseConfigured ? (
    <View className="gap-3 rounded-2xl border border-warning/35 bg-warning/10 p-4">
      <View className="flex-row items-start gap-2.5">
        <Ionicons name="sparkles-outline" size={18} color={colors.warning} />
        <View className="flex-1 gap-0.5">
          <Text className="font-mono text-[10px] uppercase tracking-wider text-warning">
            Mode Pratinjau UI · Supabase Belum Diisi
          </Text>
          <Text className="font-body text-[12px] leading-4 text-moss dark:text-moss-dark">
            Ingin melihat desain bagian dalam aplikasi dulu sebelum mengisi frontend/.env? Coba masuk pratinjau:
          </Text>
        </View>
      </View>
      <View className="flex-row gap-2">
        <Button
          label="Pratinjau Pembeli"
          variant="secondary"
          size="sm"
          icon="person-outline"
          onPress={() => {
            enterPreviewMode('pembeli');
            router.replace('/');
          }}
          className="flex-1"
        />
        <Button
          label="Pratinjau Penjual"
          variant="secondary"
          size="sm"
          icon="storefront-outline"
          onPress={() => {
            enterPreviewMode('penjual');
            router.replace('/toko');
          }}
          className="flex-1"
        />
      </View>
    </View>
  ) : null;

  return (
    <Screen scroll keyboardAvoiding contentClassName="flex-grow justify-center py-6">
      {isTablet ? (
        <View className="mx-auto w-full max-w-5xl flex-row items-start gap-6">
          <View className="flex-1 gap-4">
            {heroCard}
            {featurePillars}
          </View>
          <View className="flex-1 gap-4">
            <Card elevated className="gap-4 p-5">
              {children}
            </Card>
            {previewBanner}
          </View>
        </View>
      ) : (
        <View className="gap-5">
          {heroCard}
          <Card elevated className="gap-4 p-5">
            {children}
          </Card>
          {featurePillars}
          {previewBanner}
        </View>
      )}
    </Screen>
  );
}
