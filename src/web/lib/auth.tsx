import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "./api";

export interface User {
  id: number;
  name: string;
  email: string;
  createdAt: string;
}

export interface Establishment {
  id: number;
  name: string;
  slug: string;
  city: string;
  whatsapp: string | null;
  isOpen: boolean;
  serviceFeePercent: number;
  kdsAttentionMin: number;
  kdsLateMin: number;
  createdAt: string;
}

interface AuthState {
  user: User | null;
  establishment: Establishment | null;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [establishment, setEstablishment] = useState<Establishment | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await api<{ user: User | null; establishment: Establishment | null }>(
        "/api/auth/me",
      );
      setUser(data.user);
      setEstablishment(data.establishment);
    } catch {
      setUser(null);
      setEstablishment(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    try {
      await api("/api/auth/logout", { method: "POST", body: "{}" });
    } catch {
      /* ignore */
    }
    setUser(null);
    setEstablishment(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, establishment, loading, refresh, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth fora do AuthProvider");
  return ctx;
}
