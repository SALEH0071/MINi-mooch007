"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  KeyRound,
  Lock,
  MailCheck,
  ShieldCheck,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { api } from "@/lib/minimooch/client";
import { useAuth } from "./auth-context";
import { MoochieCoin } from "./icons";
import { useToast } from "@/hooks/use-toast";

const CITIES = [
  "New York, NY",
  "Los Angeles, CA",
  "Chicago, IL",
  "Houston, TX",
  "Phoenix, AZ",
  "Philadelphia, PA",
  "San Antonio, TX",
  "San Diego, CA",
  "Dallas, TX",
  "Austin, TX",
  "Miami, FL",
  "Seattle, WA",
  "Denver, CO",
  "Boston, MA",
  "Portland, OR",
  "Atlanta, GA",
  "Other city",
];

type Mode = "create" | "login";
type LoginMethod = "password" | "code";

export function AuthView() {
  const { loginWith, go } = useAuth();
  const { toast } = useToast();
  const [mode, setMode] = useState<Mode>("create");
  const [loginMethod, setLoginMethod] = useState<LoginMethod>("password");
  const [googleOpen, setGoogleOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [welcome, setWelcome] = useState(false);

  // create-account fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("Austin, TX");
  const [password, setPassword] = useState("");
  // login fields
  const [lemail, setLemail] = useState("");
  const [lpassword, setLpassword] = useState("");
  // one-time email-code login
  const [codeStep, setCodeStep] = useState<"email" | "code">("email");
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const [devCode, setDevCode] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const digitRefs = useRef<(HTMLInputElement | null)[]>([]);
  // google sign-in (parent types their Gmail address and name)
  const [gEmail, setGEmail] = useState("");
  const [gName, setGName] = useState("");

  /** resend countdown while the code screen is open */
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const afterAuth = async (token: string, isNew: boolean) => {
    await loginWith(token);
    if (isNew) setWelcome(true);
    else {
      go("home");
      toast({ title: "Welcome back!", description: "Your Moochies are waiting." });
    }
  };

  const submitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api<{ token: string }>("/api/auth/register", {
        method: "POST",
        body: { name, email, password, city },
      });
      // Account created, confirmed and signed in — straight to the welcome
      // celebration with the 20 welcome Moochies already in the wallet.
      await afterAuth(res.token, true);
    } catch (err) {
      toast({
        title: "Could not create the account",
        description: err instanceof Error ? err.message : "Try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  const submitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api<{ token: string }>("/api/auth/login", {
        method: "POST",
        body: { email: lemail, password: lpassword },
      });
      await afterAuth(res.token, false);
    } catch (err) {
      toast({
        title: "Login failed",
        description: err instanceof Error ? err.message : "Try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  /** ── one-time email code flow ──────────────────────────────────────── */
  const sendCode = async (resend = false) => {
    if (!lemail) {
      toast({ title: "Enter your email first", description: "We need to know where to send the code." });
      return;
    }
    setBusy(true);
    try {
      const res = await api<{ sent: boolean; devCode?: string }>(
        "/api/auth/send-code",
        { method: "POST", body: { email: lemail } },
      );
      setCodeStep("code");
      setDigits(Array(6).fill(""));
      setCooldown(45);
      setDevCode(res.devCode ?? null);
      toast({
        title: resend ? "New code sent ✅" : "Code sent 📬",
        description: `A 6-digit sign-in code is on its way to ${lemail}. It expires in 10 minutes.`,
      });
      requestAnimationFrame(() => digitRefs.current[0]?.focus());
    } catch (err) {
      toast({
        title: "Could not send the code",
        description: err instanceof Error ? err.message : "Try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async (code: string) => {
    if (!/^\d{6}$/.test(code) || busy) return;
    setBusy(true);
    try {
      const res = await api<{ token: string }>("/api/auth/verify-code", {
        method: "POST",
        body: { email: lemail, code },
      });
      await afterAuth(res.token, false);
    } catch (err) {
      toast({
        title: "Wrong or expired code",
        description: err instanceof Error ? err.message : "Try again.",
      });
      setDigits(Array(6).fill(""));
      requestAnimationFrame(() => digitRefs.current[0]?.focus());
    } finally {
      setBusy(false);
    }
  };

  const onDigit = (i: number, raw: string) => {
    const c = raw.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[i] = c;
    setDigits(next);
    if (c && i < 5) digitRefs.current[i + 1]?.focus();
  };

  const onDigitKey = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) {
      e.preventDefault();
      const next = [...digits];
      next[i - 1] = "";
      setDigits(next);
      digitRefs.current[i - 1]?.focus();
    }
    if (e.key === "ArrowLeft" && i > 0) digitRefs.current[i - 1]?.focus();
    if (e.key === "ArrowRight" && i < 5) digitRefs.current[i + 1]?.focus();
  };

  const onDigitPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = Array(6).fill("") as string[];
    pasted.split("").forEach((c, idx) => (next[idx] = c));
    setDigits(next);
    digitRefs.current[Math.min(pasted.length, 5)]?.focus();
  };

  // auto-verify the moment all six digits are in
  useEffect(() => {
    const code = digits.join("");
    if (codeStep === "code" && code.length === 6 && !busy) {
      void verifyCode(code);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [digits, codeStep]);

  const submitGoogle = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api<{ token: string; isNew: boolean }>("/api/auth/google", {
        method: "POST",
        body: { email: gEmail, name: gName || "Google Parent" },
      });
      setGoogleOpen(false);
      await afterAuth(res.token, res.isNew);
    } catch (err) {
      toast({
        title: "Google sign-in failed",
        description: err instanceof Error ? err.message : "Try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-6 grid gap-5 sm:mt-8 lg:grid-cols-[1fr_1.1fr]">
      {/* ── Welcome panel ── */}
      <div className="relative flex flex-col justify-between overflow-hidden rounded-[26px] bg-mm-navy p-7 sm:p-9">
        <MoochieCoin className="absolute -right-8 -top-8 h-36 w-36 opacity-20" />
        <MoochieCoin className="absolute -bottom-10 -left-8 h-44 w-44 opacity-15" />
        <div className="relative">
          <p className="text-2xl font-bold leading-snug text-white sm:text-[28px]">
            Join the moochy side of parenting.
          </p>
          <p className="mt-3 text-sm font-semibold leading-relaxed text-mm-blue sm:text-[15px]">
            Create your free account and 20 welcome Moochies land in your wallet
            instantly — enough for your first swaps, no credit card needed.
          </p>
        </div>
        <div className="relative mt-8 space-y-3">
          {[
            "20 Moochies welcome gift",
            "Sign in with password or an emailed code",
            "Bank-grade one-time codes (10 min, single use)",
            "Send Moochies to any parent",
          ].map((line) => (
            <p
              key={line}
              className="flex items-center gap-2 text-sm font-semibold text-white/90"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-mm-blue/30">
                <Check className="h-3 w-3 text-mm-blue" strokeWidth={3} />
              </span>
              {line}
            </p>
          ))}
        </div>
      </div>

      {/* ── Forms panel ── */}
      <div className="rounded-[26px] bg-white p-6 sm:p-8">
        <AnimatePresence mode="wait">
          {welcome ? (
            <motion.div
              key="welcome"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center py-6 text-center"
            >
              <motion.div
                initial={{ scale: 0.4, rotate: -12 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 240, damping: 13 }}
              >
                <MoochieCoin className="h-24 w-24" />
              </motion.div>
              <p className="mt-5 text-xl font-bold text-mm-navy">
                Your account is ready!
              </p>
              <p className="mt-2 text-sm font-semibold text-mm-navy2">
                We dropped <span className="font-bold text-mm-navy">20 Moochies</span>{" "}
                into your wallet — that is the welcome gift for every new parent.
              </p>
              <button
                onClick={() => go("home")}
                className="mt-6 w-full rounded-xl bg-mm-btn py-3 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover"
              >
                Start swapping
              </button>
              <button
                onClick={() => go("profile")}
                className="mt-2 text-sm font-bold text-mm-icon hover:underline"
              >
                See my wallet first
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="forms"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <div className="flex rounded-xl bg-mm-bg p-1">
                {(["create", "login"] as Mode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => setMode(m)}
                    className={`flex-1 rounded-lg py-2.5 text-sm font-bold transition-colors ${
                      mode === m
                        ? "bg-white text-mm-navy shadow-sm"
                        : "text-mm-navy2 hover:text-mm-navy"
                    }`}
                  >
                    {m === "create" ? "Create account" : "Log in"}
                  </button>
                ))}
              </div>

              {mode === "create" ? (
                <form onSubmit={submitCreate} className="mt-5 space-y-3">
                  <Field label="Your name">
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      minLength={2}
                      placeholder="e.g. Jessica B."
                      className="mm-input"
                    />
                  </Field>
                  <Field label="Email">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      placeholder="parent@example.com"
                      className="mm-input"
                    />
                  </Field>
                  <Field label="City">
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="mm-input"
                    >
                      {CITIES.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Password (6+ characters)">
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={6}
                      placeholder="Choose a password"
                      className="mm-input"
                    />
                  </Field>
                  <button
                    type="submit"
                    disabled={busy}
                    className="mt-1 w-full rounded-xl bg-mm-btn py-3 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover disabled:opacity-60"
                  >
                    {busy ? "Creating…" : "Create account · get 20 Moochies"}
                  </button>
                </form>
              ) : (
                <div className="mt-5">
                  {/* method switch */}
                  <div className="flex gap-2">
                    {(
                      [
                        { id: "password", label: "Password", icon: Lock },
                        { id: "code", label: "Email code", icon: MailCheck },
                      ] as { id: LoginMethod; label: string; icon: typeof Lock }[]
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setLoginMethod(m.id);
                          setCodeStep("email");
                        }}
                        className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 py-2.5 text-sm font-bold transition-colors ${
                          loginMethod === m.id
                            ? "border-mm-icon bg-mm-bg text-mm-navy"
                            : "border-mm-pink bg-white text-mm-navy2 hover:bg-mm-bg/60"
                        }`}
                      >
                        <m.icon className="h-4 w-4" />
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <AnimatePresence mode="wait">
                    {loginMethod === "password" ? (
                      <motion.form
                        key="pw"
                        initial={{ opacity: 0, x: -12 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -12 }}
                        onSubmit={submitLogin}
                        className="space-y-3 pt-4"
                      >
                        <Field label="Email">
                          <input
                            type="email"
                            value={lemail}
                            onChange={(e) => setLemail(e.target.value)}
                            required
                            placeholder="parent@example.com"
                            className="mm-input"
                          />
                        </Field>
                        <Field label="Password">
                          <input
                            type="password"
                            value={lpassword}
                            onChange={(e) => setLpassword(e.target.value)}
                            required
                            placeholder="Your password"
                            className="mm-input"
                          />
                        </Field>
                        <button
                          type="submit"
                          disabled={busy}
                          className="mt-1 w-full rounded-xl bg-mm-btn py-3 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover disabled:opacity-60"
                        >
                          {busy ? "Logging in…" : "Log in"}
                        </button>
                      </motion.form>
                    ) : codeStep === "email" ? (
                      <motion.form
                        key="code-email"
                        initial={{ opacity: 0, x: 12 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 12 }}
                        onSubmit={(e) => {
                          e.preventDefault();
                          void sendCode();
                        }}
                        className="space-y-3 pt-4"
                      >
                        <Field label="Email">
                          <input
                            type="email"
                            value={lemail}
                            onChange={(e) => setLemail(e.target.value)}
                            required
                            placeholder="parent@example.com"
                            className="mm-input"
                          />
                        </Field>
                        <button
                          type="submit"
                          disabled={busy}
                          className="mt-1 w-full rounded-xl bg-mm-btn py-3 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover disabled:opacity-60"
                        >
                          {busy ? "Sending…" : "Email me a code"}
                        </button>
                        <p className="flex items-start gap-1.5 rounded-xl bg-mm-bg px-3 py-2.5 text-[11px] font-semibold leading-relaxed text-mm-navy2">
                          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mm-icon" />
                          One-time code — valid 10 minutes, works once, expires
                          automatically. No password needed on shared devices.
                        </p>
                      </motion.form>
                    ) : (
                      <motion.div
                        key="code-enter"
                        initial={{ opacity: 0, x: 12 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 12 }}
                        className="pt-4"
                      >
                        <p className="text-center text-sm font-semibold text-mm-navy2">
                          We sent a 6-digit code to{" "}
                          <span className="font-bold text-mm-navy">{lemail}</span>
                        </p>
                        <div className="mt-4 flex justify-center gap-2" onPaste={onDigitPaste}>
                          {digits.map((d, i) => (
                            <input
                              key={i}
                              ref={(el) => {
                                digitRefs.current[i] = el;
                              }}
                              value={d}
                              onChange={(e) => onDigit(i, e.target.value)}
                              onKeyDown={(e) => onDigitKey(i, e)}
                              inputMode="numeric"
                              autoComplete="one-time-code"
                              maxLength={1}
                              aria-label={`Digit ${i + 1}`}
                              className="h-12 w-10 rounded-xl border-2 border-mm-pink bg-mm-bg/60 text-center text-xl font-bold text-mm-navy outline-none transition-colors focus:border-mm-icon focus:bg-white sm:w-12"
                            />
                          ))}
                        </div>
                        {busy && (
                          <p className="mt-3 text-center text-sm font-bold text-mm-icon">
                            Checking your code…
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={() => void verifyCode(digits.join(""))}
                          disabled={busy || digits.join("").length !== 6}
                          className="mt-4 w-full rounded-xl bg-mm-btn py-3 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover disabled:opacity-60"
                        >
                          Verify &amp; log in
                        </button>
                        {devCode && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = Array(6).fill("") as string[];
                              devCode.split("").forEach((c, idx) => (next[idx] = c));
                              setDigits(next);
                            }}
                            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-mm-bg px-4 py-2.5 text-xs font-bold text-mm-navy transition-colors hover:bg-mm-blue/40"
                          >
                            <KeyRound className="h-3.5 w-3.5 text-mm-icon" />
                            Email delivery not set up — your code is {devCode} (tap to fill)
                          </button>
                        )}
                        <div className="mt-3 flex items-center justify-between text-xs font-bold">
                          <button
                            type="button"
                            disabled={busy || cooldown > 0}
                            onClick={() => void sendCode(true)}
                            className="text-mm-icon transition-opacity hover:underline disabled:opacity-50"
                          >
                            {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend the code"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCodeStep("email");
                              setDigits(Array(6).fill(""));
                            }}
                            className="flex items-center gap-1 text-mm-navy2 hover:text-mm-navy"
                          >
                            <ArrowLeft className="h-3 w-3" /> Use password instead
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* Google divider + button */}
              <div className="my-4 flex items-center gap-3">
                <span className="h-px flex-1 bg-mm-pink" />
                <span className="text-xs font-bold text-mm-navy2">or</span>
                <span className="h-px flex-1 bg-mm-pink" />
              </div>
              <button
                onClick={() => setGoogleOpen(true)}
                className="flex w-full items-center justify-center gap-2.5 rounded-xl border-2 border-mm-blue bg-white py-3 text-sm font-bold text-mm-navy transition-colors hover:bg-mm-bg"
              >
                <GoogleG />
                Continue with Google
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── Google sign-in chooser ── */}
      <AnimatePresence>
        {googleOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4"
            onClick={() => setGoogleOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.94, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.94, y: 10 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl bg-white p-7 text-center shadow-2xl"
            >
              <GoogleG big />
              <p className="mt-3 text-lg font-semibold text-gray-800">
                Choose an account
              </p>
              <p className="text-xs text-gray-500">
                to continue to <span className="font-bold text-mm-navy">MiniMooch</span>
              </p>
              <form onSubmit={submitGoogle} className="mt-5 space-y-3 text-left">
                <input
                  value={gName}
                  onChange={(e) => setGName(e.target.value)}
                  placeholder="Full name (e.g. Salma B.)"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-mm-icon"
                  required
                />
                <input
                  type="email"
                  value={gEmail}
                  onChange={(e) => setGEmail(e.target.value)}
                  placeholder="Your Gmail address"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-mm-icon"
                  required
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-lg bg-[#1a73e8] py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  {busy ? "Connecting…" : "Continue"}
                </button>
              </form>
              <p className="mt-4 text-[10px] font-medium leading-relaxed text-gray-400">
                Your MiniMooch account opens instantly — 20 welcome Moochies
                included, no extra confirmation needed.
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-bold text-mm-navy">{label}</span>
      {children}
    </label>
  );
}

function GoogleG({ big }: { big?: boolean }) {
  return (
    <svg
      className={big ? "mx-auto h-9 w-9" : "h-5 w-5"}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.57 5.57 0 0 1-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29A7.2 7.2 0 0 1 4.89 12c0-.8.14-1.57.38-2.29V6.62H1.29a12 12 0 0 0 0 10.76l3.98-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42A11.98 11.98 0 0 0 12 0 11.99 11.99 0 0 0 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75Z"
      />
    </svg>
  );
}
