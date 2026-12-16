import type { ComponentProps } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, Text, type PressableProps } from 'react-native';
import { cn } from '../lib';
import { useThemeColors } from '../theme/colors';
import { Icon3D, type Icon3DName } from './Icon3D';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const ICON3D_SET: ReadonlySet<string> = new Set<Icon3DName>([
  'plant',
  'truck',
  'wallet',
  'shield',
  'box',
  'location',
  'receipt',
  'store',
  'alarm',
  'camera',
  'heart',
  'heartMuted',
  'bell',
  'search',
  'book',
  'person',
  'back',
  'refresh',
  'check',
  'close',
  'flash',
  'qr',
  'bank',
  'tag',
  'phone',
  'home',
  'send',
  'gallery',
  'alert',
  'arrowRight',
]);

function isIcon3DName(name: string): name is Icon3DName {
  return ICON3D_SET.has(name);
}

type ButtonTextProps =
  | { label: string; title?: string }
  | { title: string; label?: string };

export type ButtonProps = Omit<PressableProps, 'children'> &
  ButtonTextProps & {
    variant?: ButtonVariant;
    size?: ButtonSize;
    loading?: boolean;
    icon?: IoniconName | Icon3DName;
    rightIcon?: IoniconName;
    fullWidth?: boolean;
    className?: string;
    textClassName?: string;
  };

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-ink dark:bg-leaf-dark border border-transparent shadow-sm',
  secondary:
    'bg-paper dark:bg-paper-dark border border-border dark:border-border-dark',
  danger: 'bg-danger border border-transparent shadow-sm',
  ghost: 'bg-transparent border border-transparent',
};

const textVariantClasses: Record<ButtonVariant, string> = {
  primary: 'text-canvas dark:text-canvas-dark',
  secondary: 'text-ink dark:text-ink-dark',
  danger: 'text-paper',
  ghost: 'text-ink dark:text-ink-dark',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-11 px-3.5 py-2',
  md: 'min-h-[50px] px-4 py-3',
  lg: 'min-h-14 px-5 py-3.5',
};

const textSizeClasses: Record<ButtonSize, string> = {
  sm: 'text-[13px]',
  md: 'text-[15px]',
  lg: 'text-[16px]',
};

export function Button({
  label,
  title,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon,
  rightIcon,
  fullWidth = false,
  className,
  textClassName,
  ...rest
}: ButtonProps) {
  const { colors } = useThemeColors();
  const isDisabled = disabled || loading;
  const displayLabel = label ?? title ?? '';

  const indicatorColor =
    variant === 'primary'
      ? colors.canvas
      : variant === 'danger'
        ? '#FBF7EC'
        : colors.ink;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      className={cn(
        'flex-row items-center justify-center gap-2 rounded-xl active:scale-[0.99] active:opacity-85',
        variantClasses[variant],
        sizeClasses[size],
        fullWidth && 'w-full',
        isDisabled && 'opacity-50',
        className,
      )}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator size="small" color={indicatorColor} />
      ) : icon ? (
        isIcon3DName(icon) ? (
          <Icon3D name={icon} size={18} />
        ) : (
          <Ionicons name={icon} size={18} color={indicatorColor} />
        )
      ) : null}
      <Text
        numberOfLines={1}
        className={cn(
          'font-bold tracking-wide',
          textVariantClasses[variant],
          textSizeClasses[size],
          textClassName,
        )}
      >
        {displayLabel}
      </Text>
      {!loading && rightIcon ? (
        <Ionicons name={rightIcon} size={18} color={indicatorColor} />
      ) : null}
    </Pressable>
  );
}
