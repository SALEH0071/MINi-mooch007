"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, Flame, MapPin, Search, Sparkles, X } from "lucide-react";
import { motion } from "framer-motion";
import { api } from "@/lib/minimooch/client";
import { useAuth } from "./auth-context";
import { MoochieCoin } from "./icons";
import { StripArrow } from "./swaps-showcase";
import { timeAgo, type LiveListing } from "./category-page";

/* ════════════════════════════════════════════════════════════════════════
   SearchTrending — the upgraded "Search items" block:

   1. Live search over REAL user-uploaded listings (debounced 300 ms):
      matches title + location, ranked by the trending gravity score.
      Results drop down right under the bar with photo, price and badges.

   2. "Trending now" strip — the hottest items across ALL categories,
      ranked by the same server-side score. What parents are eyeing
      right now is always what you see first.
   ════════════════════════════════════════════════════════════════════════ */
export function SearchTrending({
  onChat,
}: {
  onChat: (l: LiveListing) => void;
}) {
  const { me, go } = useAuth();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LiveListing[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const [trending, setTrending] = useState<LiveListing[]>([]);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Trending strip — hottest across every category */
  useEffect(() => {
    let alive = true;
    api<{ listings: LiveListing[] }>("/api/listings?sort=trending&take=8")
      .then((d) => alive && setTrending(d.listings))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  /** Keep the strip arrows honest: dim the side that has nothing more to show */
  const updateArrows = useCallback(() => {
    const el = stripRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 12);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 12);
  }, []);

  useEffect(() => {
    updateArrows();
    const el = stripRef.current;
    if (!el) return;
    const onScroll = () => updateArrows();
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", updateArrows);
    return () => {
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", updateArrows);
    };
  }, [trending.length, updateArrows]);

  /** One press glides the products a generous page to the left or right */
  const scrollStrip = (dir: "prev" | "next") => {
    const el = stripRef.current;
    if (!el) return;
    const amount = Math.max(el.clientWidth * 0.62, 320);
    el.scrollBy({ left: dir === "next" ? amount : -amount, behavior: "smooth" });
  };

  /** Close the dropdown when clicking outside */
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  /** Debounced live search — 300 ms after the last keystroke */
  const runSearch = useCallback(async (q: string) => {
    if (q.trim().length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    try {
      const d = await api<{ listings: LiveListing[] }>(
        `/api/listings?q=${encodeURIComponent(q.trim())}&sort=trending&take=6`
      );
      setResults(d.listings);
    } catch {
      setResults([]);
    } finally {
      setSearching(false);
    }
  }, []);

  const onQueryChange = (v: string) => {
    setQuery(v);
    setOpen(true);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => void runSearch(v), 300);
  };

  const clear = () => {
    setQuery("");
    setResults([]);
    setOpen(false);
  };

  const openItem = (l: LiveListing) => {
    if (!me) {
      go("auth");
      return;
    }
    onChat(l);
  };

  const hasResults = query.trim().length >= 2;

  return (
    <div>
      {/* ── Search bar (same look as the mock-up) ─────────────────────── */}
      <div ref={boxRef} className="relative">
        <div className="flex h-13 items-center gap-3 rounded-2xl bg-mm-blue px-4 py-3.5 sm:px-6">
          <Search
            className="h-6 w-6 shrink-0 text-mm-navy/70"
            strokeWidth={2.6}
            aria-hidden="true"
          />
          <input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onFocus={() => setOpen(true)}
            aria-label="Search items"
            placeholder="Search items — teddy, stroller, bibs…"
            className="h-auto w-full border-0 bg-transparent p-0 text-lg font-bold text-mm-navy shadow-none outline-none placeholder:text-mm-navy/60 sm:text-xl"
          />
          {query && (
            <button
              onClick={clear}
              aria-label="Clear search"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-mm-navy/15 text-mm-navy transition-colors hover:bg-mm-navy/25"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* ── Live results dropdown ─────────────────────────────────────── */}
        {open && hasResults && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-[20px] bg-white shadow-[0_10px_40px_rgba(34,63,123,0.18)]"
          >
            {searching ? (
              <p className="px-5 py-5 text-sm font-semibold text-mm-navy2">
                Searching the community…
              </p>
            ) : results.length === 0 ? (
              <p className="px-5 py-5 text-sm font-semibold text-mm-navy2">
                No live items match &ldquo;{query.trim()}&rdquo; — try teddy,
                stroller, Austin…
              </p>
            ) : (
              <ul className="max-h-[340px] overflow-y-auto">
                {results.map((l) => (
                  <li key={l.id}>
                    <button
                      onClick={() => {
                        setOpen(false);
                        openItem(l);
                      }}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-mm-bg"
                    >
                      {/* Thumb */}
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-mm-pink">
                        {l.photo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={l.photo}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Search className="h-5 w-5 text-mm-navy/50" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-bold text-mm-navy">
                            {l.title}
                          </span>
                          {l.hot && (
                            <Flame
                              className="h-3.5 w-3.5 shrink-0 text-[#E2543E]"
                              aria-label="Trending"
                            />
                          )}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1.5 text-[11px] font-semibold text-mm-navy2">
                          <MapPin className="h-3 w-3" aria-hidden="true" />
                          {l.location}
                          <span className="text-mm-navy/40">·</span>
                          {timeAgo(l.ageHours)}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1 text-sm font-bold text-mm-navy">
                        <MoochieCoin className="h-4 w-4" />
                        {l.price}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="border-t border-mm-bg bg-mm-bg/60 px-5 py-2.5 text-[11px] font-semibold text-mm-navy2">
              Ranked by the trend engine — hottest first. Tap an item to chat
              with its owner.
            </p>
          </motion.div>
        )}
      </div>

      {/* ── Trending now strip ─────────────────────────────────────────── */}
      {trending.length > 0 && (
        <div className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <p className="flex items-center gap-1.5 text-sm font-bold text-mm-navy">
              <Flame className="h-4 w-4 text-[#E2543E]" aria-hidden="true" />
              Trending now
              <span className="text-xs font-semibold text-mm-navy2">
                — most-viewed across every category
              </span>
            </p>
            {/* Same decorated arrows as Latest uploads — glide the products */}
            <div className="flex shrink-0 items-center gap-2">
              <span
                className={`transition-opacity duration-200 ${
                  canPrev ? "opacity-100" : "pointer-events-none opacity-35"
                }`}
              >
                <StripArrow
                  dir="prev"
                  onClick={() => scrollStrip("prev")}
                  ariaLabel="Scroll products to the right"
                />
              </span>
              <span
                className={`transition-opacity duration-200 ${
                  canNext ? "opacity-100" : "pointer-events-none opacity-35"
                }`}
              >
                <StripArrow
                  dir="next"
                  onClick={() => scrollStrip("next")}
                  ariaLabel="Scroll products to the left"
                />
              </span>
            </div>
          </div>
          <div
            id="trending-strip"
            ref={stripRef}
            className="mm-scroll-x mt-3 flex gap-3 overflow-x-auto pb-2"
          >
            {trending.map((l, i) => (
              <button
                key={l.id}
                onClick={() => openItem(l)}
                className="group flex w-[180px] shrink-0 flex-col overflow-hidden rounded-[18px] bg-mm-bg text-left transition-transform hover:-translate-y-0.5 sm:w-[200px]"
              >
                <span className="relative flex aspect-[16/10] items-center justify-center overflow-hidden bg-mm-blue">
                  {l.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={l.photo}
                      alt={l.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      loading="lazy"
                    />
                  ) : (
                    <Sparkles className="h-8 w-8 text-mm-navy/40" />
                  )}
                  <span className="absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[11px] font-bold text-mm-navy">
                    {i + 1}
                  </span>
                  {l.isNew && (
                    <span className="absolute right-2 top-2 rounded-full bg-mm-navy px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
                      New
                    </span>
                  )}
                </span>
                <span className="flex flex-col gap-1 p-3">
                  <span className="truncate text-[13px] font-bold text-mm-navy">
                    {l.title}
                  </span>
                  <span className="flex items-center justify-between text-[11px] font-semibold text-mm-navy2">
                    <span className="flex items-center gap-1 text-mm-navy">
                      <MoochieCoin className="h-3.5 w-3.5" />
                      {l.price}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Eye className="h-3 w-3" aria-hidden="true" />
                      {l.views}
                    </span>
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
