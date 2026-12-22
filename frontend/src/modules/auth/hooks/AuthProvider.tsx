import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { Linking, Platform } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import {
  isApiConfigured,
  isApiNetworkError,
  queryClient,
  setAuthTokenProvider,
  setUnauthorizedHandler,
} from '../../../core/api';
import { isSupabaseConfigured, supabase } from '../../../core/supabase';
import { asyncStorageAdapter } from '../../../core/supabase/storage';
import { setCartUserScope } from '../../pesanan/services/cartStore';
import { getMyStoreProfile } from '../../toko/services/storeService';
import {
  completeOAuthFromUrl,
  fetchMe,
  signInWithEmail,
  signInWithGoogleOAuth,
  signOutSession,
  signUpWithEmail,
  updateMe,
} from '../services/auth';
import type {
  AppMode,
  AuthContextValue,
  Profile,
  UpdateProfilePayload,
  UserRole,
} from '../types';

const APP_MODE_STORAGE_KEY = 'plantlog_app_mode';
const profileCacheKey = (userId: string) => `plantlog_profile_${userId}`;

async function readCachedProfile(userId: string): Promise<Profile | null> {
  try {
    const raw = await asyncStorageAdapter.getItem(profileCacheKey(userId));
    if (!raw) return null;
    return JSON.parse(raw) as Profile;
  } catch {
    return null;
  }
}

async function writeCachedProfile(profile: Profile): Promise<void> {
  try {
    await asyncStorageAdapter.setItem(profileCacheKey(profile.id), JSON.stringify(profile));
  } catch {
    // Abaikan kegagalan cache lokal
  }
}

async function fetchFallbackProfile(activeSession: Session): Promise<Profile> {
  const userId = activeSession.user.id;
  const cached = await readCachedProfile(userId);
  let resolvedRole: UserRole = cached?.peran ?? 'pembeli';
  let resolvedNama = cached?.nama;
  let resolvedNoHp = cached?.no_hp ?? null;
  let resolvedCreatedAt = cached?.created_at ?? activeSession.user.created_at;

  if (isSupabaseConfigured) {
    try {
      const [{ data: profileRow }, { data: storeRow }] = await Promise.all([
        supabase
          .from('profiles')
          .select('id,nama,no_hp,peran,created_at')
          .eq('id', userId)
          .maybeSingle(),
        supabase
          .from('toko_profil')
          .select('pemilik_id')
          .eq('pemilik_id', userId)
          .maybeSingle(),
      ]);

      if (profileRow) {
        resolvedNama = profileRow.nama || resolvedNama;
        resolvedNoHp = profileRow.no_hp ?? resolvedNoHp;
        resolvedCreatedAt = profileRow.created_at || resolvedCreatedAt;
        if (profileRow.peran === 'penjual') {
          resolvedRole = 'penjual';
        }
      }
      if (storeRow) {
        resolvedRole = 'penjual';
      }
    } catch {
      // Gunakan cache/metadata sesi jika Supabase juga tidak terjangkau
    }
  }

  const meta = activeSession.user.user_metadata as
    | { nama?: string; full_name?: string; name?: string; no_hp?: string }
    | undefined;
  return {
    id: userId,
    email: activeSession.user.email,
    nama:
      resolvedNama ||
      meta?.nama ||
      meta?.full_name ||
      meta?.name ||
      activeSession.user.email?.split('@')[0] ||
      'Pengguna',
    no_hp: resolvedNoHp ?? meta?.no_hp ?? null,
    peran: resolvedRole,
    created_at: resolvedCreatedAt,
  };
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location) {
      const hash = window.location.hash || '';
      const search = window.location.search || '';
      return hash.includes('type=recovery') || search.includes('type=recovery');
    }
    return false;
  });
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured);
  const [isProfileLoading, setIsProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [appMode, setAppModeState] = useState<AppMode>('personal');
  const [isAppModeReady, setIsAppModeReady] = useState(false);
  const sessionRef = useRef<Session | null>(null);

  useEffect(() => {
    let active = true;
    asyncStorageAdapter
      .getItem(APP_MODE_STORAGE_KEY)
      .then((saved) => {
        if (active && (saved === 'toko' || saved === 'personal')) {
          setAppModeState(saved);
        }
      })
      .finally(() => {
        if (active) setIsAppModeReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const setAppMode = useCallback(async (mode: AppMode) => {
    setAppModeState(mode);
    await asyncStorageAdapter.setItem(APP_MODE_STORAGE_KEY, mode);
  }, []);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const loadProfile = useCallback(async (activeSession: Session | null) => {
    if (!activeSession) {
      setProfile(null);
      setProfileError(null);
      return;
    }

    if (!isApiConfigured()) {
      const fallback = await fetchFallbackProfile(activeSession);
      setProfile(fallback);
      await writeCachedProfile(fallback);
      setProfileError(null);
      return;
    }

    setIsProfileLoading(true);
    setProfileError(null);
    try {
      const me = await fetchMe();
      let resolvedPeran: UserRole = me.peran;
      if (resolvedPeran !== 'penjual') {
        try {
          const myStore = await getMyStoreProfile(activeSession.access_token, activeSession.user.id);
          if (myStore) {
            resolvedPeran = 'penjual';
          }
        } catch {
          // Abaikan bila pengecekan toko gagal
        }
      }
      const nextProfile: Profile = {
        ...me,
        peran: resolvedPeran,
        email: me.email ?? activeSession.user.email,
      };
      setProfile(nextProfile);
      await writeCachedProfile(nextProfile);
    } catch (err) {
      if (isApiNetworkError(err)) {
        const fallback = await fetchFallbackProfile(activeSession);
        setProfile(fallback);
        await writeCachedProfile(fallback);
        setProfileError(null);
      } else {
        setProfileError(err instanceof Error ? err.message : 'Gagal memuat profil.');
      }
    } finally {
      setIsProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    setAuthTokenProvider(async () => {
      const current = sessionRef.current;
      const nowSec = Math.floor(Date.now() / 1000);
      if (current?.access_token && (!current.expires_at || current.expires_at - nowSec > 60)) {
        return current.access_token;
      }
      if (!isSupabaseConfigured) {
        return current?.access_token ?? null;
      }
      try {
        const { data } = await supabase.auth.getSession();
        let nextSession = data.session;
        if (nextSession?.expires_at && nextSession.expires_at - nowSec <= 60 && nextSession.refresh_token) {
          const refreshed = await supabase.auth.refreshSession();
          if (refreshed.data.session) {
            nextSession = refreshed.data.session;
          }
        }
        if (nextSession) {
          sessionRef.current = nextSession;
          setSession((prev) =>
            prev?.access_token === nextSession?.access_token ? prev : nextSession,
          );
          return nextSession.access_token;
        }
      } catch {
        // Kembalikan token yang tersedia bila pengecekan sesi gagal
      }
      return current?.access_token ?? null;
    });

    setUnauthorizedHandler(() => {
      // Jangan langsung signOut pada satu 401; verifikasi dulu apakah sesi Supabase benar-benar habis.
      if (!isSupabaseConfigured) {
        return;
      }
      void supabase.auth.refreshSession().then(({ data, error }) => {
        if (data.session) {
          sessionRef.current = data.session;
          setSession(data.session);
          return;
        }
        if (error) {
          void supabase.auth.signOut();
          sessionRef.current = null;
          setSession(null);
          setProfile(null);
          queryClient.clear();
        }
      });
    });

    return () => {
      setAuthTokenProvider(null);
      setUnauthorizedHandler(null);
    };
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setSession(data.session ?? null);
        sessionRef.current = data.session ?? null;
        setCartUserScope(data.session?.user?.id);
        return loadProfile(data.session ?? null);
      })
      .finally(() => {
        if (mounted) {
          setIsLoading(false);
        }
      });

    const { data: subscription } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      }
      setSession(nextSession);
      sessionRef.current = nextSession;
      setCartUserScope(nextSession?.user?.id);
      if (!nextSession) {
        setProfile(null);
        setProfileError(null);
        setIsPasswordRecovery(false);
        queryClient.clear();
      } else if (event !== 'TOKEN_REFRESHED') {
        void loadProfile(nextSession);
      }
    });

    const linkSub =
      Platform.OS !== 'web'
        ? Linking.addEventListener('url', ({ url }) => {
            void completeOAuthFromUrl(url).catch(() => undefined);
          })
        : null;

    if (Platform.OS !== 'web') {
      void Linking.getInitialURL()
        .then((url) => (url ? completeOAuthFromUrl(url) : undefined))
        .catch(() => undefined);
    }

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
      linkSub?.remove();
    };
  }, [loadProfile]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const nextSession = await signInWithEmail(email, password);
      setSession(nextSession);
      sessionRef.current = nextSession;
      await loadProfile(nextSession);
    },
    [loadProfile],
  );

  const signInWithGoogle = useCallback(async () => {
    await signInWithGoogleOAuth();
  }, []);

  const signUp = useCallback(
    async (params: { nama: string; email: string; password: string }) => {
      const result = await signUpWithEmail(params);
      if (result.session) {
        setSession(result.session);
        sessionRef.current = result.session;
        await loadProfile(result.session);
      }
      return { needsEmailConfirmation: result.needsEmailConfirmation };
    },
    [loadProfile],
  );

  const signOut = useCallback(async () => {
    try {
      if (!isPreviewMode) {
        await signOutSession();
      }
    } finally {
      setIsPreviewMode(false);
      setIsPasswordRecovery(false);
      setSession(null);
      sessionRef.current = null;
      setCartUserScope(null);
      setProfile(null);
      setProfileError(null);
      queryClient.clear();
    }
  }, [isPreviewMode]);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
  }, []);

  const enterPreviewMode = useCallback(
    (role: UserRole) => {
      if (isSupabaseConfigured) {
        return;
      }
      setIsPreviewMode(true);
      setProfileError(null);
      setProfile({
        id: 'preview-user',
        email: role === 'penjual' ? 'kebun@plantlog.id' : 'indah@plantlog.id',
        nama: role === 'penjual' ? 'Indah (Admin Kebun)' : 'Indah Permata',
        no_hp: '081234567890',
        peran: role,
        created_at: new Date().toISOString(),
      });
      void setAppMode(role === 'penjual' ? 'toko' : 'personal');
    },
    [setAppMode],
  );

  const updateProfile = useCallback(
    async (payload: UpdateProfilePayload) => {
      if (isPreviewMode) {
        const next: Profile = {
          id: profile?.id ?? 'preview-user',
          email: profile?.email ?? 'indah@plantlog.id',
          nama: payload.nama,
          no_hp: payload.no_hp,
          peran: profile?.peran ?? 'pembeli',
          created_at: profile?.created_at ?? new Date().toISOString(),
        };
        setProfile(next);
        return next;
      }
      const updated = await updateMe(payload);
      const nextProfile: Profile = {
        ...updated,
        email: updated.email ?? profile?.email ?? sessionRef.current?.user.email,
      };
      setProfile(nextProfile);
      await writeCachedProfile(nextProfile);
      return updated;
    },
    [isPreviewMode, profile],
  );

  const refreshProfile = useCallback(async () => {
    if (isPreviewMode) return;
    await loadProfile(sessionRef.current);
  }, [isPreviewMode, loadProfile]);

  const activateStore = useCallback(async () => {
    const nextProfile: Profile = profile
      ? { ...profile, peran: 'penjual' }
      : {
          id: sessionRef.current?.user.id ?? 'preview-user',
          email: sessionRef.current?.user.email ?? 'indah@plantlog.id',
          nama: 'Pengguna PlantLog',
          no_hp: null,
          peran: 'penjual',
          created_at: new Date().toISOString(),
        };
    setProfile(nextProfile);
    if (!isPreviewMode && nextProfile.id !== 'preview-user') {
      await writeCachedProfile(nextProfile);
      await loadProfile(sessionRef.current);
      setProfile((prev) => (prev ? { ...prev, peran: 'penjual' } : nextProfile));
    }
  }, [isPreviewMode, loadProfile, profile]);

  const value = useMemo<AuthContextValue>(() => {
    const role = profile?.peran ?? null;
    const hasStore = role === 'penjual';
    const effectiveMode: AppMode = hasStore ? appMode : 'personal';
    return {
      session,
      user: session?.user ?? null,
      profile,
      role,
      isAuthenticated: Boolean(session) || isPreviewMode,
      isSeller: hasStore,
      hasStore,
      appMode: effectiveMode,
      isAppModeReady,
      isPreviewMode,
      isPasswordRecovery,
      isLoading,
      isProfileLoading,
      profileError,
      signIn,
      signInWithGoogle,
      signUp,
      signOut,
      clearPasswordRecovery,
      enterPreviewMode,
      setAppMode,
      activateStore,
      updateProfile,
      refreshProfile,
    };
  }, [
    activateStore,
    appMode,
    clearPasswordRecovery,
    enterPreviewMode,
    isAppModeReady,
    isLoading,
    isPasswordRecovery,
    isPreviewMode,
    isProfileLoading,
    profile,
    profileError,
    refreshProfile,
    session,
    setAppMode,
    signIn,
    signInWithGoogle,
    signOut,
    signUp,
    updateProfile,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus dipanggil di dalam AuthProvider.');
  }
  return ctx;
}
