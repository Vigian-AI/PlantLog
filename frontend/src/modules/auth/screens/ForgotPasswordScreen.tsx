import { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useThemeColors } from '../../../shared/theme/colors';
import { Button, Input } from '../../../shared/ui';
import { AuthShell } from '../components/AuthShell';
import { requestPasswordReset, verifyPasswordResetOtp } from '../services/auth';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_COOLDOWN_SEC = 60;

export function ForgotPasswordScreen() {
  const { email: initialEmail } = useLocalSearchParams<{ email?: string }>();
  const { colors } = useThemeColors();

  const [email, setEmail] = useState(typeof initialEmail === 'string' ? initialEmail : '');
  const [submitting, setSubmitting] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [showOtpForm, setShowOtpForm] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleSendReset = async () => {
    setError(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError('Alamat email wajib diisi.');
      return;
    }
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setError('Format alamat email tidak valid.');
      return;
    }

    setSubmitting(true);
    try {
      await requestPasswordReset(cleanEmail);
      setSentTo(cleanEmail);
      setCooldown(RESEND_COOLDOWN_SEC);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal mengirim tautan reset kata sandi.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError(null);
    const targetEmail = (sentTo ?? email).trim().toLowerCase();
    if (!targetEmail || !otpCode.trim()) {
      setError('Masukkan kode verifikasi dari email Anda.');
      return;
    }

    setVerifyingOtp(true);
    try {
      await verifyPasswordResetOtp(targetEmail, otpCode);
      router.replace('/reset-password' as never);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Kode verifikasi tidak valid atau sudah kedaluwarsa.',
      );
    } finally {
      setVerifyingOtp(false);
    }
  };

  return (
    <AuthShell
      mode="forgot"
      headline="Lupa kata sandi akunmu?"
      description="Masukkan email yang terdaftar di PlantLog. Kami akan mengirimkan tautan pemulihan untuk mengatur ulang kata sandi."
    >
      {error ? (
        <View className="flex-row items-center gap-2 rounded-xl border border-danger/35 bg-danger/10 px-3.5 py-2.5">
          <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
          <Text className="flex-1 font-body text-[13px] text-danger">{error}</Text>
        </View>
      ) : null}

      {sentTo ? (
        <View className="gap-4">
          <View className="gap-2 rounded-2xl border border-leaf/35 bg-leaf/10 p-4">
            <View className="flex-row items-center gap-2">
              <Ionicons name="mail-open-outline" size={20} color={colors.leaf} />
              <Text className="font-bold text-[14px] text-ink dark:text-ink-dark">
                Tautan pemulihan terkirim
              </Text>
            </View>
            <Text className="font-body text-[13px] leading-5 text-moss dark:text-moss-dark">
              Periksa kotak masuk (atau folder spam) untuk email{' '}
              <Text className="font-bold text-ink dark:text-ink-dark">{sentTo}</Text>, lalu klik
              tautan reset kata sandi.
            </Text>
          </View>

          <Button
            label={
              cooldown > 0
                ? `Kirim Ulang dalam ${cooldown} detik`
                : 'Kirim Ulang Tautan Reset'
            }
            variant="secondary"
            icon="refresh-outline"
            disabled={cooldown > 0}
            loading={submitting}
            onPress={() => void handleSendReset()}
            fullWidth
          />

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setShowOtpForm((prev) => !prev);
              setError(null);
            }}
            className="items-center py-1"
          >
            <Text className="font-medium text-[13px] text-leaf dark:text-leaf-dark">
              {showOtpForm
                ? 'Sembunyikan input kode OTP'
                : 'Email berisi kode verifikasi (OTP)? Masukkan di sini'}
            </Text>
          </Pressable>

          {showOtpForm ? (
            <View className="gap-3 rounded-2xl border border-line bg-canvas p-3.5 dark:border-line-dark dark:bg-canvas-dark">
              <Input
                label="Kode Verifikasi (OTP)"
                leftIcon="key-outline"
                placeholder="Masukkan kode 6 digit dari email"
                keyboardType="number-pad"
                autoCapitalize="none"
                value={otpCode}
                onChangeText={setOtpCode}
                onSubmitEditing={() => void handleVerifyOtp()}
                returnKeyType="done"
              />
              <Button
                label="Verifikasi Kode"
                rightIcon="arrow-forward"
                loading={verifyingOtp}
                onPress={() => void handleVerifyOtp()}
                fullWidth
              />
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setSentTo(null);
              setShowOtpForm(false);
              setOtpCode('');
              setError(null);
            }}
            className="items-center py-1"
          >
            <Text className="font-body text-[12.5px] text-muted dark:text-muted-dark">
              Gunakan alamat email lain
            </Text>
          </Pressable>
        </View>
      ) : (
        <View className="gap-4">
          <Input
            label="Alamat Email Terdaftar"
            leftIcon="mail-outline"
            placeholder="nama@email.com"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
            onSubmitEditing={() => void handleSendReset()}
            returnKeyType="done"
            required
          />

          <Button
            label="Kirim Tautan Reset"
            rightIcon="send-outline"
            loading={submitting}
            onPress={() => void handleSendReset()}
            fullWidth
          />

          <View className="flex-row items-center justify-center gap-1 pt-1">
            <Text className="font-body text-[13px] text-muted dark:text-muted-dark">
              Ingat kata sandi?
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.replace('/(auth)/login')}
            >
              <Text className="font-bold text-[13px] text-leaf dark:text-leaf-dark">
                Masuk di sini
              </Text>
            </Pressable>
          </View>
        </View>
      )}
    </AuthShell>
  );
}
