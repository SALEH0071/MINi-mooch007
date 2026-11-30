"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Search, Send } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api, type CommunityUser } from "@/lib/minimooch/client";
import { useAuth } from "./auth-context";
import { MoochieCoin } from "./icons";
import { GIFT_THEMES } from "./data";
import { useToast } from "@/hooks/use-toast";

/**
 * The "Send Moochies" experience — peer-to-peer gifting:
 * pick a parent → pick an amount & gift card → confirm → coins fly.
 */
export function SendMoochiesDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { me, refresh } = useAuth();
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const [friends, setFriends] = useState<CommunityUser[]>([]);
  const [query, setQuery] = useState("");
  const [recipient, setRecipient] = useState<CommunityUser | null>(null);
  const [amount, setAmount] = useState(5);
  const [custom, setCustom] = useState("");
  const [theme, setTheme] = useState(GIFT_THEMES[0]);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<{ name: string; amount: number } | null>(null);
  const [friendsLoadedFor, setFriendsLoadedFor] = useState(false);

  /** reset + load community members each time the dialog opens */
  if (open && !friendsLoadedFor) {
    setFriendsLoadedFor(true);
    setStep(1);
    setRecipient(null);
    setAmount(5);
    setCustom("");
    setNote("");
    setSent(null);
    setQuery("");
    api<{ users: CommunityUser[] }>("/api/community")
      .then((d) => setFriends(d.users))
      .catch(() => setFriends([]));
  }
  if (!open && friendsLoadedFor) {
    setFriendsLoadedFor(false);
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return friends;
    return friends.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.email.toLowerCase().includes(q) ||
        f.city.toLowerCase().includes(q)
    );
  }, [friends, query]);

  const finalAmount = custom ? Math.max(1, Math.floor(Number(custom) || 0)) : amount;
  const themeBg =
    theme.id === "thanks"
      ? "bg-mm-pink"
      : theme.id === "welcome"
        ? "bg-mm-blue"
        : theme.id === "birthday"
          ? "bg-[#F6D8B8]"
          : "bg-[#D9E9D9]";

  const send = async () => {
    if (!recipient) return;
    setSending(true);
    try {
      await api("/api/moochies/transfer", {
        method: "POST",
        body: {
          toEmail: recipient.email,
          amount: finalAmount,
          note: note || theme.line,
          theme: theme.id,
        },
      });
      await refresh();
      setSent({ name: recipient.name, amount: finalAmount });
    } catch (e) {
      toast({
        title: "Transfer failed",
        description: e instanceof Error ? e.message : "Please try again.",
      });
    } finally {
      setSending(false);
    }
  };

  const stepLabel = sent
    ? "Gift sent"
    : step === 1
      ? "Who receives the Moochies?"
      : step === 2
        ? "How many Moochies?"
        : "Confirm your gift";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-[24px] bg-white p-6">
        <DialogTitle className="flex items-center gap-2 text-lg font-bold text-mm-navy">
          <MoochieCoin className="h-6 w-6" />
          Send Moochies
        </DialogTitle>
        <p className="mt-0.5 text-sm font-semibold text-mm-navy2">{stepLabel}</p>

        <AnimatePresence mode="wait">
          {sent ? (
            /* ── Success state with coin burst ── */
            <motion.div
              key="sent"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="mt-5 flex flex-col items-center py-4 text-center"
            >
              <div className="relative">
                {[0, 1, 2, 3, 4].map((i) => (
                  <motion.span
                    key={i}
                    initial={{ opacity: 1, x: 0, y: 0, scale: 0.6 }}
                    animate={{
                      opacity: 0,
                      x: Math.cos((i * 2 * Math.PI) / 5) * 56,
                      y: Math.sin((i * 2 * Math.PI) / 5) * 56,
                      scale: 1.1,
                    }}
                    transition={{ duration: 0.9, delay: i * 0.06 }}
                    className="absolute left-1/2 top-1/2"
                  >
                    <MoochieCoin className="h-6 w-6" />
                  </motion.span>
                ))}
                <motion.div
                  initial={{ scale: 0.5 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 260, damping: 14 }}
                >
                  <MoochieCoin className="h-20 w-20" />
                </motion.div>
              </div>
              <p className="mt-5 text-lg font-bold text-mm-navy">
                {sent.amount} Moochies sent to {sent.name}!
              </p>
              <p className="mt-1 text-sm font-semibold text-mm-navy2">
                {sent.name} got a notification and your gift card.
              </p>
              <button
                onClick={() => onOpenChange(false)}
                className="mt-5 w-full rounded-xl bg-mm-btn py-2.5 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover"
              >
                Done
              </button>
            </motion.div>
          ) : step === 1 ? (
            /* ── Step 1: recipient picker ── */
            <motion.div
              key="s1"
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              className="mt-4"
            >
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mm-navy2"
                  aria-hidden="true"
                />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by name, city or email…"
                  aria-label="Search community members"
                  className="rounded-xl border-mm-blue bg-mm-bg pl-10 text-mm-navy placeholder:text-mm-navy/40"
                />
              </div>
              <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
                {filtered.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => {
                      setRecipient(f);
                      setStep(2);
                    }}
                    className="flex w-full items-center gap-3 rounded-2xl bg-mm-bg px-4 py-3 text-left transition-colors hover:bg-mm-blue/40"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-mm-blue text-xs font-bold text-mm-navy">
                      {f.name
                        .split(" ")
                        .map((p) => p[0])
                        .slice(0, 2)
                        .join("")
                        .toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-mm-navy">
                        {f.name}
                      </span>
                      <span className="block truncate text-xs font-semibold text-mm-navy2">
                        {f.city} · {f.email}
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-mm-icon" />
                  </button>
                ))}
                {filtered.length === 0 && (
                  <p className="py-6 text-center text-sm font-semibold text-mm-navy2">
                    No parents found for &ldquo;{query}&rdquo;.
                  </p>
                )}
              </div>
            </motion.div>
          ) : step === 2 ? (
            /* ── Step 2: amount + gift card + note ── */
            <motion.div
              key="s2"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              className="mt-4 space-y-4"
            >
              <div className="flex items-center gap-2 rounded-2xl bg-mm-bg px-3 py-2.5">
                <MoochieCoin className="h-5 w-5 shrink-0" />
                <p className="min-w-0 truncate text-sm font-bold text-mm-navy">
                  To {recipient?.name}
                </p>
                <button
                  onClick={() => setStep(1)}
                  className="ml-auto shrink-0 text-xs font-bold text-mm-icon hover:underline"
                >
                  Change
                </button>
              </div>

              <div>
                <p className="text-xs font-bold text-mm-navy">Quick amounts</p>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {[1, 5, 10, 20].map((v) => (
                    <button
                      key={v}
                      onClick={() => {
                        setAmount(v);
                        setCustom("");
                      }}
                      className={`rounded-xl py-2.5 text-sm font-bold transition-colors ${
                        !custom && amount === v
                          ? "bg-mm-btn text-white"
                          : "bg-mm-bg text-mm-navy hover:bg-mm-blue/40"
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
                <Input
                  value={custom}
                  onChange={(e) => setCustom(e.target.value.replace(/[^\d]/g, ""))}
                  inputMode="numeric"
                  placeholder="Or type your own amount…"
                  aria-label="Custom Moochie amount"
                  className="mt-2 rounded-xl border-mm-blue bg-white text-mm-navy placeholder:text-mm-navy/40"
                />
              </div>

              <div>
                <p className="text-xs font-bold text-mm-navy">Pick a gift card</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {GIFT_THEMES.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setTheme(t)}
                      className={`rounded-xl px-3 py-2.5 text-left text-[13px] font-bold transition-all ${
                        themeBg
                      } ${
                        theme.id === t.id
                          ? "ring-2 ring-mm-navy ring-offset-1"
                          : "opacity-70 hover:opacity-100"
                      } text-mm-navy`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={140}
                placeholder={`Add a note (optional) — "${theme.line}" is used if empty`}
                aria-label="Gift note"
                className="rounded-xl border-mm-blue bg-white text-mm-navy placeholder:text-mm-navy/40"
              />

              <div className="flex gap-2">
                <button
                  onClick={() => setStep(1)}
                  className="flex items-center gap-1.5 rounded-xl bg-mm-bg px-4 py-2.5 text-sm font-bold text-mm-navy transition-colors hover:bg-mm-blue/40"
                >
                  <ArrowLeft className="h-4 w-4" /> Back
                </button>
                <button
                  disabled={finalAmount < 1 || finalAmount > (me?.user.balance ?? 0)}
                  onClick={() => setStep(3)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-mm-btn py-2.5 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {finalAmount < 1 || finalAmount > (me?.user.balance ?? 0)
                    ? finalAmount < 1
                      ? "Enter an amount"
                      : "Not enough Moochies"
                    : "Review gift"}
                </button>
              </div>
            </motion.div>
          ) : (
            /* ── Step 3: themed gift-card review ── */
            <motion.div
              key="s3"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              className="mt-4"
            >
              <div
                className={`rounded-2xl ${themeBg} p-5 text-center text-mm-navy shadow-inner`}
              >
                <p className="text-xs font-bold uppercase tracking-wide opacity-70">
                  MiniMooch gift card · {theme.label}
                </p>
                <div className="mt-3 flex items-center justify-center gap-2">
                  <MoochieCoin className="h-10 w-10" />
                  <span className="text-3xl font-bold">{finalAmount}</span>
                </div>
                <p className="mt-2 text-sm font-semibold leading-snug">
                  {note || theme.line}
                </p>
                <p className="mt-3 text-xs font-bold opacity-80">
                  From {me?.user.name} → {recipient?.name}
                </p>
              </div>
              <p className="mt-3 text-center text-xs font-semibold text-mm-navy2">
                {finalAmount} Moochies leave your wallet instantly and land in{" "}
                {recipient?.name}&apos;s wallet.
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() => setStep(2)}
                  className="flex items-center gap-1.5 rounded-xl bg-mm-bg px-4 py-2.5 text-sm font-bold text-mm-navy transition-colors hover:bg-mm-blue/40"
                >
                  <ArrowLeft className="h-4 w-4" /> Edit
                </button>
                <button
                  disabled={sending}
                  onClick={send}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-mm-btn py-2.5 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover disabled:opacity-60"
                >
                  {sending ? (
                    "Sending…"
                  ) : (
                    <>
                      <Send className="h-4 w-4" /> Send gift
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {!sent && (
          <p className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-mm-navy2">
            <Check className="h-3.5 w-3.5 text-mm-icon" />
            Both wallets get a notification — Moochies never appear from nowhere.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
