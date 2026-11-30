"use client";

import { ArrowLeft } from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "./auth-context";
import { MoochieCoin } from "./icons";

type LegalDoc = {
  kind: "privacy" | "terms";
  eyebrow: string;
  title: string;
  updated: string;
  intro: string;
  sections: { heading: string; body: string }[];
};

const DOCS: Record<LegalDoc["kind"], LegalDoc> = {
  privacy: {
    kind: "privacy",
    eyebrow: "Legal",
    title: "Privacy Policy",
    updated: "Last updated: November 2026",
    intro:
      "MiniMooch is a community built by parents, for parents. We collect the minimum information needed to run our swap circle, we never sell your data, and you stay in control of your account at all times.",
    sections: [
      {
        heading: "1. What we collect",
        body: "When you create an account we store your name, email address, city, and password (hashed — we can never read it). When you list an item we store the photo, title, description and Moochie price you choose. When you chat with another parent we store those messages so both of you can read the conversation later.",
      },
      {
        heading: "2. How we use it",
        body: "Your information is used only to run the community: showing your listings, moving Moochies between wallets, sending you notifications (approvals, claims and balance updates by email), and keeping the marketplace safe. We never sell or rent your personal information to anyone.",
      },
      {
        heading: "3. What other parents see",
        body: "Other members can see your display name, city, listings, and public profile. Your email address and full name stay private unless you choose to share them while arranging a swap.",
      },
      {
        heading: "4. Payments",
        body: "Moochie pack purchases are processed by Stripe and PayPal. MiniMooch never sees or stores your full card details — payment data goes directly to the payment provider over an encrypted connection.",
      },
      {
        heading: "5. Children's privacy",
        body: "MiniMooch is a service for parents and guardians. Accounts are for adults 18+ only. We never knowingly collect information from children, and photos of kids should only be shared by their own parent or guardian.",
      },
      {
        heading: "6. Your rights",
        body: "You can update or delete your account at any time from your profile. Deleting your account removes your listings and personal details. For data requests under US state privacy laws (like CCPA), email privacy@minimooch.com and we will respond within 30 days.",
      },
    ],
  },
  terms: {
    kind: "terms",
    eyebrow: "Legal",
    title: "Terms & Conditions",
    updated: "Last updated: November 2026",
    intro:
      "Welcome to MiniMooch. By creating an account you agree to these simple rules — they keep our swap circle fair, safe and friendly for every family.",
    sections: [
      {
        heading: "1. Be fair. Be kind. Be moochy.",
        body: "MiniMooch is a community, not a classifieds site. Describe items honestly (condition, flaws, age), hand over what you promised, and treat other parents with respect. Harassment, spam or fake listings get accounts removed.",
      },
      {
        heading: "2. Moochies",
        body: "Moochies are community points, not money. You earn them by sharing items, receiving gifts, or buying packs in your wallet. Moochies have no cash value and cannot be exchanged back to money. Claims transfer Moochies between members instantly and are final once both parents confirm.",
      },
      {
        heading: "3. Swaps and handovers",
        body: "You arrange pick-up, delivery or shipping directly with the other parent. Check items in person before confirming a claim. MiniMooch facilitates the exchange of Moochies but does not own, inspect or guarantee the items listed.",
      },
      {
        heading: "4. What you may not list",
        body: "No broken or unsafe items, recalled products, car seats past their expiration date, used mattresses, food, medicine, weapons, or anything illegal in the United States. Listings are reviewed before going live, and we may remove anything that breaks these rules.",
      },
      {
        heading: "5. Buying Moochie packs",
        body: "Pack prices are shown in US dollars in your wallet (20 for $5 · 50 for $10 · 120 for $20). Purchases are handled by Stripe or PayPal and are non-refundable once Moochies are spent. If a payment fails, no Moochies are credited.",
      },
      {
        heading: "6. Accounts and termination",
        body: "One account per person. You must be 18 or older to join. We may suspend accounts that violate these terms, attempt fraud, or harm the community. You can close your account anytime — unused Moochies are forfeited when you leave.",
      },
    ],
  },
};

export function LegalView({ doc }: { doc: "privacy" | "terms" }) {
  const { go } = useAuth();
  const d = DOCS[doc];

  return (
    <motion.main
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="mt-6 rounded-[26px] bg-white p-6 sm:mt-8 sm:rounded-[30px] sm:p-10"
    >
      <button
        onClick={() => go("home")}
        className="flex items-center gap-1.5 text-sm font-bold text-mm-icon transition-colors hover:text-mm-navy"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to home
      </button>

      <div className="mt-4 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-mm-icon">
            {d.eyebrow}
          </p>
          <h1 className="mt-1 text-[26px] font-bold text-mm-navy sm:text-[32px]">
            {d.title}
          </h1>
          <p className="mt-1 text-xs font-semibold text-mm-navy/60">{d.updated}</p>
        </div>
        <MoochieCoin className="hidden h-16 w-16 shrink-0 opacity-70 sm:block" />
      </div>

      <p className="mt-5 rounded-2xl bg-mm-bg px-5 py-4 text-sm font-semibold leading-relaxed text-mm-navy sm:text-[15px]">
        {d.intro}
      </p>

      <div className="mt-6 space-y-5">
        {d.sections.map((s) => (
          <section key={s.heading}>
            <h2 className="text-[17px] font-bold text-mm-navy sm:text-lg">
              {s.heading}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-mm-navy2 sm:text-[15px]">
              {s.body}
            </p>
          </section>
        ))}
      </div>

      <p className="mt-8 border-t border-mm-pink/60 pt-4 text-xs font-semibold text-mm-navy/60">
        Questions about this document? Email us at{" "}
        <a
          href="mailto:hello@minimooch.com"
          className="text-mm-icon hover:underline"
        >
          hello@minimooch.com
        </a>{" "}
        — we answer every parent.
      </p>
    </motion.main>
  );
}
