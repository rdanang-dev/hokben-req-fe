"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  clearTokens,
  fetchOne,
  loadTokens,
  type ScopedPermission,
  type UserProfile,
} from "./api";

interface AuthCtx {
  user: UserProfile | null;
  loading: boolean;
  setUser: (u: UserProfile | null) => void;
  hasPermission: (code: string) => boolean;
}

const AuthContext = createContext<AuthCtx>({
  user: null,
  loading: true,
  setUser: () => {},
  hasPermission: () => false,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const setUser = useCallback((u: UserProfile | null) => {
    setUserState(u);
  }, []);

  useEffect(() => {
    Promise.resolve().then(() => {
      const { accessToken } = loadTokens();
      if (!accessToken) {
        setLoading(false);
        return;
      }
      fetchOne<UserProfile>("/auth/me")
        .then((me) => setUserState(me))
        .catch(() => {
          clearTokens();
          setUserState(null);
        })
        .finally(() => setLoading(false));
    });
  }, []);

  const hasPermission = useCallback(
    (code: string): boolean => {
      if (!user) return false;
      const perms: ScopedPermission[] = user.permissions ?? [];
      return perms.some((p) => p.c === code || p.c === "*.all");
    },
    [user]
  );

  return (
    <AuthContext.Provider value={{ user, loading, setUser, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
