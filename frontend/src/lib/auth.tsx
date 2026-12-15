import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, type ReactNode } from 'react';
import { api, ApiError, onUnauthorized } from './api';
import type { User } from './types';

/** 'error' means the server could not say whether we are signed in. */
export type AuthStatus = 'loading' | 'signed-in' | 'signed-out' | 'error';

export type Auth = {
  user: User | null;
  status: AuthStatus;
  signOut: () => Promise<void>;
  /** Call with the user returned by a successful sign-in. */
  setUser: (user: User) => Promise<void>;
  retry: () => void;
};

const AuthContext = createContext<Auth | null>(null);

const meKey = ['auth', 'me'];

async function fetchMe({ signal }: { signal: AbortSignal }): Promise<User | null> {
  try {
    return (await api.get<{ user: User }>('/auth/me', { signal })).user;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { data, isError, refetch } = useQuery({ queryKey: meKey, queryFn: fetchMe });

  const endSession = useCallback(() => {
    // The next person on this device must not see the previous person's cached data.
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'auth' });
    queryClient.setQueryData(meKey, null);
  }, [queryClient]);

  useEffect(() => onUnauthorized(endSession), [endSession]);

  const signOut = useCallback(async () => {
    await api.post('/auth/logout');
    await queryClient.cancelQueries();
    endSession();
  }, [queryClient, endSession]);

  const setUser = useCallback(
    async (user: User) => {
      // A /me request still in flight would answer "signed out" and undo the sign-in.
      await queryClient.cancelQueries({ queryKey: meKey });
      queryClient.setQueryData(meKey, user);
    },
    [queryClient],
  );

  let status: AuthStatus = isError ? 'error' : 'loading';
  if (data !== undefined) status = data ? 'signed-in' : 'signed-out';

  const value: Auth = {
    user: data ?? null,
    status,
    signOut,
    setUser,
    retry: () => void refetch(),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside AuthProvider');
  return auth;
}
