import { ActivityIndicator, Pressable, Text } from 'react-native';
import { colors } from '../theme/colors';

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
  disabled = false,
  loading = false,
}: {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
}) {
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={isDisabled}
      onPress={onPress}
      className={`h-11 flex-row items-center justify-center rounded border px-4 ${variantClass[variant]} ${
        isDisabled ? 'opacity-50' : 'active:opacity-85'
      }`}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'secondary' || variant === 'ghost' ? colors.ink : colors.paper}
        />
      ) : (
        <Text className={`font-medium text-sm ${textClass[variant]}`}>{title}</Text>
      )}
    </Pressable>
  );
}
