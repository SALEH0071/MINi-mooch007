"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BadgeCheck, MailWarning } from "lucide-react";
import { motion } from "framer-motion";
import { api, setToken } from "@/lib/minimooch/client";

/** The page the emailed confirmation link opens: /verify?token=... */
export default function VerifyPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <p className="text-sm font-bold text-mm-navy">Checking your link…</p>
        </div>
      }
    >
      <VerifyInner />
    </Suspense>
  );
}

function VerifyInner() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const done = useRef(false);
  const [state, setState] = useState<"working" | "ok" | "bad">("working");

  useEffect(() => {
    if (!token || done.current) return;
    done.current = true;
    api<{ token: string }>("/api/auth/verify", {
      method: "POST",
      body: { token },
    })
      .then((res) => {
        setToken(res.token); // session starts right after the click
        setState("ok");
        window.dispatchEvent(new Event("mm-refresh"));
      })
      .catch(() => setState("bad"));
  }, [token]);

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
            Confirming your account…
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
            Account confirmed! 🎉
          </p>
          <p className="mt-2 text-sm font-semibold leading-relaxed text-mm-navy2">
            Your email is verified and{" "}
            <span className="font-bold text-mm-navy">20 welcome Moochies</span>{" "}
            are already in your wallet. Happy swapping!
          </p>
          <Link
            href="/#/"
            className="mt-6 block w-full rounded-xl bg-mm-btn py-3 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover"
          >
            Start swapping
          </Link>
        </motion.div>
      )}

      {state === "bad" && (
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md rounded-[26px] bg-white p-8 shadow-sm"
        >
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-mm-pink">
            <MailWarning className="h-9 w-9 text-mm-navy" />
          </div>
          <p className="mt-5 text-2xl font-bold text-mm-navy">
            Link not valid
          </p>
          <p className="mt-2 text-sm font-semibold leading-relaxed text-mm-navy2">
            This confirmation link is invalid, expired, or was already used.
            Log in — if the account is still unconfirmed we will offer to send
            a new link.
          </p>
          <Link
            href="/#/auth"
            className="mt-6 block w-full rounded-xl bg-mm-btn py-3 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover"
          >
            Back to sign in
          </Link>
        </motion.div>
      )}
    </div>
  );
}
