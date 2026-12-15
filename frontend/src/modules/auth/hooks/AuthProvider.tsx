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
import type { Session } from '@supabase/supabase-js';
import {
  isApiConfigured,
  queryClient,
  setAuthTokenProvider,
  setUnauthorizedHandler,
} from '../../../core/api';
import { isSupabaseConfigured, supabase } from '../../../core/supabase';
import { asyncStorageAdapter } from '../../../core/supabase/storage';
import {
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

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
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
      // Fallback preview profile derived from Supabase user metadata when backend API URL is unset
      const meta = activeSession.user.user_metadata as { nama?: string } | undefined;
      setProfile({
        id: activeSession.user.id,
        email: activeSession.user.email,
        nama: meta?.nama || activeSession.user.email?.split('@')[0] || 'Pengguna',
        no_hp: null,
        peran: 'pembeli',
        created_at: activeSession.user.created_at,
      });
      setProfileError(null);
      return;
    }

    setIsProfileLoading(true);
    setProfileError(null);
    try {
      const me = await fetchMe();
      setProfile({
        ...me,
        email: me.email ?? activeSession.user.email,
      });
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Gagal memuat profil.');
    } finally {
      setIsProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    setAuthTokenProvider(() => sessionRef.current?.access_token ?? null);
    setUnauthorizedHandler(() => {
      if (isSupabaseConfigured) {
        void supabase.auth.signOut();
      }
      setSession(null);
      setProfile(null);
      queryClient.clear();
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
        return loadProfile(data.session ?? null);
      })
      .finally(() => {
        if (mounted) {
          setIsLoading(false);
        }
      });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      sessionRef.current = nextSession;
      if (!nextSession) {
        setProfile(null);
        setProfileError(null);
        queryClient.clear();
      } else {
        void loadProfile(nextSession);
      }
    });

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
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
      setSession(null);
      sessionRef.current = null;
      setProfile(null);
      setProfileError(null);
      queryClient.clear();
    }
  }, [isPreviewMode]);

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
      setProfile((prev) => ({
        ...updated,
        email: updated.email ?? prev?.email ?? sessionRef.current?.user.email,
      }));
      return updated;
    },
    [isPreviewMode, profile],
  );

  const refreshProfile = useCallback(async () => {
    if (isPreviewMode) return;
    await loadProfile(sessionRef.current);
  }, [isPreviewMode, loadProfile]);

  const activateStore = useCallback(async () => {
    setProfile((prev) =>
      prev
        ? { ...prev, peran: 'penjual' }
        : {
            id: sessionRef.current?.user.id ?? 'preview-user',
            email: sessionRef.current?.user.email ?? 'indah@plantlog.id',
            nama: 'Pengguna PlantLog',
            no_hp: null,
            peran: 'penjual',
            created_at: new Date().toISOString(),
          },
    );
    if (!isPreviewMode) {
      await loadProfile(sessionRef.current);
    }
  }, [isPreviewMode, loadProfile]);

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
      isLoading,
      isProfileLoading,
      profileError,
      signIn,
      signInWithGoogle,
      signUp,
      signOut,
      enterPreviewMode,
      setAppMode,
      activateStore,
      updateProfile,
      refreshProfile,
    };
  }, [
    activateStore,
    appMode,
    enterPreviewMode,
    isAppModeReady,
    isLoading,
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
