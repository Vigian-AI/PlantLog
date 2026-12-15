import type { ReactNode } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  type ScrollViewProps,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { cn } from '../lib';
import { useThemeColors } from '../theme/colors';

export type ScreenProps = {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  rightSlot?: ReactNode;
  scroll?: boolean;
  keyboardAvoiding?: boolean;
  edges?: Edge[];
  className?: string;
  contentClassName?: string;
  scrollProps?: Omit<ScrollViewProps, 'className' | 'contentContainerStyle'>;
};

export function Screen({
  children,
  title,
  subtitle,
  showBack = false,
  onBack,
  rightSlot,
  scroll = false,
  keyboardAvoiding = false,
  edges = ['top', 'left', 'right', 'bottom'],
  className,
  contentClassName,
  scrollProps,
}: ScreenProps) {
  const { colors } = useThemeColors();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const header =
    title || showBack || rightSlot ? (
      <View className="flex-row items-center justify-between gap-2 border-b border-line/80 px-4 py-3 dark:border-line-dark">
        <View className="flex-1 flex-row items-center gap-3">
          {showBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Kembali"
              onPress={handleBack}
              className="h-11 w-11 items-center justify-center rounded-full border border-line bg-paper active:opacity-75 dark:border-line-dark dark:bg-paper-dark"
            >
              <Ionicons name="arrow-back" size={20} color={colors.ink} />
            </Pressable>
          ) : null}
          <View className="flex-1">
            {title ? (
              <Text
                numberOfLines={1}
                className="font-display text-[21px] text-ink dark:text-ink-dark"
              >
                {title}
              </Text>
            ) : null}
            {subtitle ? (
              <Text
                numberOfLines={1}
                className="font-mono text-[9px] uppercase tracking-widest text-muted dark:text-muted-dark"
              >
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>
        {rightSlot ? <View className="shrink-0">{rightSlot}</View> : null}
      </View>
    ) : null;

  const body = scroll ? (
    <ScrollView
      className="flex-1"
      contentContainerClassName={cn('px-5 py-5 pb-10', contentClassName)}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      {...scrollProps}
    >
      {children}
    </ScrollView>
  ) : (
    <View className={cn('flex-1 px-5 py-5', contentClassName)}>{children}</View>
  );

  const inner = keyboardAvoiding ? (
    <KeyboardAvoidingView
      className="flex-1"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {header}
      {body}
    </KeyboardAvoidingView>
  ) : (
    <>
      {header}
      {body}
    </>
  );

  return (
    <View className="flex-1 bg-canvas dark:bg-canvas-dark">
      <SafeAreaView
        edges={edges}
        className={cn(
          'w-full max-w-[440px] flex-1 self-center bg-canvas dark:bg-canvas-dark',
          className,
        )}
      >
        {inner}
      </SafeAreaView>
    </View>
  );
}
