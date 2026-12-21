import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { useThemeColors } from '../../../shared/theme/colors';
import { Button, Input } from '../../../shared/ui';
import { AuthShell } from '../components/AuthShell';
import { GoogleAuthButton } from '../components/GoogleAuthButton';
import { useAuth } from '../hooks/AuthProvider';

export function RegisterScreen() {
  const { signUp, signInWithGoogle } = useAuth();
  const { colors } = useThemeColors();
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleGoogleSignUp = async () => {
    setError(null);
    setSuccessMessage(null);
    setGoogleSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mendaftar dengan Google.');
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleSubmit = async () => {
    setError(null);
    setSuccessMessage(null);

    if (nama.trim().length < 2) {
      setError('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Masukkan alamat email yang valid.');
      return;
    }
    if (password.length < 6) {
      setError('Kata sandi minimal 6 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signUp({
        nama: nama.trim(),
        email: email.trim(),
        password,
      });

      if (result.needsEmailConfirmation) {
        setSuccessMessage(
          'Pendaftaran berhasil! Cek kotak masuk email Anda untuk konfirmasi akun sebelum masuk.',
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mendaftarkan akun.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      mode="register"
      headline="Mulai kebun kecilmu hari ini"
      description="Daftar gratis untuk berbelanja tanaman hias, melacak pesanan, dan mendokumentasikan jurnal pertumbuhan."
    >
      {error ? (
        <View className="flex-row items-center gap-2 rounded-xl border border-danger/35 bg-danger/10 px-3.5 py-2.5">
          <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
          <Text className="flex-1 font-body text-[13px] text-danger">{error}</Text>
        </View>
      ) : null}

      {successMessage ? (
        <View className="gap-3 rounded-xl border border-success/35 bg-success/10 px-3.5 py-3">
          <View className="flex-row items-start gap-2">
            <Ionicons name="checkmark-circle-outline" size={18} color={colors.success} />
            <Text className="flex-1 font-body text-[13px] leading-5 text-success">
              {successMessage}
            </Text>
          </View>
          <Button
            label="Ke Halaman Masuk"
            size="sm"
            onPress={() => router.replace('/(auth)/login')}
          />
        </View>
      ) : null}

      <Input
        label="Nama Lengkap"
        leftIcon="person-outline"
        placeholder="Indah Permata"
        autoCapitalize="words"
        value={nama}
        onChangeText={setNama}
        required
      />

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
        placeholder="Minimal 6 karakter"
        secureTextEntry
        passwordToggle
        autoCapitalize="none"
        value={password}
        onChangeText={setPassword}
        required
      />

      <Input
        label="Konfirmasi Kata Sandi"
        leftIcon="shield-checkmark-outline"
        placeholder="Ulangi kata sandi"
        secureTextEntry
        passwordToggle
        autoCapitalize="none"
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        onSubmitEditing={() => void handleSubmit()}
        returnKeyType="done"
        required
      />

      <Button
        label="Buat Akun PlantLog"
        rightIcon="arrow-forward"
        onPress={() => void handleSubmit()}
        loading={submitting}
        fullWidth
        className="mt-1"
      />

      <GoogleAuthButton
        label="Daftar dengan Google"
        loading={googleSubmitting}
        disabled={submitting}
        onPress={() => void handleGoogleSignUp()}
      />
    </AuthShell>
  );
}
