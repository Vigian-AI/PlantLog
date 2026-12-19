import { Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

function GoogleLogo({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.2-1 2.3-2.1 3v2.5h3.4c2-1.8 3-4.5 3-7.3z"
        fill="#4285F4"
      />
      <Path
        d="M12 22c2.7 0 5-.9 6.6-2.5l-3.4-2.5c-.9.6-2 .9-3.2.9-2.5 0-4.6-1.7-5.3-4H3.2v2.6C4.8 19.7 8.1 22 12 22z"
        fill="#34A853"
      />
      <Path
        d="M6.7 13.9c-.2-.6-.3-1.2-.3-1.9s.1-1.3.3-1.9V7.5H3.2C2.4 9 2 10.5 2 12s.4 3 1.2 4.5l3.5-2.6z"
        fill="#FBBC05"
      />
      <Path
        d="M12 6.1c1.5 0 2.8.5 3.8 1.5l2.8-2.8C16.9 3.1 14.7 2 12 2 8.1 2 4.8 4.3 3.2 7.5l3.5 2.6c.7-2.3 2.8-4 5.3-4z"
        fill="#EA4335"
      />
    </Svg>
  );
}

interface GoogleAuthButtonProps {
  label: string;
  loading?: boolean;
  disabled?: boolean;
  onPress: () => void;
}

/**
 * Shared Google OAuth button with an "atau" divider for login and registration screens.
 */
export function GoogleAuthButton({
  label,
  loading = false,
  disabled = false,
  onPress,
}: GoogleAuthButtonProps) {
  return (
    <>
      <View className="flex-row items-center gap-3 py-1">
        <View className="h-px flex-1 bg-line dark:bg-line-dark" />
        <Text className="font-mono text-[10px] uppercase tracking-wider text-muted dark:text-muted-dark">
          atau
        </Text>
        <View className="h-px flex-1 bg-line dark:bg-line-dark" />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled || loading}
        onPress={onPress}
        className="min-h-12 flex-row items-center justify-center gap-2.5 rounded-xl border border-border bg-paper px-4 py-3 active:opacity-80 dark:border-border-dark dark:bg-canvas-dark"
      >
        <GoogleLogo size={18} />
        <Text className="font-bold text-[14px] text-ink dark:text-ink-dark">
          {loading ? 'Menghubungkan ke Google...' : label}
        </Text>
      </Pressable>
    </>
  );
}
