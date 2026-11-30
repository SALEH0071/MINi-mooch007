"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  MapPin,
  MessageCircle,
  Pause,
  Play,
} from "lucide-react";
import { motion } from "framer-motion";
import useEmblaCarousel from "embla-carousel-react";
import { api } from "@/lib/minimooch/client";
import { useAuth } from "./auth-context";
import { MoochieCoin } from "./icons";
import { useToast } from "@/hooks/use-toast";

export type FeedListing = {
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
};

export function useListingFeed() {
  const [listings, setListings] = useState<FeedListing[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      const data = await api<{ listings: FeedListing[] }>(
        "/api/listings?sort=newest&take=24"
      );
      setListings(data.listings);
    } catch {
      // feed stays empty on transient errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { listings, loading, reload };
}

function Photo({
  listing,
  className,
}: {
  listing: FeedListing;
  className?: string;
}) {
  if (listing.photo) {
    return (
       
      <img
        src={listing.photo}
        alt={listing.title}
        loading="lazy"
        className={className}
      />
    );
  }
  return (
    <div
      className={`${className ?? ""} flex items-center justify-center bg-gradient-to-br from-mm-pink to-mm-blue`}
      aria-label={listing.title}
    >
      <MoochieCoin className="h-12 w-12 opacity-80" />
    </div>
  );
}

/* ═══════════════ Latest uploads — flowing strip with beautiful arrows ═══════════════ */

function StripCard({ listing, onChat }: { listing: FeedListing; onChat: (l: FeedListing) => void }) {
  return (
    <div className="w-full">
      <div className="overflow-hidden rounded-[20px] bg-white shadow-[0_3px_18px_rgba(34,63,123,0.08)] transition-transform duration-300 hover:-translate-y-1">
        <div className="relative">
          <Photo listing={listing} className="aspect-square w-full object-cover" />
          <span className="absolute left-2.5 top-2.5 flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-mm-navy shadow-sm">
            <MoochieCoin className="h-3.5 w-3.5" />
            {listing.price}
          </span>
        </div>
        <div className="p-3">
          <p className="truncate text-[13px] font-bold text-mm-navy">{listing.title}</p>
          <p className="mt-0.5 flex items-center justify-between text-[11px] font-semibold text-mm-navy2">
            <span className="flex min-w-0 items-center gap-1">
              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{listing.location || listing.ownerCity}</span>
            </span>
            <button
              onClick={() => onChat(listing)}
              aria-label={`Chat with ${listing.ownerName} about ${listing.title}`}
              className="flex items-center gap-1 rounded-full bg-mm-blue/70 px-2 py-1 text-[10px] font-bold text-mm-navy transition-colors hover:bg-mm-bluebtn"
            >
              <MessageCircle className="h-3 w-3" aria-hidden="true" />
              Chat
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

/** Big, glossy arrow button — pink for "go back", blue for "go forward".
 *  Shared by Latest uploads, Search items trending strip and Swipe through the swaps. */
export function StripArrow({
  dir,
  onClick,
  ariaLabel,
}: {
  dir: "prev" | "next";
  onClick: () => void;
  ariaLabel: string;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={ariaLabel}
      className={`group flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white shadow-[0_6px_16px_rgba(34,63,123,0.28)] transition-all duration-200 hover:scale-110 hover:shadow-[0_8px_20px_rgba(34,63,123,0.38)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mm-navy active:scale-95 sm:h-12 sm:w-12 ${
        dir === "prev"
          ? "bg-gradient-to-br from-[#F7A8BC] via-mm-pink to-[#E88BA5]"
          : "bg-gradient-to-br from-mm-bluebtn via-[#7FA8E4] to-mm-icon"
      }`}
    >
      {dir === "prev" ? (
        <ArrowRight className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-0.5" strokeWidth={2.8} />
      ) : (
        <ArrowLeft className="h-5 w-5 transition-transform duration-200 group-hover:-translate-x-0.5" strokeWidth={2.8} />
      )}
    </button>
  );
}

export function LatestSwaps({
  listings,
  onChat,
}: {
  listings: FeedListing[];
  onChat: (l: FeedListing) => void;
}) {
  const [paused, setPaused] = useState(false);
  const [emblaRef, embla] = useEmblaCarousel({
    loop: true,
    align: "start",
    dragFree: true,
  });
  const hoverRef = useRef(false);

  const scrollPrev = useCallback(() => embla?.scrollPrev(), [embla]);
  const scrollNext = useCallback(() => embla?.scrollNext(), [embla]);

  /** gentle autoplay: cards flow to the left every 3s, pauses while hovering */
  useEffect(() => {
    if (!embla || listings.length === 0) return;
    const id = setInterval(() => {
      if (!hoverRef.current && !paused) embla.scrollNext();
    }, 3000);
    return () => clearInterval(id);
  }, [embla, listings.length, paused]);

  if (listings.length === 0) return null;

  return (
    <section
      aria-label="Latest uploads from parents"
      className="mt-10 sm:mt-12"
      onMouseEnter={() => (hoverRef.current = true)}
      onMouseLeave={() => (hoverRef.current = false)}
    >
      <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-3 px-1">
        <div>
          <h2 className="text-[22px] font-bold text-mm-navy sm:text-[26px]">
            Latest uploads from parents
          </h2>
          <p className="mt-1 text-sm font-semibold text-mm-navy2">
            Fresh items looking for a new home — flowing right to left.
          </p>
        </div>
        {/* Arrows — shown on every screen, matching the design mock-up */}
        <div className="flex shrink-0 items-center gap-2">
          <StripArrow
            dir="prev"
            onClick={scrollPrev}
            ariaLabel="Show previous items"
          />
          <StripArrow
            dir="next"
            onClick={scrollNext}
            ariaLabel="Show next items"
          />
          <button
            onClick={() => setPaused((v) => !v)}
            aria-label={paused ? "Resume the gallery" : "Pause the gallery"}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-mm-navy shadow-sm transition-colors hover:bg-mm-blue/60 sm:h-10 sm:w-10"
          >
            {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-[22px] py-1" ref={emblaRef}>
        <div className="flex gap-3.5 sm:gap-4">
          {listings.map((l) => (
            <div key={l.id} className="min-w-0 shrink-0 basis-[62%] sm:basis-[34%] md:basis-[28%] lg:basis-[22%] xl:basis-[18%]">
              <StripCard listing={l} onChat={onChat} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════ Browse carousel — swipe right → left ═══════════════════════ */

export function BrowseCarousel({
  listings,
  onChat,
}: {
  listings: FeedListing[];
  onChat: (l: FeedListing) => void;
}) {
  const { me, go, refresh } = useAuth();
  const { toast } = useToast();
  const [emblaRef, embla] = useEmblaCarousel({
    loop: true,
    align: "start",
    dragFree: false,
    skipSnaps: false,
  });
  const [selected, setSelected] = useState<FeedListing | null>(null);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);

  const scrollPrev = useCallback(() => embla?.scrollPrev(), [embla]);
  const scrollNext = useCallback(() => embla?.scrollNext(), [embla]);

  /** gentle autoplay: one card to the left every 3.5s, pauses while hovering */
  const hoverRef = useRef(false);
  useEffect(() => {
    if (!embla || listings.length === 0) return;
    const id = setInterval(() => {
      if (!hoverRef.current && !paused) embla.scrollNext();
    }, 3500);
    return () => clearInterval(id);
  }, [embla, listings.length, paused]);

  const claim = async (l: FeedListing) => {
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
      const res = await api<{ balance: number; ownerName: string }>("/api/claim", {
        method: "POST",
        body: {
          title: l.title,
          price: l.price,
          ownerName: l.ownerName,
          ownerId: l.ownerId,
        },
      });
      setSelected(null);
      await refresh();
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

  return (
    <section
      id="browse"
      aria-label="Browse items"
      className="mt-10 scroll-mt-8 sm:mt-12"
      onMouseEnter={() => (hoverRef.current = true)}
      onMouseLeave={() => (hoverRef.current = false)}
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.5 }}
      >
        <div className="flex items-end justify-between gap-3 px-1">
          <div>
            <h2 className="text-[22px] font-bold text-mm-navy sm:text-[26px]">
              Swipe through the swaps
            </h2>
            <p className="mt-1 text-sm font-semibold text-mm-navy2">
              Drag or use the arrows — from right to left, like flipping a storybook.
            </p>
          </div>
          {/* Same beautiful arrows as Latest uploads — shown on every screen */}
          <div className="flex shrink-0 items-center gap-2">
            <StripArrow
              dir="prev"
              onClick={scrollPrev}
              ariaLabel="Show previous items"
            />
            <StripArrow
              dir="next"
              onClick={scrollNext}
              ariaLabel="Show next items"
            />
            <button
              onClick={() => setPaused((v) => !v)}
              aria-label={paused ? "Resume the carousel" : "Pause the carousel"}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-mm-navy shadow-sm transition-colors hover:bg-mm-blue/60 sm:h-10 sm:w-10"
            >
              {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="mt-4 overflow-hidden rounded-[22px]" ref={emblaRef}>
          <div className="flex gap-3.5 pb-1 sm:gap-4">
            {listings.map((l) => (
              <div
                key={l.id}
                className="min-w-0 shrink-0 basis-[78%] sm:basis-[46%] md:basis-[34%] lg:basis-[27%] xl:basis-[23%]"
              >
                <div className="flex h-full flex-col overflow-hidden rounded-[20px] bg-white shadow-[0_3px_18px_rgba(34,63,123,0.08)]">
                  <div className="relative">
                    <Photo listing={l} className="aspect-[4/3] w-full object-cover" />
                    <span className="absolute left-2.5 top-2.5 flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-mm-navy shadow-sm">
                      <MoochieCoin className="h-3.5 w-3.5" />
                      {l.price} Moochies
                    </span>
                    <span className="absolute right-2.5 top-2.5 rounded-full bg-mm-navy/85 px-2.5 py-1 text-[10px] font-bold text-white">
                      {l.condition}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-3.5">
                    <p className="line-clamp-2 text-sm font-bold leading-snug text-mm-navy">
                      {l.title}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-mm-navy2">
                      <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                      {l.location || l.ownerCity} · by {l.ownerName}
                    </p>
                    <div className="mt-3 flex items-center gap-2 pt-1">
                      <button
                        onClick={() => claim(l)}
                        disabled={claiming === l.id}
                        className="flex-1 rounded-full bg-mm-btn px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-mm-btnhover disabled:opacity-60"
                      >
                        {claiming === l.id ? "Claiming…" : me ? "Request Claim" : "Claim — log in"}
                      </button>
                      <button
                        onClick={() => onChat(l)}
                        aria-label={`Chat with ${l.ownerName}`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-mm-blue text-mm-navy transition-colors hover:bg-mm-bluebtn"
                      >
                        <MessageCircle className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </motion.div>
    </section>
  );
}
