"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Trophy, X } from "lucide-react";
import { api } from "@/lib/minimooch/client";
import { useAuth } from "./auth-context";
import { badgeByKey } from "./badges";
import { MoochieCoin } from "./icons";

type Show = "welcome" | "badges" | null;

const CONFETTI_COLORS = ["#F9D9E0", "#223F7B", "#5C8FDD", "#F5C242", "#B3D1F1"];

/**
 * Global celebration layer:
 *  1. "You won 20 Moochies!" — pops once, right after the account opens
 *     (email confirmed or Google connected) and the welcome bonus lands.
 *  2. "Badge unlocked!" — pops whenever the badge engine grants a new badge.
 * Both mark themselves seen via /api/me/celebrate so they never repeat.
 */
export function Celebrations() {
  const { me, refresh, go } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [show, setShow] = useState<Show>(null);
  const [count, setCount] = useState(0);

  /** Portal target — popups must float above the whole page, never inside it */
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!me) {
      setShow(null);
      return;
    }
    setShow((cur) => {
      if (cur) return cur; // let the current celebration finish first
      if (!me.user.welcomeSeen && me.stats.hasWelcomeBonus) return "welcome";
      if ((me.unseenBadgeKeys?.length ?? 0) > 0) return "badges";
      return null;
    });
  }, [me]);

  /** 0 → 20 count-up while the welcome popup is open */
  useEffect(() => {
    if (show !== "welcome") {
      setCount(0);
      return;
    }
    let v = 0;
    setCount(0);
    const t = setInterval(() => {
      v += 1;
      setCount(v);
      if (v >= 20) clearInterval(t);
    }, 55);
    return () => clearInterval(t);
  }, [show]);

  const finish = async (kind: "welcome" | "badges") => {
    setShow(null);
    try {
      await api("/api/me/celebrate", { method: "POST", body: { kind } });
    } catch {
      /* not critical — refresh will retry the flags */
    }
    void refresh();
  };

  const confetti = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        x: (Math.random() - 0.5) * 520,
        y: -(140 + Math.random() * 300),
        r: Math.random() * 520 - 260,
        d: 0.9 + Math.random() * 1,
        delay: Math.random() * 0.3,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        w: 7 + Math.random() * 8,
        round: Math.random() > 0.45,
      })),
    [show],
  );

  const unseenBadges = (me?.unseenBadgeKeys ?? [])
    .map((k) => badgeByKey(k))
    .filter(Boolean);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {show === "welcome" && me && (
        <motion.div
          key="welcome-celebration"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[120] flex items-center justify-center p-4"
          style={{
            backgroundColor: "rgba(34, 63, 123, 0.62)",
            backdropFilter: "blur(6px)",
            WebkitBackdropFilter: "blur(6px)",
          }}
        >
          {/* confetti rain */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {confetti.map((c, i) => (
              <motion.span
                key={i}
                initial={{ x: 0, y: 40, rotate: 0, opacity: 1, scale: 0.4 }}
                animate={{ x: c.x, y: c.y, rotate: c.r, opacity: 0, scale: 1 }}
                transition={{ duration: c.d, delay: c.delay, ease: "easeOut" }}
                className="absolute left-1/2 top-1/2"
                style={{
                  width: c.w,
                  height: c.w * (c.round ? 1 : 0.45),
                  background: c.color,
                  borderRadius: c.round ? "50%" : "2px",
                }}
              />
            ))}
          </div>

          <motion.div
            initial={{ scale: 0.85, y: 24 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, y: 12, opacity: 0 }}
            transition={{ type: "spring", stiffness: 240, damping: 18 }}
            className="relative w-full max-w-md overflow-hidden rounded-[30px] bg-white p-8 text-center shadow-2xl"
          >
            <div
              className="pointer-events-none absolute -left-12 -top-12 h-40 w-40 rounded-full blur-2xl"
              style={{ backgroundColor: "rgba(249, 217, 224, 0.6)" }}
            />
            <div
              className="pointer-events-none absolute -bottom-14 -right-10 h-44 w-44 rounded-full blur-2xl"
              style={{ backgroundColor: "rgba(179, 209, 241, 0.6)" }}
            />

            {/* pulsing coin */}
            <div className="relative mx-auto mt-2 flex h-32 w-32 items-center justify-center">
              {[0, 1].map((r) => (
                <motion.span
                  key={r}
                  animate={{ scale: [1, 1.5], opacity: [0.5, 0] }}
                  transition={{ repeat: Infinity, duration: 1.8, delay: r * 0.9 }}
                  className="absolute inset-0 rounded-full bg-mm-pink"
                />
              ))}
              <motion.div
                initial={{ rotate: -180, scale: 0.3 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 200, damping: 12 }}
                className="relative"
              >
                <MoochieCoin className="h-24 w-24 drop-shadow-lg" />
              </motion.div>
            </div>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              className="relative mt-4 text-[26px] font-bold leading-tight text-mm-navy sm:text-3xl"
            >
              You won{" "}
              <span className="inline-flex items-baseline gap-1 text-mm-icon">
                <motion.span
                  key={count}
                  initial={{ scale: 1.25, opacity: 0.6 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="tabular-nums"
                >
                  {count}
                </motion.span>
                Moochies!
              </span>
            </motion.p>

            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="relative mx-auto mt-3 max-w-xs text-sm font-semibold leading-relaxed text-mm-navy2"
            >
              Your welcome gift for joining the MiniMooch community — the coins
              are already in your wallet, ready for your very first swap.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.55 }}
              className="relative mt-6 space-y-2"
            >
              <button
                onClick={() => {
                  void finish("welcome");
                  go("home");
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-mm-btn py-3.5 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover"
              >
                Start swapping
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => {
                  void finish("welcome");
                  go("profile");
                }}
                className="w-full rounded-xl border-2 border-mm-blue bg-white py-3 text-sm font-bold text-mm-navy transition-colors hover:bg-mm-bg"
              >
                Open my wallet
              </button>
            </motion.div>
          </motion.div>
        </motion.div>
      )}

      {show === "badges" && me && unseenBadges.length > 0 && (
        <motion.div
          key="badge-celebration"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[120] flex items-center justify-center p-4"
          style={{
            backgroundColor: "rgba(34, 63, 123, 0.58)",
            backdropFilter: "blur(6px)",
            WebkitBackdropFilter: "blur(6px)",
          }}
          onClick={() => void finish("badges")}
        >
          <motion.div
            initial={{ scale: 0.85, y: 24 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, y: 12, opacity: 0 }}
            transition={{ type: "spring", stiffness: 240, damping: 18 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm overflow-hidden rounded-[30px] bg-white p-7 text-center shadow-2xl"
          >
            <button
              onClick={() => void finish("badges")}
              aria-label="Close"
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-mm-bg text-mm-navy2 transition-colors hover:bg-mm-pink"
            >
              <X className="h-4 w-4" />
            </button>

            <motion.div
              initial={{ scale: 0.4, rotate: -14 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 12 }}
              className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-mm-pink to-mm-blue shadow-md"
            >
              <Trophy className="h-8 w-8 text-mm-navy" />
            </motion.div>

            <p className="mt-4 text-xl font-bold text-mm-navy">
              {unseenBadges.length === 1 ? "New badge unlocked! 🎉" : "New badges unlocked! 🎉"}
            </p>
            <p className="mt-1 text-sm font-semibold text-mm-navy2">
              Your swaps are paying off — this badge now shines on your profile.
            </p>

            <div className="mt-4 space-y-2">
              {unseenBadges.slice(0, 4).map((b, i) => (
                <motion.div
                  key={b!.key}
                  initial={{ opacity: 0, x: -14 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.15 + i * 0.12 }}
                  className="flex items-center gap-3 rounded-2xl bg-mm-bg px-4 py-3 text-left"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-xl shadow-sm">
                    {b!.emoji}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-mm-navy">{b!.name}</p>
                    <p className="text-xs font-semibold text-mm-navy2">{b!.desc}</p>
                  </div>
                </motion.div>
              ))}
              {unseenBadges.length > 4 && (
                <p className="text-xs font-bold text-mm-navy2">
                  + {unseenBadges.length - 4} more on your profile
                </p>
              )}
            </div>

            <button
              onClick={() => {
                void finish("badges");
                go("profile");
              }}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-mm-btn py-3 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover"
            >
              See my badge wall
              <ArrowRight className="h-4 w-4" />
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
