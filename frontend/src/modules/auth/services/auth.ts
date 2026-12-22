import * as ExpoLinking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { api } from '../../../core/api';
import { isSupabaseConfigured, supabase } from '../../../core/supabase';
import type { Profile, UpdateProfilePayload } from '../types';

WebBrowser.maybeCompleteAuthSession();

function assertSupabaseConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Konfigurasi Supabase belum diisi. Atur EXPO_PUBLIC_SUPABASE_URL dan EXPO_PUBLIC_SUPABASE_ANON_KEY di .env.',
    );
  }
}

export async function signInWithEmail(email: string, password: string) {
  assertSupabaseConfigured();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) {
    throw new Error(translateAuthError(error.message));
  }
  return data.session;
}

export async function signInWithGoogleOAuth() {
  assertSupabaseConfigured();
  const redirectTo =
    Platform.OS === 'web' && typeof window !== 'undefined'
      ? window.location.origin
      : ExpoLinking.createURL('auth/callback');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      skipBrowserRedirect: Platform.OS !== 'web',
    },
  });
  if (error) {
    throw new Error(translateAuthError(error.message));
  }
  if (Platform.OS !== 'web' && data?.url) {
    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type === 'success' && result.url) {
      await completeOAuthFromUrl(result.url);
    } else if (result.type === 'cancel' || result.type === 'dismiss') {
      throw new Error('Login Google dibatalkan.');
    }
  }
}

export async function completeOAuthFromUrl(rawUrl: string): Promise<void> {
  if (!isSupabaseConfigured || !rawUrl) {
    return;
  }
  const parsed = new URL(rawUrl);
  const hash = parsed.hash.startsWith('#') ? parsed.hash.slice(1) : parsed.hash;
  const hashParams = hash ? new URLSearchParams(hash) : null;

  const oauthError =
    parsed.searchParams.get('error_description') ||
    parsed.searchParams.get('error') ||
    hashParams?.get('error_description') ||
    hashParams?.get('error');
  if (oauthError) {
    throw new Error(translateAuthError(oauthError));
  }

  const code = parsed.searchParams.get('code');
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      throw new Error(translateAuthError(error.message));
    }
    return;
  }

  if (!hashParams) {
    return;
  }
  const accessToken = hashParams.get('access_token');
  const refreshToken = hashParams.get('refresh_token');
  if (accessToken && refreshToken) {
    const { error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (error) {
      throw new Error(translateAuthError(error.message));
    }
  }
}

export async function signUpWithEmail(params: {
  nama: string;
  email: string;
  password: string;
}) {
  assertSupabaseConfigured();
  const { data, error } = await supabase.auth.signUp({
    email: params.email.trim().toLowerCase(),
    password: params.password,
    options: {
      data: {
        nama: params.nama.trim(),
      },
    },
  });
  if (error) {
    throw new Error(translateAuthError(error.message));
  }
  return {
    session: data.session,
    needsEmailConfirmation: !data.session,
  };
}

export async function signOutSession() {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(error.message);
  }
}

export async function requestPasswordReset(email: string): Promise<void> {
  assertSupabaseConfigured();
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) {
    throw new Error('Alamat email wajib diisi.');
  }
  const redirectTo =
    Platform.OS === 'web' && typeof window !== 'undefined'
      ? `${window.location.origin}/reset-password`
      : 'plantlog://reset-password';

  const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
    redirectTo,
  });
  if (error) {
    throw new Error(translateAuthError(error.message));
  }
}

export async function verifyPasswordResetOtp(email: string, otp: string) {
  assertSupabaseConfigured();
  const cleanEmail = email.trim().toLowerCase();
  const cleanOtp = otp.trim();
  if (!cleanEmail || !cleanOtp) {
    throw new Error('Email dan kode verifikasi wajib diisi.');
  }
  const { data, error } = await supabase.auth.verifyOtp({
    email: cleanEmail,
    token: cleanOtp,
    type: 'recovery',
  });
  if (error) {
    throw new Error(translateAuthError(error.message));
  }
  return data.session;
}

export async function updatePassword(newPassword: string): Promise<void> {
  assertSupabaseConfigured();
  if (!newPassword || newPassword.length < 6) {
    throw new Error('Kata sandi baru minimal 6 karakter.');
  }
  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });
  if (error) {
    throw new Error(translateAuthError(error.message));
  }
}

export async function fetchMe(): Promise<Profile> {
  return api.get<Profile>('/me');
}

export async function updateMe(payload: UpdateProfilePayload): Promise<Profile> {
  return api.put<Profile>('/me', payload);
}

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Email atau kata sandi tidak sesuai.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Email belum dikonfirmasi. Silakan cek kotak masuk email Anda.';
  }
  if (lower.includes('user already registered')) {
    return 'Email sudah terdaftar. Silakan masuk dengan akun Anda.';
  }
  if (lower.includes('password should be at least')) {
    return 'Kata sandi minimal 6 karakter.';
  }
  if (lower.includes('new password should be different')) {
    return 'Kata sandi baru tidak boleh sama dengan kata sandi lama.';
  }
  if (lower.includes('rate limit') || lower.includes('for security purposes')) {
    return 'Terlalu banyak permintaan. Tunggu sebentar sebelum mencoba lagi.';
  }
  if (lower.includes('token has expired') || lower.includes('invalid') && lower.includes('otp')) {
    return 'Kode atau tautan verifikasi tidak valid atau sudah kedaluwarsa.';
  }
  if (lower.includes('auth session missing')) {
    return 'Sesi pemulihan tidak ditemukan. Silakan minta tautan reset baru.';
  }
  return message;
}
