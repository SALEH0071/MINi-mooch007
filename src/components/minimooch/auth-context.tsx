"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { api, getToken, setToken, type Overview } from "@/lib/minimooch/client";

export type View =
  | "home"
  | "auth"
  | "profile"
  | "support"
  | "messages"
  | "privacy"
  | "terms"
  | "category";

type AuthContextValue = {
  me: Overview | null;
  loading: boolean;
  view: View;
  /** category slug when view === "category" (e.g. "teddy" from #/c/teddy) */
  categorySlug: string | null;
  go: (v: View, slug?: string) => void;
  refresh: () => Promise<void>;
  loginWith: (token: string) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/** #/c/teddy → category page for the "teddy" tile */
const CATEGORY_HASH = /^#\/c\/([a-z0-9-]+)$/i;

function viewFromHash(): { view: View; slug: string | null } {
  const h = typeof window !== "undefined" ? window.location.hash : "";
  const m = CATEGORY_HASH.exec(h);
  if (m) return { view: "category", slug: m[1].toLowerCase() };
  if (h === "#/auth") return { view: "auth", slug: null };
  if (h === "#/profile") return { view: "profile", slug: null };
  if (h === "#/support") return { view: "support", slug: null };
  if (h === "#/messages") return { view: "messages", slug: null };
  if (h === "#/privacy") return { view: "privacy", slug: null };
  if (h === "#/terms") return { view: "terms", slug: null };
  return { view: "home", slug: null };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [me, setMe] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<View>("home");
  const [categorySlug, setCategorySlug] = useState<string | null>(null);

  /** hash-based router so every view has a shareable URL */
  useEffect(() => {
    const apply = () => {
      const r = viewFromHash();
      setView(r.view);
      setCategorySlug(r.slug);
    };
    apply();
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
  }, []);

  const go = useCallback((v: View, slug?: string) => {
    const hash =
      v === "home"
        ? "#/"
        : v === "category"
          ? `#/c/${slug ?? ""}`
          : `#/${v}`;
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    } else {
      setView(v);
      setCategorySlug(slug ?? null);
    }
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, []);

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setMe(null);
      setLoading(false);
      return;
    }
    try {
      const data = await api<Overview>("/api/me");
      setMe(data);
    } catch {
      setToken(null);
      setMe(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const loginWith = useCallback(
    async (token: string) => {
      setToken(token);
      await refresh();
    },
    [refresh]
  );

  const logout = useCallback(() => {
    setToken(null);
    setMe(null);
    go("home");
    router.refresh();
  }, [go, router]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  /** dialogs and panels can request a wallet refresh */
  useEffect(() => {
    const h = () => {
      void refresh();
    };
    window.addEventListener("mm-refresh", h);
    return () => window.removeEventListener("mm-refresh", h);
  }, [refresh]);

  const value = useMemo(
    () => ({ me, loading, view, categorySlug, go, refresh, loginWith, logout }),
    [me, loading, view, categorySlug, go, refresh, loginWith, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
