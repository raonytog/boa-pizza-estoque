import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/features/shared/lib/supabase';
import {
  signInWithEmail,
  signOutSession,
  verifyAllowedSession,
} from '@/features/auth/services/authService';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  isRecoveryMode: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  clearRecoveryMode: () => void;
}

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);

  useEffect(() => {
    let active = true;

    verifyAllowedSession()
      .then((result) => {
        if (!active) return;
        setSession(result.session);
        setUser(result.user);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    if (!isSupabaseConfigured) {
      return () => {
        active = false;
      };
    }

    const { data: subscription } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;

      if (event === 'PASSWORD_RECOVERY') {
        setIsRecoveryMode(true);
        setSession(nextSession);
        setUser(nextSession?.user ?? null);
        setIsLoading(false);
        return;
      }

      if (event === 'SIGNED_OUT') {
        setSession(null);
        setUser(null);
        setIsRecoveryMode(false);
        setIsLoading(false);
        return;
      }

      if (nextSession) {
        setSession(nextSession);
        setUser(nextSession.user);
      }
      setIsLoading(false);
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await signInWithEmail(email, password);
    setSession(result.session);
    setUser(result.user);
  }, []);

  const signOut = useCallback(async () => {
    await signOutSession();
    setSession(null);
    setUser(null);
    setIsRecoveryMode(false);
  }, []);

  const clearRecoveryMode = useCallback(() => {
    setIsRecoveryMode(false);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user,
      isLoading,
      isRecoveryMode,
      signIn,
      signOut,
      clearRecoveryMode,
    }),
    [session, user, isLoading, isRecoveryMode, signIn, signOut, clearRecoveryMode],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider');
  }
  return context;
}
