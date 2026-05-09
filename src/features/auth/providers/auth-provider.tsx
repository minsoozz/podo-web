import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';

import type { AuthSession } from '@/entities/auth/model/auth';
import { logoutApi } from '@/features/auth/api/auth-api';
import {
  deleteSessionValue,
  getSessionValue,
  setSessionValue,
} from '@/shared/lib/session-storage';

interface AuthContextValue {
  clearSession(): Promise<void>;
  isHydrated: boolean;
  isLoggedIn: boolean;
  logout(): Promise<void>;
  session: AuthSession | null;
  setSession(session: AuthSession): Promise<void>;
}

const SESSION_KEY = 'seat-exchange.session';

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [session, setSessionState] = useState<AuthSession | null>(null);

  useEffect(() => {
    void getSessionValue(SESSION_KEY)
      .then((value) => {
        if (!value) {
          return;
        }

        setSessionState(JSON.parse(value) as AuthSession);
      })
      .finally(() => setIsHydrated(true));
  }, []);

  const setSession = async (value: AuthSession) => {
    setSessionState(value);
    await setSessionValue(SESSION_KEY, JSON.stringify(value));
  };

  const clearSession = async () => {
    setSessionState(null);
    await deleteSessionValue(SESSION_KEY);
  };

  const logout = async () => {
    if (session) {
      try {
        await logoutApi(session.accessToken, session.refreshToken);
      } catch {
        // Local session should still be cleared even if remote logout fails.
      }
    }
    await clearSession();
  };

  return (
    <AuthContext.Provider
      value={{
        clearSession,
        isHydrated,
        isLoggedIn: Boolean(session),
        logout,
        session,
        setSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const value = useContext(AuthContext);

  if (!value) {
    throw new Error('useAuth must be used within AuthProvider');
  }

  return value;
}
