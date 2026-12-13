import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { cn } from '../lib';

export type BadgeTone =
  | 'neutral'
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'rust'
  | 'moss'
  | 'ink';

export type BadgeProps = {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
  textClassName?: string;
};

const toneContainer: Record<BadgeTone, string> = {
  neutral: 'bg-canvas border-border dark:bg-canvas-dark dark:border-border-dark',
  primary: 'bg-primary-100 border-primary-500/30 dark:bg-leaf-dark/20 dark:border-leaf-dark/40',
  success: 'bg-success/15 border-success/30',
  warning: 'bg-warning/15 border-warning/30',
  danger: 'bg-danger/15 border-danger/30',
  rust: 'bg-rust/15 border-rust/30 dark:bg-rust-dark/20 dark:border-rust-dark/40',
  moss: 'border-leaf/30 bg-leaf/10 dark:border-leaf-dark/40 dark:bg-leaf-dark/20',
  ink: 'border-ink/20 bg-ink/10 dark:border-ink-dark/20 dark:bg-ink-dark/10',
};

const toneText: Record<BadgeTone, string> = {
  neutral: 'text-moss dark:text-moss-dark',
  primary: 'text-primary-700 dark:text-leaf-dark',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
  rust: 'text-rust dark:text-rust-dark',
  moss: 'text-leaf dark:text-leaf-dark',
  ink: 'text-ink dark:text-ink-dark',
};

export function Badge({
  children,
  tone = 'neutral',
  className,
  textClassName,
}: BadgeProps) {
  return (
    <View
      className={cn(
        'self-start rounded-full border px-2.5 py-1',
        toneContainer[tone],
        className,
      )}
    >
      <Text
        className={cn(
          'font-mono text-[10px] uppercase tracking-wider',
          toneText[tone],
          textClassName,
        )}
      >
        {children}
      </Text>
    </View>
  );
}
