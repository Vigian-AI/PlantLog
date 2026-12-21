import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useThemeColors } from '../../../shared/theme/colors';
import { Button, Input } from '../../../shared/ui';
import { AuthShell } from '../components/AuthShell';
import { GoogleAuthButton } from '../components/GoogleAuthButton';
import { useAuth } from '../hooks/AuthProvider';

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

      <GoogleAuthButton
        label="Masuk dengan Google"
        loading={googleSubmitting}
        disabled={submitting}
        onPress={() => void handleGoogleSignIn()}
      />
    </AuthShell>
  );
}
