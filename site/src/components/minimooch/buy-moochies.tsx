"use client";

import { useEffect, useState } from "react";
import {
  CreditCard,
  Landmark,
  Lock,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api } from "@/lib/minimooch/client";
import { MoochieCoin } from "./icons";
import { WALLET_PACKS } from "./data";
import { useToast } from "@/hooks/use-toast";

/** Card brands offered in the "Select card" dropdown. The card NUMBER itself
 *  is never typed inside MiniMooch — after you pick a brand you continue on
 *  the provider's PCI-DSS hosted page, which is the safest pattern that
 *  exists: MiniMooch's servers never touch card data at all. */
const CARD_BRANDS = [
  { id: "visa", label: "Visa", dot: "bg-[#1A1F71]" },
  { id: "mastercard", label: "Mastercard", dot: "bg-[#EB001B]" },
  { id: "amex", label: "American Express", dot: "bg-[#2E77BC]" },
  { id: "discover", label: "Discover", dot: "bg-[#F68121]" },
] as const;

type PayConfig = { stripe: boolean; paypal: boolean; paypalEmail: string };

/** Buy Moochies — 20/$5 · 50/$10 · 120/$20 with REAL Stripe / PayPal checkout */
export function BuyMoochiesDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { toast } = useToast();
  const [packId, setPackId] = useState("pack50");
  const [method, setMethod] = useState<"card" | "paypal">("card");
  const [brand, setBrand] = useState<string>("visa");
  const [cfg, setCfg] = useState<PayConfig | null>(null);
  const [state, setState] = useState<"pick" | "processing">("pick");
  const [wasOpen, setWasOpen] = useState(false);

  /** fresh checkout + fresh config every time the dialog opens */
  if (open && !wasOpen) {
    setWasOpen(true);
    setState("pick");
    api<PayConfig>("/api/payments/config")
      .then((c) => {
        setCfg(c);
        // card rail not ready (no STRIPE_SECRET_KEY yet) → land on PayPal
        if (c && c.stripe === false) setMethod("paypal");
      })
      .catch(() => setCfg(null));
  }
  if (!open && wasOpen) {
    setWasOpen(false);
  }

  const pack = WALLET_PACKS.find((p) => p.id === packId)!;
  const brandLabel = CARD_BRANDS.find((b) => b.id === brand)?.label ?? "card";

  /** Start a REAL payment: the browser is redirected to the provider's
   *  secure hosted page (Stripe card form / PayPal login). Moochies are
   *  credited when the wallet comes back to /pay/return. */
  const pay = async () => {
    setState("processing");
    try {
      const res = await api<{ url: string }>("/api/moochies/purchase", {
        method: "POST",
        body: { packId, method: method === "card" ? "stripe" : "paypal" },
      });
      // hand over to the provider's secure payment page
      window.location.href = res.url;
    } catch (e) {
      setState("pick");
      toast({
        title: "Payment failed",
        description: e instanceof Error ? e.message : "Please try again.",
      });
    }
  };

  const cardReady = cfg?.stripe !== false; // unknown config = assume ready
  const paypalReady = cfg?.paypal !== false;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-[24px] bg-white p-6">
        <DialogTitle className="flex items-center gap-2 text-lg font-bold text-mm-navy">
          <Wallet className="h-5 w-5 text-mm-icon" />
          Buy Moochies
        </DialogTitle>
        <p className="mt-0.5 text-sm font-semibold text-mm-navy2">
          Top up your wallet — 1 Moochie is about $0.50 of swap value.
        </p>

        <AnimatePresence mode="wait">
          {state === "pick" && (
            <motion.div
              key="pick"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="mt-4"
            >
              <div className="grid grid-cols-3 gap-2">
                {WALLET_PACKS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setPackId(p.id)}
                    className={`relative flex flex-col items-center rounded-2xl px-2 py-4 transition-all ${
                      packId === p.id
                        ? "bg-mm-bg ring-2 ring-mm-navy"
                        : "bg-mm-bg/60 hover:bg-mm-bg"
                    }`}
                  >
                    {p.tag === "Best value" && (
                      <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-mm-icon px-2 py-0.5 text-[9px] font-bold text-white">
                        Best value
                      </span>
                    )}
                    <MoochieCoin className="h-7 w-7" />
                    <span className="mt-1.5 text-xl font-bold text-mm-navy">
                      {p.coins}
                    </span>
                    <span className="text-[11px] font-bold text-mm-navy2">
                      ${p.price}
                    </span>
                  </button>
                ))}
              </div>

              <p className="mt-4 text-xs font-bold text-mm-navy">Payment method</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  onClick={() => setMethod("card")}
                  className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-all ${
                    method === "card"
                      ? "bg-mm-navy text-white"
                      : "bg-mm-bg text-mm-navy hover:bg-mm-blue/40"
                  }`}
                >
                  <CreditCard className="h-4 w-4" /> Select card
                </button>
                <button
                  onClick={() => setMethod("paypal")}
                  className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-all ${
                    method === "paypal"
                      ? "bg-mm-navy text-white"
                      : "bg-mm-bg text-mm-navy hover:bg-mm-blue/40"
                  }`}
                >
                  <Wallet className="h-4 w-4" /> PayPal
                </button>
              </div>

              {/* ── card panel: brand picker ── */}
              <AnimatePresence initial={false}>
                {method === "card" && (
                  <motion.div
                    key="card"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-3 rounded-2xl border-2 border-mm-bg p-3.5">
                      <p className="text-xs font-bold text-mm-navy">
                        Select card
                      </p>
                      <Select value={brand} onValueChange={setBrand}>
                        <SelectTrigger className="mt-2 w-full rounded-xl border-2 border-mm-bg bg-white text-sm font-bold text-mm-navy focus:ring-mm-icon">
                          <SelectValue placeholder="Choose your card type" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-mm-pink bg-white">
                          {CARD_BRANDS.map((b) => (
                            <SelectItem
                              key={b.id}
                              value={b.id}
                              className="text-sm font-bold text-mm-navy"
                            >
                              <span className="flex items-center gap-2">
                                <span className={`h-3 w-3 rounded-full ${b.dot}`} />
                                {b.label}
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="mt-2 text-[11px] font-semibold leading-relaxed text-mm-navy2">
                        You&apos;ll enter the {brandLabel} number on the secure
                        Stripe page — MiniMooch never sees or stores card
                        numbers.
                      </p>
                      {!cardReady && (
                        <p className="mt-1.5 text-[11px] font-bold text-[#B8860B]">
                          Card payments activate once STRIPE_SECRET_KEY is set
                          in .env — use PayPal meanwhile.
                        </p>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ── paypal panel: receiver info ── */}
              <AnimatePresence initial={false}>
                {method === "paypal" && (
                  <motion.div
                    key="paypal"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-3 rounded-2xl border-2 border-mm-bg p-3.5">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-mm-navy">
                        <Landmark className="h-3.5 w-3.5 text-mm-icon" />
                        You will pay MiniMooch&apos;s PayPal account
                      </p>
                      <p className="mt-1.5 rounded-lg bg-mm-bg px-3 py-2 text-sm font-bold text-mm-navy">
                        {cfg?.paypalEmail ?? "dz.digital.tech@gmail.com"}
                      </p>
                      <p className="mt-2 text-[11px] font-semibold leading-relaxed text-mm-navy2">
                        PayPal shows you the receiver before you confirm — the
                        amount is captured only after your approval.
                      </p>
                      {!paypalReady && (
                        <p className="mt-1.5 text-[11px] font-bold text-[#B8860B]">
                          PayPal activates once PAYPAL_CLIENT_ID /
                          PAYPAL_CLIENT_SECRET are set in .env — use card
                          meanwhile.
                        </p>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <button
                onClick={pay}
                className="mt-4 w-full rounded-xl bg-mm-btn py-3 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover"
              >
                Pay ${pack.price} · Get {pack.coins} Moochies
              </button>

              {/* security strip */}
              <div className="mt-3 flex items-start gap-2 rounded-xl bg-[#F0F6FF] px-3.5 py-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-mm-royal" />
                <p className="text-[11px] font-semibold leading-relaxed text-mm-navy2">
                  <span className="font-bold text-mm-navy">Bank-grade
                  protection:</span> 3-D Secure verification · PCI-DSS Level 1
                  providers · TLS encryption · server-verified amounts ·
                  Moochies credited exactly once, only after the money is
                  confirmed.
                </p>
              </div>
              <p className="mt-2 flex items-center justify-center gap-1 text-[11px] font-semibold text-mm-navy2">
                <Lock className="h-3 w-3" />
                You will pay on the secure{" "}
                {method === "card" ? "Stripe" : "PayPal"} page — Moochies land
                in your wallet right after the payment succeeds.
              </p>
            </motion.div>
          )}

          {state === "processing" && (
            <motion.div
              key="processing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="mt-6 flex flex-col items-center py-6"
            >
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 0.9, ease: "linear" }}
              >
                <MoochieCoin className="h-14 w-14" />
              </motion.div>
              <p className="mt-4 text-sm font-bold text-mm-navy">
                Opening the secure {method === "card" ? "Stripe" : "PayPal"}{" "}
                payment page…
              </p>
              <p className="mt-1 text-xs font-semibold text-mm-navy2">
                If nothing happens in a few seconds, check for a popup blocker.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
}
