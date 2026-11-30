"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BadgeCheck, CircleX } from "lucide-react";
import { motion } from "framer-motion";
import { api, getToken } from "@/lib/minimooch/client";
import { useAuth } from "@/components/minimooch/auth-context";

/**
 * Landing page after the hosted payment (Stripe Checkout or PayPal):
 *   /pay/return?payment=ID&method=stripe&session_id=cs_...
 *   /pay/return?payment=ID&method=paypal&order_id=...
 *   /pay/return?...&cancelled=1
 * The server re-checks the money with the provider before crediting.
 */
export default function PayReturnPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <p className="text-sm font-bold text-mm-navy">Loading…</p>
        </div>
      }
    >
      <PayReturnInner />
    </Suspense>
  );
}

function PayReturnInner() {
  const params = useSearchParams();
  const { me } = useAuth();
  const done = useRef(false);
  const [state, setState] = useState<"working" | "ok" | "cancelled" | "bad">(
    "working",
  );
  const [result, setResult] = useState({ coins: 0, balance: 0, method: "" });

  useEffect(() => {
    if (done.current) return;
    done.current = true;

    if (params.get("cancelled")) {
      setState("cancelled");
      return;
    }
    if (!getToken()) {
      setState("bad");
      return;
    }
    const paymentId = params.get("payment") ?? "";
    const method = params.get("method") ?? "stripe";
    if (!paymentId) {
      setState("bad");
      return;
    }
    api<{ balance: number; coins: number; method: string }>(
      "/api/moochies/confirm",
      {
        method: "POST",
        body: {
          paymentId,
          sessionId: params.get("session_id") ?? "",
          orderId: params.get("order_id") ?? "",
        },
      },
    )
      .then((res) => {
        setResult(res);
        setState("ok");
        window.dispatchEvent(new Event("mm-refresh"));
      })
      .catch(() => setState("bad"));
  }, [params]);

  const providerName =
    result.method === "paypal" ? "PayPal" : "Stripe";

  return (
    <div className="flex min-h-[65vh] flex-col items-center justify-center px-4 text-center">
      {state === "working" && (
        <>
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
            className="h-14 w-14 rounded-full border-4 border-mm-blue border-t-transparent"
          />
          <p className="mt-5 text-lg font-bold text-mm-navy">
            Checking your payment…
          </p>
        </>
      )}

      {state === "ok" && (
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md rounded-[26px] bg-white p-8 shadow-sm"
        >
          <motion.div
            initial={{ scale: 0.4 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 14 }}
            className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-mm-blue"
          >
            <BadgeCheck className="h-9 w-9 text-white" />
          </motion.div>
          <p className="mt-5 text-2xl font-bold text-mm-navy">
            Payment successful! 🎉
          </p>
          <p className="mt-2 text-sm font-semibold leading-relaxed text-mm-navy2">
            {result.coins} Moochies were added to your wallet via {providerName}.
            Your balance is now{" "}
            <span className="font-bold text-mm-navy">{result.balance} Moochies</span>.
          </p>
          <Link
            href="/#/profile"
            className="mt-6 block w-full rounded-xl bg-mm-btn py-3 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover"
          >
            Back to my wallet
          </Link>
        </motion.div>
      )}

      {(state === "cancelled" || state === "bad") && (
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md rounded-[26px] bg-white p-8 shadow-sm"
        >
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-mm-pink">
            <CircleX className="h-9 w-9 text-mm-navy" />
          </div>
          <p className="mt-5 text-2xl font-bold text-mm-navy">
            {state === "cancelled" ? "Payment cancelled" : "Could not verify the payment"}
          </p>
          <p className="mt-2 text-sm font-semibold leading-relaxed text-mm-navy2">
            {state === "cancelled"
              ? "No money was taken. You can pick a pack again anytime from your wallet."
              : "We could not confirm this payment. If you were charged, support will sort it out — contact us with the payment reference."}
          </p>
          <Link
            href={me ? "/#/profile" : "/#/auth"}
            className="mt-6 block w-full rounded-xl bg-mm-btn py-3 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover"
          >
            {me ? "Back to my wallet" : "Back to sign in"}
          </Link>
        </motion.div>
      )}
    </div>
  );
}
