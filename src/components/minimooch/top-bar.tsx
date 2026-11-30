"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bell,
  ChevronDown,
  LogOut,
  Mail,
  MessageCircle,
  User,
  Wallet,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "./auth-context";
import { MoochieCoin } from "./icons";

const NAV_LINKS = [
  { id: "home", label: "Home", view: "home" as const },
  { id: "about", label: "About", anchor: "#about" },
  { id: "messages", label: "Messages", view: "messages" as const },
  { id: "support", label: "Support", view: "support" as const },
  { id: "contact", label: "Contact", anchor: "#footer" },
];

export function TopBar() {
  const { me, view, go, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Listen for incoming chat pings so the Messages badge stays live
  const [chatPing, setChatPing] = useState(0);
  useEffect(() => {
    const h = () => setChatPing((v) => v + 1);
    window.addEventListener("mm-chat-ping", h);
    return () => window.removeEventListener("mm-chat-ping", h);
  }, []);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setBellOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const markAllRead = async () => {
    if (!me) return;
    await fetch("/api/notifications/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    window.dispatchEvent(new CustomEvent("mm-refresh"));
  };

  const initials = (me?.user.name ?? "M")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <motion.header
      initial={{ opacity: 0, y: -14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="flex items-center justify-between"
      ref={wrapRef}
    >
      <button
        onClick={() => go("home")}
        className="group flex items-center gap-2 text-left transition-opacity hover:opacity-85"
        aria-label="MiniMooch home"
      >
        <img
          src="/logo-m-256.png"
          alt=""
          aria-hidden="true"
          className="h-9 w-9 drop-shadow-[0_2px_6px_rgba(34,63,123,0.25)] transition-transform duration-300 group-hover:scale-105 sm:h-12 sm:w-12"
        />
        <span className="text-[22px] font-bold leading-none tracking-tight text-mm-navy min-[420px]:text-[30px] sm:text-[40px]">
          MiniMooch
        </span>
      </button>

      {me ? (
        /* ── Logged in: notifications + balance on the RIGHT + avatar menu ── */
        <div className="flex items-center gap-1.5 sm:gap-3">
          {/* Messages */}
          <button
            key={chatPing}
            onClick={() => go("messages")}
            aria-label={`Messages${me.unreadMessages ? `, ${me.unreadMessages} unread` : ""}`}
            className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-mm-bluebtn/70 text-mm-navy transition-colors hover:bg-mm-bluebtn sm:h-11 sm:w-11"
          >
            <MessageCircle className="h-5 w-5" strokeWidth={2.4} />
            {me.unreadMessages > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D94F6B] px-1 text-[10px] font-bold text-white">
                {me.unreadMessages}
              </span>
            )}
          </button>

          {/* Notifications bell */}
          <div className="relative">
            <button
              onClick={() => {
                setBellOpen((v) => !v);
                setMenuOpen(false);
              }}
              aria-label={`Notifications${me.unread ? `, ${me.unread} unread` : ""}`}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-mm-bluebtn/70 text-mm-navy transition-colors hover:bg-mm-bluebtn sm:h-11 sm:w-11"
            >
              <Bell className="h-5 w-5" strokeWidth={2.4} />
              {me.unread > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-mm-btn px-1 text-[10px] font-bold text-white">
                  {me.unread}
                </span>
              )}
            </button>
            <AnimatePresence>
              {bellOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 z-50 mt-2 w-[320px] max-w-[86vw] overflow-hidden rounded-2xl border border-mm-pink bg-white shadow-xl"
                >
                  <div className="flex items-center justify-between border-b border-mm-pink/60 px-4 py-3">
                    <p className="text-sm font-bold text-mm-navy">Notifications</p>
                    <button
                      onClick={markAllRead}
                      className="text-xs font-bold text-mm-icon hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {me.notifications.length === 0 && (
                      <p className="px-4 py-6 text-center text-sm font-semibold text-mm-navy2">
                        Nothing yet — your news will appear here.
                      </p>
                    )}
                    {me.notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`border-b border-mm-pink/40 px-4 py-3 last:border-0 ${
                          n.read ? "opacity-70" : "bg-mm-bg/70"
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {!n.read && (
                            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-mm-icon" />
                          )}
                          <div className={n.read ? "" : "flex-1"}>
                            <p className="text-[13px] font-bold text-mm-navy">
                              {n.title}
                            </p>
                            <p className="mt-0.5 text-xs leading-relaxed text-mm-navy2">
                              {n.body}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Moochie balance — appears on the right, as requested */}
          <button
            onClick={() => go("profile")}
            className="flex items-center gap-1 rounded-xl bg-white/70 px-2.5 py-2 ring-2 ring-mm-blue transition-shadow hover:shadow-md sm:gap-1.5 sm:px-3.5 sm:py-2.5"
            aria-label="Open your Moochie wallet"
          >
            <MoochieCoin className="h-5 w-5 sm:h-6 sm:w-6" />
            <span className="text-sm font-bold text-mm-navy sm:text-base">
              {me.user.balance}
            </span>
          </button>

          {/* Avatar menu */}
          <div className="relative">
            <button
              onClick={() => {
                setMenuOpen((v) => !v);
                setBellOpen(false);
              }}
              className="flex items-center gap-1.5 rounded-xl bg-mm-bluebtn/70 py-1 pl-1 pr-1.5 transition-colors hover:bg-mm-bluebtn sm:py-2 sm:pl-2 sm:pr-2.5"
              aria-label="Account menu"
            >
              {me.user.avatar ? (
                <img
                  src={me.user.avatar}
                  alt=""
                  className="h-8 w-8 rounded-lg object-cover sm:h-9 sm:w-9"
                />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-mm-navy text-xs font-bold text-white sm:h-9 sm:w-9 sm:text-sm">
                  {initials}
                </span>
              )}
              <ChevronDown className="hidden h-4 w-4 text-mm-navy min-[420px]:block" strokeWidth={2.5} />
            </button>
            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-mm-pink bg-white shadow-xl"
                >
                  <div className="border-b border-mm-pink/60 px-4 py-3">
                    <p className="text-sm font-bold text-mm-navy">{me.user.name}</p>
                    <p className="truncate text-xs font-semibold text-mm-navy2">
                      {me.user.email}
                    </p>
                  </div>
                  <div className="p-1.5">
                    <MenuItem
                      icon={MessageCircle}
                      label="My messages"
                      onClick={() => {
                        setMenuOpen(false);
                        go("messages");
                      }}
                    />
                    <MenuItem
                      icon={User}
                      label="My profile"
                      onClick={() => {
                        setMenuOpen(false);
                        go("profile");
                      }}
                    />
                    <MenuItem
                      icon={Wallet}
                      label="My wallet"
                      onClick={() => {
                        setMenuOpen(false);
                        go("profile");
                      }}
                    />
                    <MenuItem
                      icon={Mail}
                      label="Support"
                      onClick={() => {
                        setMenuOpen(false);
                        go("support");
                      }}
                    />
                    <MenuItem
                      icon={LogOut}
                      label="Log out"
                      onClick={() => {
                        setMenuOpen(false);
                        logout();
                      }}
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      ) : (
        /* ── Guest: the mock-up Log In button ── */
        <button
          onClick={() => go("auth")}
          className="rounded-xl bg-mm-bluebtn px-6 py-2.5 text-[15px] font-bold text-mm-navy transition-colors hover:bg-[#9FC2EC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mm-navy sm:px-7"
        >
          Log In
        </button>
      )}
    </motion.header>
  );
}

function MenuItem({
  icon: Icon,
  label,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-bold text-mm-navy transition-colors hover:bg-mm-bg"
    >
      <Icon className="h-4 w-4 text-mm-icon" />
      {label}
    </button>
  );
}

/** Nav row below the header */
export function NavBar() {
  const { view, go } = useAuth();
  const activeId =
    view === "home"
      ? "home"
      : view === "support"
        ? "support"
        : view === "messages"
          ? "messages"
          : "";

  return (
    <nav
      aria-label="Main navigation"
      className="mm-scroll-x mt-4 flex items-center gap-4 overflow-x-auto pl-1 sm:mt-5 sm:gap-9"
    >
      {NAV_LINKS.map((link) => {
        const isActive = link.id === activeId && "view" in link;
        return (
          <a
            key={link.id}
            href={link.anchor ?? `#${link.view === "home" ? "/" : `/${link.view}`}`}
            onClick={(e) => {
              if ("view" in link && typeof link.view === "string") {
                e.preventDefault();
                go(link.view);
              }
            }}
            aria-current={isActive ? "page" : undefined}
            className={`shrink-0 whitespace-nowrap text-[15px] transition-colors min-[480px]:text-[16px] sm:text-lg ${
              isActive
                ? "font-bold text-mm-navy underline decoration-mm-icon decoration-[3px] underline-offset-[9px]"
                : "font-semibold text-mm-navy/70 hover:text-mm-navy"
            }`}
          >
            {link.label}
          </a>
        );
      })}
    </nav>
  );
}
