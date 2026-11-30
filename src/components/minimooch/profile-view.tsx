"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BadgeCheck,
  Bird,
  BookOpen,
  CalendarDays,
  Camera,
  Check,
  Coins,
  Crown,
  Flower2,
  Gift,
  Globe,
  GraduationCap,
  HeartHandshake,
  Loader2,
  Lock,
  MapPin,
  Package,
  PackagePlus,
  Pencil,
  Recycle,
  RefreshCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Sprout,
  Star,
  Trophy,
  Users,
  Wallet as WalletIcon,
  Zap,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/lib/minimooch/client";
import type { MyListing } from "@/lib/minimooch/client";
import { useAuth } from "./auth-context";
import { useToast } from "@/hooks/use-toast";
import { BuyMoochiesDialog } from "./buy-moochies";
import { SendMoochiesDialog } from "./send-moochies";
import { ListingDialog } from "./listing-dialog";
import { ImageEditorDialog, type EditorShape } from "./image-editor";
import { BADGES, BADGE_GROUPS, type BadgeGroup } from "./badges";
import { MoochieCoin } from "./icons";

const BADGE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  sprout: Sprout,
  swirl: RefreshCcw,
  crown: Crown,
  earth: Globe,
  recycle: Recycle,
  star: Star,
  sparkles: Sparkles,
  shield: ShieldCheck,
  heart: HeartHandshake,
  users: Users,
  bird: Bird,
  books: BookOpen,
  package: Package,
  zap: Zap,
  gift: Gift,
  grad: GraduationCap,
  flower: Flower2,
};

/** soft tile color per badge family */
const GROUP_TILE: Record<BadgeGroup, string> = {
  "Core": "bg-mm-blue/45",
  "Eco & Impact": "bg-[#DFF2E6]",
  "Community & Trust": "bg-mm-bg",
  "Special": "bg-[#FFF1D9]",
  "Seasonal & Fun": "bg-[#EFE7FB]",
};

export function ProfileView() {
  const { me, go, refresh } = useAuth();
  const { toast } = useToast();
  const [buyOpen, setBuyOpen] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState<EditorShape | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const joined = useMemo(() => {
    if (!me) return "";
    return new Date(me.user.createdAt).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  }, [me]);

  const earnedByKey = useMemo(() => {
    const map = new Map<string, string>();
    me?.badges.forEach((b) => {
      const d = new Date(b.earnedAt);
      map.set(b.key, isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }));
    });
    return map;
  }, [me]);

  /** persist a profile patch, then pull the fresh overview */
  const saveProfile = async (patch: Record<string, unknown>) => {
    try {
      await api("/api/me/profile", { method: "PATCH", body: patch });
      await refresh();
      return true;
    } catch (e) {
      toast({
        title: "Could not save",
        description:
          e instanceof Error ? e.message : "Please try again.",
        variant: "destructive",
      });
      return false;
    }
  };

  if (!me) {
    return (
      <div className="mt-10 rounded-[26px] bg-white p-10 text-center">
        <MoochieCoin className="mx-auto h-16 w-16" />
        <p className="mt-4 text-xl font-bold text-mm-navy">
          Log in to open your Moochie wallet
        </p>
        <p className="mx-auto mt-2 max-w-sm text-sm font-semibold text-mm-navy2">
          Your balance, listings, badges and gifts live here. New parents get 20
          welcome Moochies.
        </p>
        <button
          onClick={() => go("auth")}
          className="mt-6 rounded-xl bg-mm-btn px-8 py-3 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover"
        >
          Create account or log in
        </button>
      </div>
    );
  }

  const earnedCount = me.badges.length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
      className="mt-6 sm:mt-8"
    >
      {/* ══════════ PREMIUM BANNER (cover + avatar + identity) ══════════ */}
      <div className="relative min-h-[250px] overflow-hidden rounded-[30px] bg-gradient-to-br from-mm-navy via-[#1E4FA8] to-[#0E2A5C] sm:min-h-[265px]">
        {/* user cover photo (their own, cropped to their taste) */}
        {me.user.cover ? (
          <>
            <img
              src={me.user.cover}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-mm-navy/75 via-mm-navy/45 to-mm-navy/25" />
          </>
        ) : (
          <>
            <div className="pointer-events-none absolute -left-16 -top-24 h-64 w-64 rounded-full bg-mm-royal/40 blur-3xl" />
            <div className="pointer-events-none absolute right-1/4 top-10 h-48 w-48 rounded-full bg-mm-sky/25 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 left-1/3 h-52 w-52 rounded-full bg-[#0B5ED7]/30 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-14 left-8 h-44 w-44 rounded-full border-[10px] border-white/5" />
          </>
        )}

        {/* brand mark */}
        <motion.img
          src="/logo-m.png"
          alt="MiniMooch"
          animate={{ y: [0, -6, 0] }}
          transition={{ repeat: Infinity, duration: 5, ease: "easeInOut" }}
          className="pointer-events-none absolute -right-4 -top-4 hidden h-40 w-40 opacity-90 md:block"
        />

        {/* edit-cover control */}
        <button
          onClick={() => setEditorOpen("cover")}
          className="absolute right-3 top-3 z-10 flex items-center gap-1.5 rounded-full bg-black/25 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-sm transition-colors hover:bg-black/40 sm:right-4 sm:top-4"
        >
          <Camera className="h-3.5 w-3.5" />
          {me.user.cover ? "Change cover" : "Add cover"}
        </button>

        {/* identity block */}
        <div className="relative flex flex-wrap items-center gap-4 px-6 pt-7 sm:gap-5 sm:px-9">
          <motion.div
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 220, damping: 14, delay: 0.1 }}
            className="relative shrink-0"
          >
            {/* glowing ring avatar */}
            <span className="absolute -inset-1.5 rounded-full bg-gradient-to-tr from-mm-sky via-white to-mm-sky opacity-80 blur-[3px]" />
            {me.user.avatar ? (
              <img
                src={me.user.avatar}
                alt={me.user.name}
                className="relative h-24 w-24 rounded-full object-cover shadow-xl ring-4 ring-white sm:h-28 sm:w-28"
              />
            ) : (
              <span className="relative flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-mm-blue via-white to-mm-sky text-3xl font-bold text-mm-navy shadow-xl ring-4 ring-white sm:h-28 sm:w-28">
                {me.user.name
                  .split(" ")
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase()}
              </span>
            )}
            {/* change-photo chip */}
            <button
              onClick={() => setEditorOpen("avatar")}
              aria-label="Change profile photo"
              title="Change profile photo"
              className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-white text-mm-navy shadow-md transition-transform hover:scale-110"
            >
              <Camera className="h-4 w-4" />
            </button>
            <span className="absolute -left-0.5 top-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-md">
              <BadgeCheck className="h-4 w-4 text-mm-sky" />
            </span>
          </motion.div>

          <div className="min-w-0 flex-1 py-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white backdrop-blur-sm">
              <Crown className="h-3.5 w-3.5 text-[#FFD65C]" />
              Premium Member
              {(me.user.provider === "google" || me.user.provider === "google-demo") && " · Google"}
            </span>
            <h1 className="mt-1.5 truncate text-2xl font-bold text-white sm:text-3xl">
              Hello, {me.user.name}{" "}
              <span className="inline-block animate-[wave_2.2s_ease-in-out_infinite] origin-[70%_70%]">👋</span>
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-white/85">
              <span className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" />
                {me.user.city || "Anywhere"}
              </span>
              <span className="flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5" />
                Member since {joined}
              </span>
            </p>
            {/* tagline — click the pencil to edit */}
            <div className="group/bio mt-1.5 flex items-start gap-1.5">
              <p
                className={`text-[13px] font-bold italic ${
                  me.user.bio ? "text-[#8FC6FF]" : "text-white/55"
                }`}
              >
                {me.user.bio || "Add a tagline parents will remember…"}
              </p>
              <button
                onClick={() => setEditOpen(true)}
                aria-label="Edit profile"
                title="Edit profile"
                className="mt-0.5 rounded-md p-1 text-white/60 transition-colors hover:bg-white/15 hover:text-white"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* level progress */}
        <div className="relative mt-4 px-6 pb-6 sm:px-9">
          <div className="max-w-xl">
            <div className="flex items-center justify-between text-[11px] font-bold text-white/85">
              <span className="flex items-center gap-1">
                <Trophy className="h-3.5 w-3.5 text-[#FFD65C]" />
                {me.level.name}
              </span>
              <span>
                {me.level.next} · {me.level.toNext} activity
                {me.level.toNext === 1 ? "" : "ies"} to go
              </span>
            </div>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/20">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${me.level.progress}%` }}
                transition={{ duration: 0.9, delay: 0.25, ease: "easeOut" }}
                className="relative h-full rounded-full bg-gradient-to-r from-[#1668E3] via-mm-sky to-[#8FC6FF]"
              >
                <motion.span
                  animate={{ x: ["-150%", "150%"] }}
                  transition={{ repeat: Infinity, duration: 2.2, ease: "linear" }}
                  className="absolute inset-y-0 w-1/3 bg-white/40 blur-[6px]"
                />
              </motion.div>
            </div>
          </div>
        </div>
      </div>

      {/* ══════════ STATS (overlapping card) ══════════ */}
      <div className="relative z-10 -mt-9 px-2 sm:px-4">
        <div className="rounded-[26px] bg-white px-4 py-4 shadow-lg shadow-mm-navy/5 sm:px-6">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
            <Stat
              icon={Coins}
              value={me.user.balance}
              label="Moochies"
              tone="bg-mm-blue/60 text-mm-navy"
              delay={0}
            />
            <Stat icon={Star} value={me.stats.listingsCount} label="Listings" tone="bg-[#FFF1D9] text-[#B8860B]" delay={0.06} />
            <Stat icon={BadgeCheck} value={me.stats.claimsMade} label="Claims" tone="bg-mm-blue/60 text-mm-navy" delay={0.12} />
            <Stat icon={Gift} value={me.stats.transfersIn} label="Gifts received" tone="bg-[#EFE7FB] text-[#6D4FC2]" delay={0.18} />
          </div>
        </div>
      </div>

      {/* ══════════ MAIN GRID ══════════ */}
      <div className="mt-5 grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        {/* LEFT column */}
        <div className="min-w-0 space-y-5">
          {/* My listings */}
          <section className="rounded-[26px] bg-white p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-mm-navy">My Listings</h2>
              <button
                onClick={() => setListOpen(true)}
                className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-mm-royal px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#1258C4]"
              >
                <PackagePlus className="h-3.5 w-3.5" />
                Add item<span className="hidden min-[480px]:inline">&nbsp;with photo</span>
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {me.listings.length === 0 && (
                <p className="rounded-2xl bg-mm-bg px-4 py-6 text-center text-sm font-semibold text-mm-navy2">
                  No listings yet — add your first item and earn +2 Moochies.
                </p>
              )}
              {me.listings.map((l: MyListing) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-mm-bg px-4 py-3 transition-colors hover:bg-mm-blue/30"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {l.photo ? (
                      <img
                        src={l.photo}
                        alt=""
                        className="h-11 w-11 shrink-0 rounded-xl object-cover"
                      />
                    ) : (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-mm-pink to-mm-blue">
                        <MoochieCoin className="h-6 w-6" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-mm-navy">
                        {l.title}
                      </p>
                      <p className="text-xs font-semibold text-mm-navy2">
                        {l.category} · {l.condition} · {l.location}
                      </p>
                    </div>
                  </div>
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1.5 text-sm font-bold text-mm-navy">
                    <MoochieCoin className="h-4 w-4" />
                    {l.price}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Badge collection */}
          <section className="rounded-[26px] bg-white p-5 sm:p-7">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-mm-navy">
                  <Trophy className="h-5 w-5 text-[#F5B301]" />
                  Badges
                </h2>
                <p className="mt-0.5 text-sm font-semibold text-mm-navy2">
                  Earned {earnedCount} of {BADGES.length} — they show on every
                  swap.
                </p>
              </div>
              <span className="rounded-full bg-mm-bg px-3.5 py-1.5 text-xs font-bold text-mm-navy">
                {Math.round((earnedCount / BADGES.length) * 100)}% complete
              </span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-mm-bg">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${(earnedCount / BADGES.length) * 100}%` }}
                transition={{ duration: 0.8, delay: 0.3 }}
                className="h-full rounded-full bg-gradient-to-r from-[#F5B301] to-mm-royal"
              />
            </div>

            <div className="mt-5 space-y-5">
              {BADGE_GROUPS.map((group) => {
                const groupBadges = BADGES.filter((b) => b.group === group);
                const got = groupBadges.filter((b) => earnedByKey.has(b.key)).length;
                return (
                  <div key={group}>
                    <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-mm-navy2">
                      {group}
                      <span className="rounded-full bg-mm-bg px-2 py-0.5 text-[10px] text-mm-navy">
                        {got}/{groupBadges.length}
                      </span>
                    </p>
                    <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {groupBadges.map((b) => {
                        const earnedAt = earnedByKey.get(b.key);
                        const earned = earnedAt !== undefined;
                        const Icon = BADGE_ICONS[b.icon] ?? Star;
                        return (
                          <motion.div
                            key={b.key}
                            whileHover={{ y: -2 }}
                            className={`relative flex flex-col items-center rounded-2xl p-3.5 text-center transition-shadow ${
                              earned
                                ? `${GROUP_TILE[b.group]} shadow-sm`
                                : "bg-mm-bg/40"
                            }`}
                          >
                            <span
                              className={`relative flex h-12 w-12 items-center justify-center rounded-full text-xl ${
                                earned
                                  ? "bg-white shadow-md"
                                  : "bg-white/70 grayscale"
                              }`}
                            >
                              {b.emoji}
                              {!earned && (
                                <Lock className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full bg-white p-0.5 text-gray-400 shadow-sm" />
                              )}
                            </span>
                            <p
                              className={`mt-2 text-[12px] font-bold leading-tight ${
                                earned ? "text-mm-navy" : "text-mm-navy2/60"
                              }`}
                            >
                              {b.name}
                            </p>
                            <p className="mt-0.5 text-[10px] font-semibold leading-snug text-mm-navy2">
                              {b.desc}
                            </p>
                            {earned ? (
                              <p className="mt-1.5 flex items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-[9px] font-bold text-mm-navy">
                                <Icon className="h-2.5 w-2.5 text-mm-icon" />
                                Unlocked {earnedAt}
                              </p>
                            ) : (
                              <p className="mt-1.5 text-[9px] font-bold uppercase tracking-wide text-gray-400">
                                Locked
                              </p>
                            )}
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* RIGHT column — the Moochie wallet */}
        <div className="min-w-0 space-y-5">
          <section className="overflow-hidden rounded-[26px] bg-white shadow-sm">
            <div className="relative bg-gradient-to-br from-mm-navy to-[#1E4FA8] px-6 pb-7 pt-6">
              <div className="pointer-events-none absolute -right-10 top-0 h-36 w-36 rounded-full bg-mm-sky/25 blur-2xl" />
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-mm-sky">
                <WalletIcon className="h-4 w-4" /> My Moochie Wallet
              </p>
              <div className="mt-3 flex items-center gap-3">
                <motion.span
                  key={me.user.balance}
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 240, damping: 15 }}
                  className="flex items-center gap-2"
                >
                  <MoochieCoin className="h-11 w-11" />
                  <span className="text-4xl font-bold text-white">
                    {me.user.balance}
                  </span>
                </motion.span>
              </div>
              <p className="mt-1 text-xs font-semibold text-white/70">
                Swap coins · send to friends · spend on claims
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  onClick={() => setBuyOpen(true)}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-[#2E7CE8] py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#2A70D0]"
                >
                  <Coins className="h-4 w-4" /> Buy Moochies
                </button>
                <button
                  onClick={() => setSendOpen(true)}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-white/15 py-2.5 text-sm font-bold text-white transition-colors hover:bg-white/25"
                >
                  <Send className="h-4 w-4" /> Send Moochies
                </button>
              </div>
            </div>
            {/* packs */}
            <div className="px-5 py-4">
              <p className="text-xs font-bold text-mm-navy">Moochie packs</p>
              <div className="mt-2 space-y-2">
                {[
                  { id: "pack20", coins: 20, price: 5, tag: "Starter" },
                  { id: "pack50", coins: 50, price: 10, tag: "Most popular" },
                  { id: "pack120", coins: 120, price: 20, tag: "Best value" },
                ].map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setBuyOpen(true)}
                    className={`relative flex w-full items-center gap-3 rounded-2xl bg-mm-bg px-4 py-3 transition-colors hover:bg-mm-blue/30 ${
                      p.tag === "Most popular"
                        ? "ring-2 ring-mm-royal"
                        : ""
                    }`}
                  >
                    {p.tag === "Most popular" && (
                      <span className="absolute -top-2 left-4 rounded-full bg-mm-royal px-2 py-0.5 text-[9px] font-bold text-white">
                        MOST POPULAR
                      </span>
                    )}
                    <MoochieCoin className="h-7 w-7 shrink-0" />
                    <span className="text-left">
                      <span className="block text-sm font-bold text-mm-navy">
                        {p.coins} Moochies
                      </span>
                      <span className="block text-[11px] font-semibold text-mm-navy2">
                        {p.tag}
                      </span>
                    </span>
                    <span className="ml-auto rounded-full bg-mm-btn px-3.5 py-1.5 text-xs font-bold text-white">
                      ${p.price}
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] font-semibold leading-relaxed text-mm-navy2">
                Paid with card or PayPal — your balance updates the second the
                payment succeeds.
              </p>
            </div>
          </section>

          {/* Transactions */}
          <section className="rounded-[26px] bg-white p-5 sm:p-6">
            <h2 className="text-lg font-bold text-mm-navy">Wallet activity</h2>
            <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
              {me.transactions.length === 0 && (
                <p className="rounded-2xl bg-mm-bg px-4 py-6 text-center text-sm font-semibold text-mm-navy2">
                  Your welcome bonus is the first entry waiting here.
                </p>
              )}
              {me.transactions.map((t) => {
                const incoming = t.amount > 0;
                const Icon = incoming ? ArrowDownLeft : ArrowUpRight;
                return (
                  <div
                    key={t.id}
                    className="flex items-center gap-3 rounded-2xl bg-mm-bg px-4 py-2.5"
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                        incoming ? "bg-mm-blue/60" : "bg-mm-pink"
                      }`}
                    >
                      <Icon className="h-4 w-4 text-mm-navy" strokeWidth={2.5} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-bold text-mm-navy">
                        {t.type === "welcome" && "Welcome bonus"}
                        {t.type === "purchase" && `Bought Moochies${t.counterparty ? ` · ${t.counterparty}` : ""}`}
                        {t.type === "transfer_in" && `From ${t.counterparty ?? "a parent"}`}
                        {t.type === "transfer_out" && `To ${t.counterparty ?? "a parent"}`}
                        {t.type === "listing_bonus" && "Listing bonus"}
                        {t.type === "claim" && "Claimed an item"}
                      </p>
                      {t.note && (
                        <p className="truncate text-[11px] font-semibold text-mm-navy2">
                          {t.note}
                        </p>
                      )}
                    </div>
                    <span
                      className={`shrink-0 text-sm font-bold ${
                        incoming ? "text-[#2E7D4F]" : "text-mm-navy"
                      }`}
                    >
                      {incoming ? "+" : ""}
                      {t.amount}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* ══════════ dialogs ══════════ */}
      <BuyMoochiesDialog open={buyOpen} onOpenChange={setBuyOpen} />
      <SendMoochiesDialog open={sendOpen} onOpenChange={setSendOpen} />
      <ListingDialog open={listOpen} onOpenChange={setListOpen} />

      {/* avatar & cover crop studio */}
      <ImageEditorDialog
        open={editorOpen === "avatar"}
        onOpenChange={(v) => !v && setEditorOpen(null)}
        shape="avatar"
        current={me.user.avatar ?? null}
        onApplied={(dataUrl) => {
          setEditorOpen(null);
          void saveProfile({ avatar: dataUrl });
        }}
      />
      <ImageEditorDialog
        open={editorOpen === "cover"}
        onOpenChange={(v) => !v && setEditorOpen(null)}
        shape="cover"
        current={me.user.cover ?? null}
        onApplied={(dataUrl) => {
          setEditorOpen(null);
          void saveProfile({ cover: dataUrl });
        }}
      />

      {/* identity editor (name / city / tagline) */}
      <EditProfileDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        initial={{
          name: me.user.name,
          city: me.user.city,
          bio: me.user.bio ?? "",
        }}
        onSave={async (patch) => {
          const ok = await saveProfile(patch);
          if (ok) setEditOpen(false);
        }}
      />
    </motion.div>
  );
}

/* ── stat tile ── */
function Stat({
  icon: Icon,
  value,
  label,
  tone,
  delay,
}: {
  icon: React.ComponentType<{ className?: string }>;
  value: number | string;
  label: string;
  tone: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.35 }}
      className="flex items-center gap-2.5 rounded-2xl bg-mm-bg/70 px-3 py-2.5"
    >
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone}`}>
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-base font-bold leading-none text-mm-navy">{value}</p>
        <p className="mt-0.5 truncate text-[10px] font-bold text-mm-navy2">
          {label}
        </p>
      </div>
    </motion.div>
  );
}

/* ── edit identity dialog ── */
function EditProfileDialog({
  open,
  onOpenChange,
  initial,
  onSave,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial: { name: string; city: string; bio: string };
  onSave: (patch: { name?: string; city?: string; bio?: string }) => Promise<void>;
}) {
  const [name, setName] = useState(initial.name);
  const [city, setCity] = useState(initial.city);
  const [bio, setBio] = useState(initial.bio);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  // re-sync whenever the dialog opens with fresh data
  useMemo(() => {
    if (open) {
      setName(initial.name);
      setCity(initial.city);
      setBio(initial.bio);
      setErr("");
    }
  }, [open, initial.name, initial.city, initial.bio]);

  const submit = async () => {
    setErr("");
    if (name.trim().length < 2) {
      setErr("Name must be at least 2 characters.");
      return;
    }
    setSaving(true);
    try {
      await onSave({ name: name.trim(), city: city.trim(), bio: bio.trim() });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-[24px] bg-white p-6">
        <DialogTitle className="flex items-center gap-2 text-lg font-bold text-mm-navy">
          <Pencil className="h-5 w-5 text-mm-icon" />
          Edit profile
        </DialogTitle>
        <div className="mt-4 space-y-3">
          <Field label="Name" value={name} onChange={setName} maxLength={40} />
          <Field label="City" value={city} onChange={setCity} maxLength={60} placeholder="Austin, TX" />
          <div>
            <label className="text-xs font-bold text-mm-navy">Tagline</label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={120}
              rows={2}
              placeholder="Dream Big. Work Smart. Achieve More."
              className="mt-1 w-full resize-none rounded-xl border-2 border-mm-bg bg-white px-3.5 py-2.5 text-sm font-semibold text-mm-navy outline-none transition-colors focus:border-mm-icon"
            />
            <p className="mt-1 text-right text-[10px] font-bold text-mm-navy2">
              {bio.length}/120
            </p>
          </div>
          {err && <p className="text-xs font-bold text-[#D94F6B]">{err}</p>}
          <button
            onClick={submit}
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-mm-btn py-3 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Save changes
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  value,
  onChange,
  maxLength,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  maxLength: number;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="text-xs font-bold text-mm-navy">{label}</label>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={maxLength}
        placeholder={placeholder}
        className="mt-1 w-full rounded-xl border-2 border-mm-bg bg-white px-3.5 py-2.5 text-sm font-semibold text-mm-navy outline-none transition-colors focus:border-mm-icon"
      />
    </div>
  );
}
