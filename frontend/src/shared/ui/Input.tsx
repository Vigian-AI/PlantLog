import { useState, type ComponentProps } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';
import { cn } from '../lib';
import { useThemeColors } from '../theme/colors';

type IconName = ComponentProps<typeof Ionicons>['name'];

export type InputProps = TextInputProps & {
  label?: string;
  error?: string;
  helperText?: string;
  required?: boolean;
  passwordToggle?: boolean;
  leftIcon?: IconName;
  containerClassName?: string;
  inputClassName?: string;
};

export function Input({
  label,
  error,
  helperText,
  required = false,
  passwordToggle = false,
  leftIcon,
  secureTextEntry,
  multiline = false,
  editable = true,
  containerClassName,
  inputClassName,
  onFocus,
  onBlur,
  ...rest
}: InputProps) {
  const { colors } = useThemeColors();
  const [hidden, setHidden] = useState(Boolean(secureTextEntry));
  const [focused, setFocused] = useState(false);
  const effectiveSecure = passwordToggle ? hidden : secureTextEntry;

  return (
    <View className={cn('gap-1.5', containerClassName)}>
      {label ? (
        <View className="flex-row items-center gap-1 px-0.5">
          <Text className="font-medium text-[13px] text-ink dark:text-ink-dark">{label}</Text>
          {required ? (
            <Text className="font-medium text-[13px] text-rust dark:text-rust-dark">*</Text>
          ) : null}
        </View>
      ) : null}

      <View
        className={cn(
          'flex-row items-center gap-2.5 rounded-xl border bg-canvas/60 px-3.5 dark:bg-canvas-dark/70',
          multiline ? 'min-h-[100px] items-start py-3' : 'min-h-[50px]',
          error
            ? 'border-danger bg-danger/5'
            : focused
              ? 'border-leaf bg-paper dark:border-leaf-dark dark:bg-paper-dark'
              : 'border-border dark:border-border-dark',
          !editable && 'opacity-65',
        )}
      >
        {leftIcon ? (
          <View className={cn(multiline && 'pt-0.5')}>
            <Ionicons
              name={leftIcon}
              size={18}
              color={error ? colors.danger : focused ? colors.leaf : colors.muted}
            />
          </View>
        ) : null}
        <TextInput
          editable={editable}
          multiline={multiline}
          secureTextEntry={effectiveSecure}
          placeholderTextColor={colors.muted}
          textAlignVertical={multiline ? 'top' : 'center'}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          className={cn(
            'flex-1 font-body text-[15px] text-ink outline-none dark:text-ink-dark',
            multiline && 'min-h-[76px]',
            inputClassName,
          )}
          {...rest}
        />
        {passwordToggle ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Tampilkan kata sandi' : 'Sembunyikan kata sandi'}
            onPress={() => setHidden((prev) => !prev)}
            className="h-10 w-10 items-center justify-center rounded-lg active:opacity-70"
          >
            <Ionicons
              name={hidden ? 'eye-outline' : 'eye-off-outline'}
              size={19}
              color={colors.muted}
            />
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <View className="flex-row items-center gap-1 px-0.5">
          <Ionicons name="alert-circle-outline" size={13} color={colors.danger} />
          <Text className="font-body text-[12px] text-danger">{error}</Text>
        </View>
      ) : helperText ? (
        <Text className="px-0.5 font-body text-[12px] text-muted dark:text-muted-dark">
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}
