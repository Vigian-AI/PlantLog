import { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Platform, Text, View } from 'react-native';
import { isSupabaseConfigured, supabase } from '../../../core/supabase';
import { useThemeColors } from '../../../shared/theme/colors';
import { Button, Input } from '../../../shared/ui';
import { AuthShell } from '../components/AuthShell';
import { useAuth } from '../hooks/AuthProvider';
import { updatePassword } from '../services/auth';

export function ResetPasswordScreen() {
  const params = useLocalSearchParams<{
    code?: string;
    token_hash?: string;
    type?: string;
  }>();
  const { colors } = useThemeColors();
  const { session, clearPasswordRecovery, signOut } = useAuth();

  const [checkingSession, setCheckingSession] = useState(true);
  const [hasRecoverySession, setHasRecoverySession] = useState(Boolean(session));
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const codeParam = typeof params.code === 'string' ? params.code : undefined;
  const tokenHashParam = typeof params.token_hash === 'string' ? params.token_hash : undefined;
  const hasActiveSession = Boolean(session);

  useEffect(() => {
    let active = true;

    const resolveRecoverySession = async () => {
      if (!isSupabaseConfigured) {
        if (active) {
          setHasRecoverySession(false);
          setCheckingSession(false);
        }
        return;
      }

      try {
        // 1. Check if Supabase already established a session (e.g. via detectSessionInUrl or OTP verify)
        const { data: initial } = await supabase.auth.getSession();
        if (initial.session) {
          if (active) {
            setHasRecoverySession(true);
            setCheckingSession(false);
          }
          return;
        }

        // 2. Try PKCE code exchange (?code=...)
        const urlCode =
          codeParam ??
          (Platform.OS === 'web' && typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search).get('code') ?? undefined
            : undefined);
        if (urlCode) {
          const { data, error: exErr } = await supabase.auth.exchangeCodeForSession(urlCode);
          if (!exErr && data.session) {
            if (active) {
              setHasRecoverySession(true);
              setCheckingSession(false);
            }
            return;
          }
        }

        // 3. Try token_hash recovery verification (?token_hash=...&type=recovery)
        const urlTokenHash =
          tokenHashParam ??
          (Platform.OS === 'web' && typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search).get('token_hash') ?? undefined
            : undefined);
        if (urlTokenHash) {
          const { data, error: verifyErr } = await supabase.auth.verifyOtp({
            token_hash: urlTokenHash,
            type: 'recovery',
          });
          if (!verifyErr && data.session) {
            if (active) {
              setHasRecoverySession(true);
              setCheckingSession(false);
            }
            return;
          }
        }

        // 4. Fallback for hash tokens (#access_token=...&refresh_token=...&type=recovery)
        if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location.hash) {
          const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
          const accessToken = hashParams.get('access_token');
          const refreshToken = hashParams.get('refresh_token');
          if (accessToken && refreshToken) {
            const { data, error: setErr } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (!setErr && data.session) {
              if (active) {
                setHasRecoverySession(true);
                setCheckingSession(false);
              }
              return;
            }
          }
        }

        // 5. Re-check session once more in case onAuthStateChange finished processing
        const { data: finalCheck } = await supabase.auth.getSession();
        if (active) {
          setHasRecoverySession(Boolean(finalCheck.session));
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Tautan pemulihan tidak valid atau sudah kedaluwarsa.',
          );
          setHasRecoverySession(false);
        }
      } finally {
        if (active) {
          setCheckingSession(false);
        }
      }
    };

    void resolveRecoverySession();
    return () => {
      active = false;
    };
  }, [codeParam, hasActiveSession, tokenHashParam]);

  const handleSubmit = async () => {
    setError(null);
    if (!newPassword || newPassword.length < 6) {
      setError('Kata sandi baru minimal 6 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      await updatePassword(newPassword);
      clearPasswordRecovery();
      setCompleted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui kata sandi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoToLogin = async () => {
    clearPasswordRecovery();
    await signOut();
    router.replace('/(auth)/login');
  };

  const handleContinueToApp = () => {
    clearPasswordRecovery();
    router.replace('/');
  };

  return (
    <AuthShell
      mode="reset"
      headline="Atur kata sandi baru"
      description="Buat kata sandi baru yang kuat untuk mengamankan akun PlantLog Anda."
    >
      {error ? (
        <View className="flex-row items-center gap-2 rounded-xl border border-danger/35 bg-danger/10 px-3.5 py-2.5">
          <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
          <Text className="flex-1 font-body text-[13px] text-danger">{error}</Text>
        </View>
      ) : null}

      {checkingSession ? (
        <View className="items-center gap-3 py-8">
          <ActivityIndicator color={colors.leaf} />
          <Text className="font-body text-[13px] text-muted dark:text-muted-dark">
            Memverifikasi tautan pemulihan...
          </Text>
        </View>
      ) : completed ? (
        <View className="gap-4">
          <View className="gap-2 rounded-2xl border border-leaf/35 bg-leaf/10 p-4">
            <View className="flex-row items-center gap-2">
              <Ionicons name="checkmark-circle-outline" size={22} color={colors.leaf} />
              <Text className="font-bold text-[15px] text-ink dark:text-ink-dark">
                Kata sandi berhasil diperbarui
              </Text>
            </View>
            <Text className="font-body text-[13px] leading-5 text-moss dark:text-moss-dark">
              Anda sekarang dapat langsung melanjutkan ke PlantLog atau masuk ulang menggunakan
              kata sandi baru.
            </Text>
          </View>

          <Button
            label="Lanjut ke Beranda"
            rightIcon="arrow-forward"
            onPress={handleContinueToApp}
            fullWidth
          />
          <Button
            label="Masuk Ulang dengan Kata Sandi Baru"
            variant="secondary"
            onPress={() => void handleGoToLogin()}
            fullWidth
          />
        </View>
      ) : !hasRecoverySession ? (
        <View className="gap-4">
          <View className="gap-2 rounded-2xl border border-warning/35 bg-warning/10 p-4">
            <View className="flex-row items-center gap-2">
              <Ionicons name="time-outline" size={20} color={colors.warning} />
              <Text className="font-bold text-[14px] text-ink dark:text-ink-dark">
                Tautan pemulihan tidak ditemukan atau kedaluwarsa
              </Text>
            </View>
            <Text className="font-body text-[13px] leading-5 text-moss dark:text-moss-dark">
              Silakan minta tautan reset kata sandi baru melalui halaman Lupa Kata Sandi.
            </Text>
          </View>

          <Button
            label="Minta Tautan Reset Baru"
            icon="mail-outline"
            onPress={() => router.replace('/(auth)/forgot-password' as never)}
            fullWidth
          />
        </View>
      ) : (
        <View className="gap-4">
          <Input
            label="Kata Sandi Baru"
            leftIcon="lock-closed-outline"
            placeholder="Minimal 6 karakter"
            secureTextEntry
            passwordToggle
            autoCapitalize="none"
            autoComplete="new-password"
            value={newPassword}
            onChangeText={setNewPassword}
            required
          />

          <Input
            label="Konfirmasi Kata Sandi Baru"
            leftIcon="shield-checkmark-outline"
            placeholder="Ulangi kata sandi baru"
            secureTextEntry
            passwordToggle
            autoCapitalize="none"
            autoComplete="new-password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            onSubmitEditing={() => void handleSubmit()}
            returnKeyType="done"
            required
          />

          <Button
            label="Simpan Kata Sandi Baru"
            icon="checkmark-circle-outline"
            loading={submitting}
            onPress={() => void handleSubmit()}
            fullWidth
          />
        </View>
      )}
    </AuthShell>
  );
}
