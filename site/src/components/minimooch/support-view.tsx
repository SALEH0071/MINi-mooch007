"use client";

import { useState } from "react";
import { Clock, LifeBuoy, Mail, MessageSquareHeart, ShieldCheck } from "lucide-react";
import { motion } from "framer-motion";
import { api } from "@/lib/minimooch/client";
import { useAuth } from "./auth-context";
import { useToast } from "@/hooks/use-toast";

const TOPICS = [
  "General question",
  "Account & login",
  "Moochies & wallet",
  "Listings & swaps",
  "Report a problem",
];

export function SupportView() {
  const { me } = useAuth();
  const { toast } = useToast();
  const [name, setName] = useState(me?.user.name ?? "");
  const [email, setEmail] = useState(me?.user.email ?? "");
  const [topic, setTopic] = useState(TOPICS[0]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/api/support", {
        method: "POST",
        body: { name, email, topic, message },
      });
      setSent(true);
    } catch (err) {
      toast({
        title: "Could not send",
        description: err instanceof Error ? err.message : "Try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
      className="mt-6 grid gap-5 sm:mt-8 lg:grid-cols-[1fr_1.2fr]"
    >
      {/* Info panel */}
      <div className="space-y-5">
        <div className="relative overflow-hidden rounded-[26px] bg-mm-navy p-7 sm:p-8">
          <LifeBuoy className="absolute -right-5 -top-5 h-28 w-28 text-white/10" />
          <p className="text-2xl font-bold text-white">We&apos;re here for parents.</p>
          <p className="mt-2 text-sm font-semibold leading-relaxed text-mm-blue">
            Any question goes straight to the MiniMooch founder&apos;s personal
            inbox — a real human replies, usually within a day.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <InfoCard
            icon={Clock}
            title="Fast replies"
            desc="Most questions answered within 24 hours, 7 days a week."
          />
          <InfoCard
            icon={ShieldCheck}
            title="Safety first"
            desc="Report anything suspicious — we review every case by hand."
          />
          <InfoCard
            icon={Mail}
            title="Direct email"
            desc="Prefer email? Write to hello@minimooch.com anytime."
          />
          <InfoCard
            icon={MessageSquareHeart}
            title="Be moochy"
            desc="Kind, clear messages get the fastest, friendliest answers."
          />
        </div>
      </div>

      {/* Form panel */}
      <div className="rounded-[26px] bg-white p-6 sm:p-8">
        {sent ? (
          <div className="flex h-full flex-col items-center justify-center py-8 text-center">
            <motion.div
              initial={{ scale: 0.4 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 240, damping: 13 }}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-mm-blue"
            >
              <Mail className="h-8 w-8 text-mm-navy" />
            </motion.div>
            <p className="mt-4 text-xl font-bold text-mm-navy">Message sent!</p>
            <p className="mx-auto mt-2 max-w-xs text-sm font-semibold text-mm-navy2">
              We received your {topic.toLowerCase()} question and will reply to{" "}
              <span className="font-bold text-mm-navy">{email}</span> within 24
              hours.
            </p>
            <button
              onClick={() => {
                setSent(false);
                setMessage("");
              }}
              className="mt-6 rounded-xl bg-mm-bg px-6 py-2.5 text-sm font-bold text-mm-navy transition-colors hover:bg-mm-blue/40"
            >
              Send another message
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3.5">
            <h2 className="text-lg font-bold text-mm-navy">Send us a message</h2>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-mm-navy">
                Your name
              </span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="e.g. Salma B."
                className="mm-input"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-mm-navy">
                Your email (we reply here)
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="parent@example.com"
                className="mm-input"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-mm-navy">
                Topic
              </span>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="mm-input"
              >
                {TOPICS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-mm-navy">
                Your question
              </span>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
                minLength={5}
                rows={5}
                placeholder="Tell us what you need — missing Moochies, a swap issue, an idea for MiniMooch…"
                className="mm-input resize-none"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-mm-btn py-3 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover disabled:opacity-60"
            >
              {busy ? "Sending…" : "Send message"}
            </button>
            <p className="text-center text-[11px] font-semibold text-mm-navy2">
              Messages reach the founder&apos;s personal email inbox directly.
            </p>
          </form>
        )}
      </div>
    </motion.div>
  );
}

function InfoCard({
  icon: Icon,
  title,
  desc,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  desc: string;
}) {
  return (
    <div className="rounded-[22px] bg-white p-5">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-mm-pink">
        <Icon className="h-5 w-5 text-mm-icon" />
      </span>
      <p className="mt-2.5 text-sm font-bold text-mm-navy">{title}</p>
      <p className="mt-1 text-xs font-semibold leading-relaxed text-mm-navy2">
        {desc}
      </p>
    </div>
  );
}
