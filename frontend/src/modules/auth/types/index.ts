import type { Session, User } from '@supabase/supabase-js';

export type UserRole = 'pembeli' | 'penjual';
export type AppMode = 'personal' | 'toko';

export type Profile = {
  id: string;
  email?: string;
  nama: string;
  no_hp: string | null;
  foto_profil?: string | null;
  peran: UserRole;
  created_at: string;
};

export type UpdateProfilePayload = {
  nama: string;
  no_hp: string | null;
  foto_profil?: string | null;
};

export type Alamat = {
  id: string;
  user_id: string;
  label: string;
  penerima: string;
  no_hp: string;
  alamat_lengkap: string;
  kota: string;
  provinsi: string;
  kode_pos: string | null;
  area_id: string | null;
  latitude: number | null;
  longitude: number | null;
  is_toko: boolean;
  created_at: string;
  updated_at: string;
};

export type AlamatPayload = {
  label: string;
  penerima: string;
  no_hp: string;
  alamat_lengkap: string;
  kota: string;
  provinsi: string;
  kode_pos?: string | null;
  area_id?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  is_toko?: boolean;
};

export type AuthContextValue = {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  role: UserRole | null;
  isAuthenticated: boolean;
  isSeller: boolean;
  hasStore: boolean;
  appMode: AppMode;
  isAppModeReady: boolean;
  isPreviewMode: boolean;
  isPasswordRecovery: boolean;
  isLoading: boolean;
  isProfileLoading: boolean;
  profileError: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signUp: (params: { nama: string; email: string; password: string }) => Promise<{
    needsEmailConfirmation: boolean;
  }>;
  signOut: () => Promise<void>;
  clearPasswordRecovery: () => void;
  enterPreviewMode: (role: UserRole) => void;
  setAppMode: (mode: AppMode) => Promise<void>;
  activateStore: () => Promise<void>;
  updateProfile: (payload: UpdateProfilePayload) => Promise<Profile>;
  refreshProfile: () => Promise<void>;
};
