"use client";

/** ── Shared client types (mirror of the API responses) ─────────────────── */
export type MeUser = {
  id: string;
  name: string;
  email: string;
  city: string;
  /** short tagline shown on the profile banner */
  bio?: string;
  /** profile photo (client-cropped data URL) — null until the user sets one */
  avatar?: string | null;
  /** profile cover photo (client-cropped data URL) */
  cover?: string | null;
  balance: number;
  provider: string;
  emailVerified?: boolean;
  /** false until the "You won 20 Moochies" celebration has been shown */
  welcomeSeen?: boolean;
  createdAt: string;
};

export type Txn = {
  id: string;
  amount: number;
  type: string;
  note: string | null;
  counterparty: string | null;
  createdAt: string;
};

export type Notif = {
  id: string;
  title: string;
  body: string;
  kind: string;
  read: boolean;
  createdAt: string;
};

export type MyListing = {
  id: string;
  title: string;
  category: string;
  condition: string;
  location: string;
  price: number;
  photo?: string | null;
  status: string;
  createdAt: string;
};

export type EarnedBadge = {
  key: string;
  earnedAt: string;
};

export type Overview = {
  user: MeUser;
  listings: MyListing[];
  transactions: Txn[];
  notifications: Notif[];
  unread: number;
  unreadMessages: number;
  stats: {
    txns: number;
    listingsCount: number;
    claimsMade: number;
    transfersIn: number;
    /** true when the account received the +20 welcome bonus */
    hasWelcomeBonus?: boolean;
  };
  /** badges the user owns (keys in BADGE_DEFS order of unlocking) */
  badges: EarnedBadge[];
  /** keys of badges whose unlock popup has not been shown yet */
  unseenBadgeKeys: string[];
  level: { name: string; next: string; toNext: number; progress: number };
};

export type CommunityUser = {
  id: string;
  name: string;
  email: string;
  city: string;
};

const TOKEN_KEY = "mm_token";

/**
 * ── Dual-backend support ─────────────────────────────────────────────────
 * By default the app uses its built-in Next.js API (SQLite, zero setup).
 * Set NEXT_PUBLIC_API_BASE (e.g. https://minimooch.com) to talk to the
 * PHP/MySQL backend instead — the paths below are translated to the
 * equivalent api/*.php endpoints, so the same UI runs on WordPress hosting.
 */
const PHP_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? "").replace(/\/+$/, "");

const PHP_ENDPOINTS: Record<string, string> = {
  "/api/auth/register": "/api/auth.php?action=register",
  "/api/auth/login": "/api/auth.php?action=login",
  "/api/auth/verify": "/api/auth.php?action=verify",
  "/api/auth/resend": "/api/auth.php?action=resend",
  "/api/auth/google": "/api/auth.php?action=google",
  "/api/me": "/api/me.php",
  "/api/notifications/read": "/api/me.php", // POST = mark notifications read
  "/api/moochies/purchase": "/api/purchase.php",
  "/api/moochies/confirm": "/api/confirm.php",
  "/api/moochies/transfer": "/api/transfer.php",
  "/api/listings": "/api/misc.php?endpoint=listings",
  "/api/claim": "/api/misc.php?endpoint=claim",
  "/api/community": "/api/misc.php?endpoint=community",
  "/api/messages": "/api/misc.php?endpoint=messages",
  "/api/support": "/api/misc.php?endpoint=support",
};

function endpointFor(path: string): string {
  if (!PHP_BASE) return path;
  const q = path.indexOf("?");
  const pure = q === -1 ? path : path.slice(0, q);
  const query = q === -1 ? "" : path.slice(q);
  const target = PHP_ENDPOINTS[pure];
  if (!target) return path;
  if (query) {
    const sep = target.includes("?") ? "&" : "?";
    return PHP_BASE + target + sep + query.slice(1);
  }
  return PHP_BASE + target;
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
  else window.localStorage.removeItem(TOKEN_KEY);
}

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown } = {}
): Promise<T> {
  const token = getToken();
  const res = await fetch(endpointFor(path), {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(
      (data as { error?: string }).error ?? "Something went wrong — try again."
    ) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return data as T;
}
