"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Eye,
  Flame,
  MapPin,
  MessageCircle,
  PackagePlus,
  Sparkles,
} from "lucide-react";
import { motion } from "framer-motion";
import { api } from "@/lib/minimooch/client";
import { useAuth } from "./auth-context";
import { MoochieCoin } from "./icons";
import { ListingDialog } from "./listing-dialog";
import { openChatWith } from "./chat-view";
import { TILES, type Tile } from "./data";
import { useToast } from "@/hooks/use-toast";

/** A live listing row as returned by /api/listings (badges pre-computed server-side) */
export type LiveListing = {
  id: string;
  title: string;
  category: string;
  condition: string;
  location: string;
  price: number;
  photo: string | null;
  ownerId: string;
  ownerName: string;
  ownerCity: string;
  views: number;
  ageHours: number;
  hot: boolean;
  isNew: boolean;
};

/** "just now · 12m ago · 3h ago · 2d ago" */
export function timeAgo(ageHours: number): string {
  if (ageHours < 1) return "just now";
  const m = Math.round(ageHours * 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(ageHours);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

/* ════════════════════════════════════════════════════════════════════════
   CategoryView — entry point mounted by page.tsx for view === "category".
   Resolves the #/c/<slug> hash to a home tile; falls back gracefully.
   ════════════════════════════════════════════════════════════════════════ */
export function CategoryView() {
  const { categorySlug, go } = useAuth();
  const tile = useMemo(
    () => TILES.find((t) => t.id === categorySlug) ?? null,
    [categorySlug]
  );

  if (!tile) {
    return (
      <div className="mt-10 rounded-[26px] bg-white p-10 text-center shadow-[0_4px_28px_rgba(34,63,123,0.07)]">
        <p className="text-lg font-bold text-mm-navy">
          This category took a nap
        </p>
        <p className="mt-1 text-sm font-semibold text-mm-navy2">
          We couldn&apos;t find it — it may have been renamed.
        </p>
        <button
          onClick={() => go("home")}
          className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-mm-btn px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to home
        </button>
      </div>
    );
  }

  return <CategoryPage key={tile.id} tile={tile} />;
}

/* ════════════════════════════════════════════════════════════════════════
   CategoryPage — one full page per category:
     · header with the tile icon + live item count
     · Trending / Newest switch (the trend engine is server-side)
     · responsive card grid with 🔥 HOT · NEW · views · time-ago badges
     · every card counts a view when it scrolls into view
     · Chat + Request Claim straight from the card
     · "Post to this category" — new items land here automatically
   ════════════════════════════════════════════════════════════════════════ */
function CategoryPage({ tile }: { tile: Tile }) {
  const { me, go, refresh } = useAuth();
  const { toast } = useToast();
  const [sort, setSort] = useState<"trending" | "newest">("trending");
  const [items, setItems] = useState<LiveListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api<{ listings: LiveListing[] }>(
        `/api/listings?category=${encodeURIComponent(tile.category)}&sort=${sort}&take=48`
      );
      setItems(data.listings);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [tile.category, sort]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Chat with the owner of a card */
  const chatWith = (l: LiveListing) => {
    if (!me) {
      go("auth");
      toast({
        title: "Log in to chat with parents",
        description: "Create your free account — it takes one minute.",
      });
      return;
    }
    openChatWith(l.ownerId, l.ownerName);
    go("messages");
  };

  /** Claim = real Moochie transfer from the claimer to the item's owner */
  const requestClaim = async (l: LiveListing) => {
    if (!me) {
      go("auth");
      toast({
        title: "Create your account to claim",
        description: "New parents get 20 welcome Moochies — enough to start.",
      });
      return;
    }
    setClaiming(l.id);
    try {
      const res = await api<{ balance: number; ownerName: string }>(
        "/api/claim",
        {
          method: "POST",
          body: {
            title: l.title,
            price: l.price,
            ownerName: l.ownerName,
            ownerId: l.ownerId,
          },
        }
      );
      await refresh();
      await load(); // claimed items leave the feed instantly
      toast({
        title: "Reserved for you!",
        description: `"${l.title}" is yours — ${l.price} Moochies went to ${res.ownerName}. New balance: ${res.balance}.`,
      });
    } catch (e) {
      toast({
        title: "Claim failed",
        description: e instanceof Error ? e.message : "Please try again.",
      });
    } finally {
      setClaiming(null);
    }
  };

  const openPost = () => {
    if (!me) {
      go("auth");
      toast({
        title: "Create your account to share items",
        description: "New parents get 20 welcome Moochies instantly.",
      });
      return;
    }
    setListOpen(true);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      {/* ── Back + header ─────────────────────────────────────────────── */}
      <button
        onClick={() => go("home")}
        className="mt-1 inline-flex items-center gap-2 rounded-full bg-white/70 px-4 py-2 text-sm font-bold text-mm-navy transition-colors hover:bg-white"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All categories
      </button>

      <div className="mt-4 rounded-[26px] bg-white p-5 shadow-[0_4px_28px_rgba(34,63,123,0.07)] sm:p-7">
        <div className="flex items-center gap-4">
          <div
            className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-[20px] p-3 sm:h-[72px] sm:w-[72px] ${
              tile.bg === "pink" ? "bg-mm-pink" : "bg-mm-blue"
            }`}
          >
            <tile.icon className="h-full w-full" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-bold text-mm-navy sm:text-3xl">
              {tile.name}
            </h1>
            <p className="mt-1 text-sm font-semibold text-mm-navy2">
              {tile.category}
              <span className="text-mm-navy/40"> · </span>
              {tile.range}
              <span className="text-mm-navy/40"> · </span>
              {loading ? "…" : `${items.length} item${items.length === 1 ? "" : "s"} live`}
            </p>
          </div>
        </div>

        {/* ── Trending / Newest switch ──────────────────────────────────── */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-full bg-mm-bg p-1">
            <button
              onClick={() => setSort("trending")}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-all sm:text-sm ${
                sort === "trending"
                  ? "bg-mm-btn text-white shadow"
                  : "text-mm-navy hover:text-mm-btn"
              }`}
            >
              <Flame className="h-4 w-4" aria-hidden="true" />
              Trending
            </button>
            <button
              onClick={() => setSort("newest")}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-all sm:text-sm ${
                sort === "newest"
                  ? "bg-mm-btn text-white shadow"
                  : "text-mm-navy hover:text-mm-btn"
              }`}
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Newest
            </button>
          </div>
          <button
            onClick={openPost}
            className="inline-flex items-center gap-2 rounded-full bg-mm-navy px-4 py-2.5 text-xs font-bold text-white transition-transform hover:scale-[1.03] sm:text-sm"
          >
            <PackagePlus className="h-4 w-4" aria-hidden="true" />
            Post to {tile.name}
          </button>
        </div>

        <p className="mt-3 text-xs font-semibold text-mm-navy2">
          {sort === "trending"
            ? "Ranked by live views and freshness — what parents are eyeing right now floats to the top."
            : "Latest uploads first — the last parent who posted is the first you see."}
        </p>

        {/* ── Items grid ────────────────────────────────────────────────── */}
        {loading ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-72 animate-pulse rounded-[22px] bg-mm-bg"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="mt-5 rounded-[22px] bg-mm-bg px-6 py-12 text-center">
            <tile.icon className="mx-auto h-14 w-14 opacity-40" />
            <p className="mt-3 font-bold text-mm-navy">
              Nothing in {tile.name} yet
            </p>
            <p className="mx-auto mt-1 max-w-sm text-sm font-semibold text-mm-navy2">
              Be the first — post an item and every parent browsing{" "}
              {tile.category} will see it instantly. You earn +2 Moochies.
            </p>
            <button
              onClick={openPost}
              className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-mm-btn px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover"
            >
              <PackagePlus className="h-4 w-4" aria-hidden="true" />
              Post the first item
            </button>
          </div>
        ) : (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((l, i) => (
              <ItemCard
                key={l.id}
                listing={l}
                index={i}
                trending={sort === "trending"}
                tileIcon={tile.icon}
                tileBg={tile.bg}
                claiming={claiming === l.id}
                loggedIn={me !== null}
                onChat={() => chatWith(l)}
                onClaim={() => requestClaim(l)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Post an item — lands in this category automatically */}
      <ListingDialog open={listOpen} onOpenChange={setListOpen} />
    </motion.div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   ItemCard — photo, badges (🔥 HOT / NEW / views / age), claim & chat.
   Counts one view via IntersectionObserver the first time it's ≥40% visible.
   ════════════════════════════════════════════════════════════════════════ */
function ItemCard({
  listing: l,
  index,
  trending,
  tileIcon: Icon,
  tileBg,
  claiming,
  loggedIn,
  onChat,
  onClaim,
}: {
  listing: LiveListing;
  index: number;
  trending: boolean;
  tileIcon: Tile["icon"];
  tileBg: Tile["bg"];
  claiming: boolean;
  loggedIn: boolean;
  onChat: () => void;
  onClaim: () => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          void api("/api/listings/view", {
            method: "POST",
            body: { id: l.id },
          }).catch(() => undefined);
        }
      },
      { threshold: 0.4 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [l.id]);

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.05, 0.4) }}
      className="flex flex-col overflow-hidden rounded-[22px] bg-mm-bg shadow-[0_2px_14px_rgba(34,63,123,0.06)]"
    >
      {/* Photo */}
      <div
        className={`relative aspect-[4/3] w-full overflow-hidden ${
          tileBg === "pink" ? "bg-mm-pink" : "bg-mm-blue"
        }`}
      >
        {l.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={l.photo}
            alt={l.title}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-6 opacity-50">
            <Icon className="h-1/2 w-1/2" />
          </div>
        )}

        {/* Badge row */}
        <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
          {trending && l.hot && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E2543E] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow">
              <Flame className="h-3 w-3" aria-hidden="true" />
              Hot
            </span>
          )}
          {l.isNew && (
            <span className="rounded-full bg-mm-navy px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow">
              New
            </span>
          )}
        </div>
        {trending && (
          <span className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-xs font-bold text-mm-navy shadow">
            #{index + 1}
          </span>
        )}
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 text-[15px] font-bold leading-snug text-mm-navy">
            {l.title}
          </h3>
          <span className="flex shrink-0 items-center gap-1 text-base font-bold text-mm-navy">
            <MoochieCoin className="h-4.5 w-4.5" />
            {l.price}
          </span>
        </div>

        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs font-semibold text-mm-navy2">
          <span>{l.condition}</span>
          <span className="text-mm-navy/40">·</span>
          <span className="inline-flex items-center gap-0.5">
            <MapPin className="h-3 w-3" aria-hidden="true" />
            {l.location}
          </span>
        </p>

        <p className="mt-1 flex items-center gap-3 text-[11px] font-semibold text-mm-icon">
          <span className="inline-flex items-center gap-1">
            <Eye className="h-3 w-3" aria-hidden="true" />
            {l.views} view{l.views === 1 ? "" : "s"}
          </span>
          <span>{timeAgo(l.ageHours)}</span>
        </p>

        {/* Actions */}
        <div className="mt-3.5 flex items-center gap-2 pt-1">
          <button
            onClick={onChat}
            aria-label={`Chat with ${l.ownerName}`}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mm-blue text-mm-navy transition-colors hover:bg-mm-bluebtn"
          >
            <MessageCircle className="h-4.5 w-4.5" />
          </button>
          <button
            disabled={claiming}
            onClick={onClaim}
            className="flex-1 rounded-full bg-mm-btn py-2.5 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover disabled:opacity-60"
          >
            {claiming ? "Claiming…" : loggedIn ? "Request Claim" : "Claim — log in"}
          </button>
        </div>
      </div>
    </motion.div>
  );
}
