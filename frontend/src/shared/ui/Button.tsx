import { ActivityIndicator, Pressable, Text } from 'react-native';
import { colors } from '../theme/colors';
import { Icon3D, type Icon3DName } from './Icon3D';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

const variantClass: Record<ButtonVariant, string> = {
  primary: 'bg-ink border-ink',
  secondary: 'bg-paper border-border',
  danger: 'bg-rust border-rust',
  ghost: 'bg-transparent border-transparent',
};

const textClass: Record<ButtonVariant, string> = {
  primary: 'text-paper',
  secondary: 'text-ink',
  danger: 'text-paper',
  ghost: 'text-ink',
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  loading = false,
}: {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: Icon3DName;
  disabled?: boolean;
  loading?: boolean;
}) {
  const isDisabled = disabled || loading;
  const contentColor = variant === 'secondary' || variant === 'ghost' ? colors.ink : colors.paper;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={isDisabled}
      onPress={onPress}
      className={`h-11 flex-row items-center justify-center gap-2 rounded border px-4 ${variantClass[variant]} ${
        isDisabled ? 'opacity-50' : 'active:opacity-85'
      }`}
    >
      {loading ? (
        <ActivityIndicator size="small" color={contentColor} />
      ) : (
        <>
          {icon ? <Icon3D name={icon} size={18} /> : null}
          <Text className={`font-medium text-sm ${textClass[variant]}`}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}
