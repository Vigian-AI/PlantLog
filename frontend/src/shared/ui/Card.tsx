import type { ReactNode } from 'react';
import { Pressable, View, type PressableProps, type ViewProps } from 'react-native';
import { cn } from '../lib';

export type CardProps = ViewProps & {
  children: ReactNode;
  padded?: boolean;
  elevated?: boolean;
  onPress?: PressableProps['onPress'];
  className?: string;
};

export function Card({
  children,
  padded = true,
  elevated = false,
  onPress,
  className,
  ...rest
}: CardProps) {
  const classes = cn(
    'overflow-hidden rounded-2xl border border-line bg-paper dark:border-line-dark dark:bg-paper-dark',
    elevated && 'shadow-sm',
    padded && 'p-4',
    className,
  );

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        className={cn(classes, 'active:opacity-85')}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View className={classes} {...rest}>
      {children}
    </View>
  );
}
