"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { authApi } from "./api";
import { tokenStore } from "./tokens";
import type { AuthResult, User } from "./types";

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

type AuthContextValue = {
  user: User | null;
  status: AuthStatus;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");

  useEffect(() => {
    let active = true;

    const stored = tokenStore.get();
    if (!stored.accessToken && !stored.refreshToken) {
      queueMicrotask(() => {
        if (active) setStatus("unauthenticated");
      });
    } else {
      authApi
        .me()
        .then((me) => {
          if (!active) return;
          setUser(me);
          setStatus("authenticated");
        })
        .catch(() => {
          if (!active) return;
          tokenStore.clear();
          setUser(null);
          setStatus("unauthenticated");
        });
    }

    const unsubscribe = tokenStore.subscribe((tokens) => {
      if (!tokens.accessToken) {
        setUser(null);
        setStatus("unauthenticated");
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const applyAuth = useCallback((result: AuthResult) => {
    tokenStore.set(result.accessToken, result.refreshToken);
    setUser(result.user);
    setStatus("authenticated");
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      applyAuth(await authApi.login(email, password));
    },
    [applyAuth],
  );

  const register = useCallback(
    async (email: string, password: string) => {
      applyAuth(await authApi.register(email, password));
    },
    [applyAuth],
  );

  const logout = useCallback(async () => {
    const { refreshToken } = tokenStore.get();
    if (refreshToken) {
      try {
        await authApi.logout(refreshToken);
      } catch {
        // Ignore logout failures; clear the local session regardless.
      }
    }
    tokenStore.clear();
    setUser(null);
    setStatus("unauthenticated");
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, status, login, register, logout }),
    [user, status, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
