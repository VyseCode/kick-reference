"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api-client";
import type { PublicUser } from "@/components/types";

type AuthState = {
  user: PublicUser | null;
  loading: boolean;
  refresh: () => Promise<void>;
  setUser: (u: PublicUser | null) => void;
  openAuth: (mode?: "login" | "register") => void;
  authOpen: boolean;
  authMode: "login" | "register";
  setAuthOpen: (v: boolean) => void;
  setAuthMode: (m: "login" | "register") => void;
};

const Ctx = createContext<AuthState>({
  user: null,
  loading: true,
  refresh: async () => {},
  setUser: () => {},
  openAuth: () => {},
  authOpen: false,
  authMode: "login",
  setAuthOpen: () => {},
  setAuthMode: () => {},
});

export function useAuth() {
  return useContext(Ctx);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");

  const refresh = useCallback(async () => {
    try {
      const data = await api.get<{ user: PublicUser | null }>("/api/auth/me");
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void refresh();
    }, 0);
    return () => window.clearTimeout(t);
  }, [refresh]);

  const openAuth = useCallback((mode: "login" | "register" = "login") => {
    setAuthMode(mode);
    setAuthOpen(true);
  }, []);

  return (
    <Ctx.Provider value={{ user, loading, refresh, setUser, openAuth, authOpen, authMode, setAuthOpen, setAuthMode }}>
      {children}
    </Ctx.Provider>
  );
}
