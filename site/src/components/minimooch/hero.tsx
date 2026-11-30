"use client";

import { ArrowRight, PackagePlus, Search, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "./auth-context";
import { MoochieCoin } from "./icons";
import { HERO_DESC, HERO_SLOGAN, HERO_TITLE } from "./data";

/** Hero collage — floating polaroid photos + the real golden coin */
function Collage() {
  const cards = [
    { src: "/items/teddy.jpg", alt: "Plush teddy looking for a new hug", cls: "left-0 top-6 w-[54%] -rotate-6 z-10" },
    { src: "/items/stroller.jpg", alt: "City stroller ready for new adventures", cls: "right-0 top-0 w-[48%] rotate-[5deg] z-20" },
    { src: "/items/stacker.jpg", alt: "Rainbow stacker toy", cls: "left-[8%] bottom-0 w-[44%] rotate-[3deg] z-20" },
    { src: "/items/bottles.jpg", alt: "Baby bottles set", cls: "right-[4%] bottom-8 w-[46%] -rotate-[6deg] z-30" },
  ];
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[300px] sm:max-w-[360px] lg:max-w-[420px]">
      {/* soft glow behind the collage */}
      <div className="absolute inset-6 rounded-full bg-mm-icon/25 blur-3xl" aria-hidden="true" />
      {cards.map((c, i) => (
        <motion.div
          key={c.src}
          initial={{ opacity: 0, scale: 0.7, y: 24 }}
          animate={{ opacity: 1, scale: 1, y: [0, -8, 0] }}
          transition={{
            opacity: { duration: 0.5, delay: 0.15 + i * 0.12 },
            scale: { duration: 0.5, delay: 0.15 + i * 0.12 },
            y: { duration: 3.4 + i * 0.5, repeat: Infinity, ease: "easeInOut", delay: i * 0.4 },
          }}
          className={`absolute ${c.cls}`}
        >
          <div className="rounded-2xl bg-white p-1.5 shadow-[0_12px_32px_rgba(11,24,52,0.35)] sm:p-2">
            { }
            <img
              src={c.src}
              alt={c.alt}
              className="aspect-square w-full rounded-xl object-cover"
            />
          </div>
        </motion.div>
      ))}
      <motion.div
        initial={{ opacity: 0, scale: 0 }}
        animate={{ opacity: 1, scale: 1, rotate: [0, 10, 0] }}
        transition={{
          opacity: { duration: 0.4, delay: 0.75 },
          scale: { type: "spring", stiffness: 200, damping: 12, delay: 0.75 },
          rotate: { duration: 5, repeat: Infinity, ease: "easeInOut" },
        }}
        className="absolute -left-3 -top-2 z-40 sm:-left-5"
      >
        <MoochieCoin className="h-16 w-16 drop-shadow-[0_10px_24px_rgba(0,0,0,0.35)] sm:h-20 sm:w-20 lg:h-24 lg:w-24" />
      </motion.div>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: [0, -6, 0] }}
        transition={{
          opacity: { duration: 0.4, delay: 0.9 },
          y: { duration: 4, repeat: Infinity, ease: "easeInOut" },
        }}
        className="absolute -bottom-3 -right-2 z-40 sm:-right-4"
      >
        <span className="flex items-center gap-1.5 rounded-full bg-mm-pink px-3.5 py-2 text-[11px] font-bold text-mm-navy shadow-lg sm:text-xs">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          20 free Moochies to start
        </span>
      </motion.div>
    </div>
  );
}

export function Hero() {
  const { me, go } = useAuth();

  const start = () => {
    if (!me) go("auth");
    else document.getElementById("share-item")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <motion.section
      id="hero"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55 }}
      className="mt-6 sm:mt-8"
    >
      <div className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-[#DB7A99] via-[#A57FC0] to-[#5C8FDD] sm:rounded-[30px]">
        {/* decorative blobs */}
        <div className="pointer-events-none absolute -left-16 -top-20 h-56 w-56 rounded-full bg-white/25 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-24 right-10 h-64 w-64 rounded-full bg-mm-pink/30 blur-3xl" aria-hidden="true" />

        <div className="relative z-10 grid items-center gap-8 px-5 py-8 sm:px-9 sm:py-10 lg:grid-cols-[1.1fr_1fr] lg:gap-10 lg:px-12 lg:py-14">
          {/* Copy */}
          <div className="text-center lg:text-left">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wide text-white ring-1 ring-white/30 sm:text-xs">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {HERO_SLOGAN}
            </span>
            <h1 className="mt-4 text-[26px] font-bold leading-tight text-white sm:text-4xl lg:text-[42px] lg:leading-[1.15]">
              {HERO_TITLE}
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-sm font-semibold leading-relaxed text-white/85 sm:mt-5 sm:text-base lg:mx-0">
              {HERO_DESC}
            </p>

            <div className="mt-6 flex flex-col items-center gap-3 sm:mt-7 sm:flex-row sm:justify-center lg:justify-start">
              <button
                onClick={start}
                className="group flex w-full items-center justify-center gap-2 rounded-2xl bg-mm-pink px-8 py-3.5 text-base font-bold text-mm-navy shadow-lg transition-all hover:bg-[#F7C7D2] hover:shadow-xl sm:w-auto"
              >
                <PackagePlus className="h-5 w-5" aria-hidden="true" />
                {me ? "Share your first item" : "Get Started"}
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </button>
              <a
                href="#browse"
                className="group flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-white/40 bg-white/10 px-7 py-3 text-center text-sm font-bold text-white transition-colors hover:bg-white/20 sm:w-auto"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                Browse listings
              </a>
            </div>

            {/* mini social proof */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 lg:justify-start">
              {[
                ["2,400+", "happy parents"],
                ["6,800+", "items re-loved"],
                ["48k+", "Moochies gifted"],
              ].map(([v, l]) => (
                <span key={l} className="flex items-baseline gap-1.5">
                  <span className="text-lg font-bold text-white sm:text-xl">{v}</span>
                  <span className="text-[11px] font-semibold text-white/70 sm:text-xs">{l}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Collage — visible on every screen like the design mock-up */}
          <div className="w-full justify-self-center">
            <Collage />
          </div>
        </div>
      </div>
    </motion.section>
  );
}
