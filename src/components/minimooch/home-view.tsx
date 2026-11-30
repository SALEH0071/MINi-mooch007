"use client";

import { useState } from "react";
import {
  BadgeCheck,
  Gift,
  HandCoins,
  ImagePlus,
  Leaf,
  MapPin,
  MapPinned,
  MessageCircle,
  PackagePlus,
  PiggyBank,
  Send,
} from "lucide-react";
import { motion } from "framer-motion";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { api } from "@/lib/minimooch/client";
import { useAuth } from "./auth-context";
import { MoochieCoin, AvatarSilhouette } from "./icons";
import { Hero } from "./hero";
import { ListingDialog } from "./listing-dialog";
import {
  LatestSwaps,
  BrowseCarousel,
  useListingFeed,
  type FeedListing,
} from "./swaps-showcase";
import { openChatWith } from "./chat-view";
import { SearchTrending } from "./search-trending";
import type { LiveListing } from "./category-page";
import {
  TILES,
  BADGES,
  FAQ_ITEMS,
  HOW_IT_WORKS,
  WHY_MINIMOOCH,
  DASHBOARD_ITEMS,
  TAGLINE,
  TAGLINE_SUB,
} from "./data";
import { useToast } from "@/hooks/use-toast";

const STEP_ICONS = [PackagePlus, HandCoins, BadgeCheck];
const WHY_ICONS = { leaf: Leaf, pin: MapPinned, piggy: PiggyBank };

export function HomeView() {
  const { me, go, refresh } = useAuth();
  const { toast } = useToast();
  const [listOpen, setListOpen] = useState(false);
  const { listings, reload: reloadFeed } = useListingFeed();

  /** Chat with the owner of any item card */
  const chatWith = (l: FeedListing | LiveListing) => {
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

  const openShare = () => {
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
    <>
      {/* ══════════════ Hero — swap & share community ══════════════ */}
      <Hero />

      {/* ══════════════ Latest uploads — flowing strip ══════════════ */}
      <LatestSwaps listings={listings} onChat={chatWith} />

      {/* ══════════════ Main card (mock-up core) ══════════════ */}
      <motion.main
        id="home"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, delay: 0.08 }}
        className="mt-10 mb-2 rounded-[26px] bg-white p-4 shadow-[0_4px_28px_rgba(34,63,123,0.07)] sm:mt-12 sm:rounded-[30px] sm:p-8"
      >
        {/* Search + Trending — live over real community listings */}
        <SearchTrending onChat={chatWith} />

        {/* Category tiles — every tile opens its own full category page */}
        <div className="mt-6 grid grid-cols-4 gap-x-2.5 gap-y-4 sm:mt-8 sm:grid-cols-4 sm:gap-x-5 sm:gap-y-7 lg:grid-cols-8">
          {TILES.map((tile) => (
            <div key={tile.id} className="flex flex-col items-center">
              <button
                onClick={() => go("category", tile.id)}
                aria-label={`View ${tile.name}`}
                className="group w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mm-navy"
              >
                <div
                  className={`flex aspect-square w-full items-center justify-center rounded-[18px] p-3 transition-transform duration-200 group-hover:-translate-y-1 sm:rounded-[24px] sm:p-4 ${
                    tile.bg === "pink" ? "bg-mm-pink" : "bg-mm-blue"
                  }`}
                >
                  <tile.icon className="h-full max-h-[76%] w-full max-w-[76%] transition-transform duration-200 group-hover:scale-105" />
                </div>
                <span className="mt-3 inline-block rounded-full bg-mm-btn px-6 py-2 text-[13px] font-bold text-white transition-colors group-hover:bg-mm-btnhover sm:px-8 sm:text-sm">
                  View
                </span>
              </button>
            </div>
          ))}
        </div>

        {/* ══════════════ Share your items — the swap space ══════════════ */}
        <section
          id="share-item"
          aria-label="Share items you want to swap"
          className="mt-9 scroll-mt-8 sm:mt-12"
        >
          <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-r from-mm-pink via-[#FBE3EA] to-mm-blue px-5 py-6 sm:px-8 sm:py-8">
            <MoochieCoin className="absolute -right-5 -top-7 h-24 w-24 opacity-30 sm:h-28 sm:w-28" />
            <div className="relative z-10 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="max-w-xl">
                <h2 className="text-xl font-bold text-mm-navy sm:text-2xl">
                  Got things your kids outgrew?
                </h2>
                <p className="mt-1.5 text-sm font-semibold leading-relaxed text-mm-navy2 sm:text-[15px]">
                  This space is yours — post the items you want to swap with other
                  parents. Add a photo, set your Moochie value, and earn +2
                  Moochies for every item you share.
                </p>
              </div>
              <button
                onClick={openShare}
                className="flex shrink-0 items-center gap-2 rounded-2xl bg-mm-navy px-6 py-3.5 text-sm font-bold text-white shadow-lg transition-all hover:scale-[1.02] hover:bg-[#1D3869] sm:text-base"
              >
                <ImagePlus className="h-5 w-5" aria-hidden="true" />
                {me ? "Post an item" : "Join & post yours"}
              </button>
            </div>
          </div>
        </section>

        {/* Guest CTA — the +20 welcome banner */}
        {!me && (
          <button
            onClick={() => go("auth")}
            className="mt-6 flex w-full items-center justify-between gap-4 rounded-[22px] bg-mm-navy px-5 py-4 text-left transition-transform hover:scale-[1.01] sm:px-7 sm:py-5"
          >
            <span className="flex items-center gap-3.5">
              <MoochieCoin className="h-11 w-11 shrink-0 sm:h-12 sm:w-12" />
              <span>
                <span className="block text-[15px] font-bold text-white sm:text-base">
                  New here? Get 20 welcome Moochies
                </span>
                <span className="block text-xs font-semibold text-mm-blue sm:text-sm">
                  Create your free account — ready for your first swap in one
                  minute.
                </span>
              </span>
            </span>
            <span className="shrink-0 rounded-xl bg-mm-blue px-4 py-2.5 text-xs font-bold text-mm-navy sm:px-5 sm:text-sm">
              Create account
            </span>
          </button>
        )}

        {/* Dashboard */}
        <section aria-label="Dashboard" className="mt-9 sm:mt-12">
          <h2 className="text-[24px] font-bold text-mm-navy sm:text-[28px]">
            Dashboard
          </h2>
          <div className="mt-4 grid items-stretch gap-4 sm:grid-cols-2 sm:gap-5">
            {me ? (
              <>
                {/* Profile card — live */}
                <div className="relative min-h-[210px] overflow-hidden rounded-[24px] bg-mm-blue">
                  <div className="relative z-10 p-5">
                    <p className="text-lg font-bold text-mm-navy">
                      {me.user.name}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-mm-navy/75">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      {me.user.city || "Everywhere"} · {me.level.name}
                    </p>
                    <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-white/55 px-3 py-1.5">
                      <MoochieCoin className="h-4 w-4" />
                      <span className="text-sm font-bold text-mm-navy">
                        {me.user.balance} Moochies
                      </span>
                    </div>
                  </div>
                  <AvatarSilhouette className="absolute bottom-0 left-1/2 h-[74%] -translate-x-1/2" />
                </div>

                {/* Your items card — live listings */}
                <div className="flex min-h-[210px] flex-col rounded-[24px] bg-mm-pink p-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-mm-navy sm:text-xl">
                      Your Items
                    </h3>
                    <span className="rounded-full bg-white/60 px-2.5 py-1 text-[11px] font-bold text-mm-navy">
                      {me.stats.listingsCount} listed
                    </span>
                  </div>
                  <div className="mt-3 flex flex-1 flex-col justify-start gap-2.5">
                    {me.listings.length === 0 && (
                      <p className="text-[13px] font-semibold leading-relaxed text-mm-navy2">
                        No listings yet — publish your first item with a photo and
                        earn +2 Moochies.
                      </p>
                    )}
                    {me.listings.slice(0, 3).map((l) => (
                      <div
                        key={l.id}
                        className="flex items-center justify-between rounded-full bg-[#F3C3CC] px-4 py-2"
                      >
                        <span className="truncate text-[13px] font-bold text-mm-navy">
                          {l.title}
                        </span>
                        <span className="flex shrink-0 items-center gap-1 text-[13px] font-bold text-mm-navy">
                          <MoochieCoin className="h-3.5 w-3.5" />
                          {l.price}
                        </span>
                      </div>
                    ))}
                    <button
                      onClick={() => setListOpen(true)}
                      className="flex items-center justify-center gap-1.5 rounded-full border-2 border-dashed border-mm-navy/35 px-4 py-2 text-[13px] font-bold text-mm-navy transition-colors hover:border-mm-navy/60 hover:bg-white/40"
                    >
                      <PackagePlus className="h-4 w-4" aria-hidden="true" />
                      Add an item (+2 Moochies)
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                {/* Demo preview cards for guests */}
                <div className="relative min-h-[210px] overflow-hidden rounded-[24px] bg-mm-blue">
                  <div className="relative z-10 p-5">
                    <p className="text-lg font-bold text-mm-navy">Sarah M.</p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-mm-navy/75">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      Austin, TX
                    </p>
                    <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-white/55 px-3 py-1.5">
                      <MoochieCoin className="h-4 w-4" />
                      <span className="text-sm font-bold text-mm-navy">
                        25 Moochies
                      </span>
                    </div>
                  </div>
                  <AvatarSilhouette className="absolute bottom-0 left-1/2 h-[74%] -translate-x-1/2" />
                </div>
                <div className="flex min-h-[210px] flex-col rounded-[24px] bg-mm-pink p-5">
                  <h3 className="text-lg font-bold text-mm-navy sm:text-xl">
                    Your Items
                  </h3>
                  <div className="mt-3 flex flex-1 flex-col justify-start gap-2.5">
                    {DASHBOARD_ITEMS.map((item) => (
                      <div
                        key={item.name}
                        className="flex items-center justify-between rounded-full bg-[#F3C3CC] px-4 py-2"
                      >
                        <span className="text-[13px] font-bold text-mm-navy">
                          {item.name}
                        </span>
                        <span className="flex items-center gap-1 text-[13px] font-bold text-mm-navy">
                          <MoochieCoin className="h-3.5 w-3.5" />
                          {item.moochies}
                        </span>
                      </div>
                    ))}
                    <div className="flex items-center justify-center gap-1.5 rounded-full border-2 border-dashed border-mm-navy/35 px-4 py-2 text-[13px] font-bold text-mm-navy/60">
                      <PackagePlus className="h-4 w-4" aria-hidden="true" />
                      List an item
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Quick actions for members */}
          {me && (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <button
                onClick={() => go("messages")}
                className="flex items-center justify-center gap-2 rounded-2xl bg-mm-btn py-3.5 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover"
              >
                <MessageCircle className="h-4 w-4" /> Messages
              </button>
              <button
                onClick={() => go("profile")}
                className="flex items-center justify-center gap-2 rounded-2xl bg-mm-navy py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#1D3869]"
              >
                <Send className="h-4 w-4" /> Send Moochies
              </button>
              <button
                onClick={() => go("profile")}
                className="col-span-2 flex items-center justify-center gap-2 rounded-2xl bg-mm-blue py-3.5 text-sm font-bold text-mm-navy transition-colors hover:bg-mm-bluebtn sm:col-span-1"
              >
                <Gift className="h-4 w-4" /> My wallet
              </button>
            </div>
          )}
        </section>
      </motion.main>

      {/* ══════════════ Browse carousel — swipe right → left ══════════════ */}
      <BrowseCarousel listings={listings} onChat={chatWith} />

      {/* ══════════════ Tagline banner ══════════════ */}
      <motion.section
        id="about"
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.5 }}
        className="mt-10 scroll-mt-8 sm:mt-12"
      >
        <div className="relative overflow-hidden rounded-[26px] bg-mm-navy px-6 py-9 text-center sm:px-10 sm:py-11">
          <MoochieCoin className="absolute -left-6 -top-6 h-24 w-24 opacity-20" />
          <MoochieCoin className="absolute -bottom-8 -right-5 h-28 w-28 opacity-20" />
          <p className="text-xl font-bold leading-snug text-white sm:text-2xl">
            &ldquo;{TAGLINE}&rdquo;
          </p>
          <p className="mx-auto mt-3 max-w-lg text-sm font-semibold text-mm-blue sm:text-base">
            {TAGLINE_SUB}
          </p>
          <div className="mt-5 flex items-center justify-center gap-2">
            <MoochieCoin className="h-6 w-6" />
            <MoochieCoin className="h-8 w-8" />
            <MoochieCoin className="h-6 w-6" />
          </div>
        </div>
      </motion.section>

      {/* ══════════════ How it works ══════════════ */}
      <Section
        title="How MiniMooch works"
        subtitle="Three steps. Zero cash. One happier planet."
      >
        <div id="how" className="grid scroll-mt-8 gap-4 sm:grid-cols-3">
          {HOW_IT_WORKS.map((step, i) => {
            const Icon = STEP_ICONS[i];
            return (
              <motion.div
                key={step.step}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.45, delay: i * 0.08 }}
                className="rounded-[24px] bg-white p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-mm-pink text-base font-bold text-mm-navy">
                    {step.step}
                  </span>
                  <Icon className="h-6 w-6 text-mm-icon" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-mm-navy">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-mm-navy2">
                  {step.desc}
                </p>
              </motion.div>
            );
          })}
        </div>
      </Section>

      {/* ══════════════ Why MiniMooch? — sustainability & savings ══════════════ */}
      <Section
        title={WHY_MINIMOOCH.title}
        subtitle="Swapping is smarter — for your wallet, your kids and the planet."
      >
        <div id="why" className="scroll-mt-8">
          <div className="rounded-[24px] bg-white p-6 sm:p-8">
            <p className="mx-auto max-w-3xl text-center text-sm font-semibold leading-relaxed text-mm-navy2 sm:text-[15px]">
              {WHY_MINIMOOCH.paragraph}
            </p>
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              {WHY_MINIMOOCH.pillars.map((p, i) => {
                const Icon = WHY_ICONS[p.icon];
                return (
                  <motion.div
                    key={p.title}
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.3 }}
                    transition={{ duration: 0.45, delay: i * 0.08 }}
                    className="flex flex-col items-center rounded-[20px] bg-mm-bg p-5 text-center"
                  >
                    <span
                      className={`flex h-12 w-12 items-center justify-center rounded-full ${
                        i === 0
                          ? "bg-mm-blue"
                          : i === 1
                            ? "bg-mm-pink"
                            : "bg-mm-blue"
                      }`}
                    >
                      <Icon className="h-6 w-6 text-mm-navy" aria-hidden="true" />
                    </span>
                    <h3 className="mt-3 text-base font-bold text-mm-navy">
                      {p.title}
                    </h3>
                    <p className="mt-1 text-[13px] font-semibold leading-relaxed text-mm-navy2">
                      {p.desc}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </Section>

      {/* ══════════════ Badges ══════════════ */}
      <Section
        title="Earn badges as you swap"
        subtitle="Badges build trust with the community and make your profile shine."
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 lg:grid-cols-8">
          {BADGES.map((badge, i) => (
            <motion.div
              key={badge.name}
              initial={{ opacity: 0, scale: 0.94 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.4, delay: (i % 4) * 0.05 }}
              className="flex flex-col items-center rounded-[20px] bg-white p-4 text-center"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-mm-pink">
                <MoochieCoin className="h-6 w-6" />
              </span>
              <p className="mt-2 text-[13px] font-bold text-mm-navy">
                {badge.name}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold leading-snug text-mm-navy2">
                {badge.desc}
              </p>
            </motion.div>
          ))}
        </div>
      </Section>

      {/* ══════════════ FAQ ══════════════ */}
      <Section
        title="Frequently asked"
        subtitle="Everything parents ask before their first swap."
      >
        <div id="faq" className="scroll-mt-8">
          <Accordion type="single" collapsible className="space-y-3">
            {FAQ_ITEMS.map((faq) => (
              <AccordionItem
                key={faq.q}
                value={faq.q}
                className="rounded-[20px] border-0 bg-white px-5"
              >
                <AccordionTrigger className="py-4 text-left text-[15px] font-bold text-mm-navy hover:no-underline">
                  {faq.q}
                </AccordionTrigger>
                <AccordionContent className="pb-5 text-sm leading-relaxed text-mm-navy2">
                  {faq.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </Section>

      {/* ══════════════ Post an item dialog (photo + details) ══════════════ */}
      <ListingDialog open={listOpen} onOpenChange={setListOpen} />
    </>
  );
}

/** Reusable section wrapper with heading + subtitle */
function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-12 sm:mt-14">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.5 }}
      >
        <h2 className="text-center text-[22px] font-bold text-mm-navy sm:text-[26px]">
          {title}
        </h2>
        <p className="mx-auto mt-1.5 max-w-xl text-center text-sm font-semibold text-mm-navy2 sm:text-[15px]">
          {subtitle}
        </p>
        <div className="mt-6">{children}</div>
      </motion.div>
    </section>
  );
}
