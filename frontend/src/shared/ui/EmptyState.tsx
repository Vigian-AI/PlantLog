import type { ComponentProps } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { cn } from '../lib';
import { useThemeColors } from '../theme/colors';
import { Button } from './Button';

type IconName = ComponentProps<typeof Ionicons>['name'];

export type EmptyStateProps = {
  icon?: IconName;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
};

export function EmptyState({
  icon = 'leaf-outline',
  title,
  description,
  actionLabel,
  onAction,
  className,
}: EmptyStateProps) {
  const { colors } = useThemeColors();

  return (
    <View className={cn('items-center justify-center px-6 py-12', className)}>
      <View className="mb-3 h-14 w-14 items-center justify-center rounded-full border border-line bg-paper dark:border-line-dark dark:bg-paper-dark">
        <Ionicons name={icon} size={26} color={colors.moss} />
      </View>
      <Text className="text-center font-display text-[19px] text-ink dark:text-ink-dark">
        {title}
      </Text>
      {description ? (
        <Text className="mt-1.5 text-center font-body text-[14px] leading-5 text-muted dark:text-muted-dark">
          {description}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button
          label={actionLabel}
          onPress={onAction}
          size="sm"
          className="mt-5"
        />
      ) : null}
    </View>
  );
}
