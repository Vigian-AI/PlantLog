import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useThemeColors } from '../../../shared/theme/colors';
import { Button, Input } from '../../../shared/ui';
import { AuthShell } from '../components/AuthShell';
import { useAuth } from '../hooks/AuthProvider';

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

export function LoginScreen() {
  const { signIn, signInWithGoogle } = useAuth();
  const { colors } = useThemeColors();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleSubmit = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError('Email dan kata sandi wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      await signIn(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke akun.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      mode="login"
      headline="Rawat & koleksi tanaman pilihanmu"
      description="Masuk untuk menjelajah katalog spesimen, mengelola alamat kirim, dan menyimpan jurnal perkembangan."
    >
      {error ? (
        <View className="flex-row items-center gap-2 rounded-xl border border-danger/35 bg-danger/10 px-3.5 py-2.5">
          <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
          <Text className="flex-1 font-body text-[13px] text-danger">{error}</Text>
        </View>
      ) : null}

      <Input
        label="Alamat Email"
        leftIcon="mail-outline"
        placeholder="nama@email.com"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        required
      />

      <Input
        label="Kata Sandi"
        leftIcon="lock-closed-outline"
        placeholder="Masukkan kata sandi"
        secureTextEntry
        passwordToggle
        autoCapitalize="none"
        autoComplete="password"
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={() => void handleSubmit()}
        returnKeyType="done"
        required
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Lupa kata sandi"
        onPress={() =>
          router.push({
            pathname: '/(auth)/forgot-password' as never,
            params: email.trim() ? { email: email.trim() } : undefined,
          })
        }
        className="self-end py-0.5 active:opacity-75"
      >
        <Text className="font-semibold text-[12.5px] text-leaf dark:text-leaf-dark">
          Lupa kata sandi?
        </Text>
      </Pressable>

      <Button
        label="Masuk ke PlantLog"
        rightIcon="arrow-forward"
        onPress={() => void handleSubmit()}
        loading={submitting}
        fullWidth
        className="mt-1"
      />

      <View className="flex-row items-center gap-3 py-1">
        <View className="h-px flex-1 bg-line dark:bg-line-dark" />
        <Text className="font-mono text-[10px] uppercase tracking-wider text-muted dark:text-muted-dark">
          atau
        </Text>
        <View className="h-px flex-1 bg-line dark:bg-line-dark" />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Masuk dengan Google"
        disabled={googleSubmitting || submitting}
        onPress={() => void handleGoogleSignIn()}
        className="min-h-12 flex-row items-center justify-center gap-2.5 rounded-xl border border-border bg-paper px-4 py-3 active:opacity-80 dark:border-border-dark dark:bg-canvas-dark"
      >
        <GoogleLogo size={18} />
        <Text className="font-bold text-[14px] text-ink dark:text-ink-dark">
          {googleSubmitting ? 'Menghubungkan ke Google...' : 'Masuk dengan Google'}
        </Text>
      </Pressable>
    </AuthShell>
  );
}
