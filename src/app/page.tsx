"use client";

import {
  Facebook,
  Instagram,
  Mail,
  Music2,
  Twitter,
  Youtube,
} from "lucide-react";
import { AuthProvider, useAuth } from "@/components/minimooch/auth-context";
import { NavBar, TopBar } from "@/components/minimooch/top-bar";
import { HomeView } from "@/components/minimooch/home-view";
import { AuthView } from "@/components/minimooch/auth-view";
import { ProfileView } from "@/components/minimooch/profile-view";
import { SupportView } from "@/components/minimooch/support-view";
import { ChatView } from "@/components/minimooch/chat-view";
import { LegalView } from "@/components/minimooch/legal-view";
import { CategoryView } from "@/components/minimooch/category-page";
import { Celebrations } from "@/components/minimooch/celebrations";

function Shell() {
  const { view, go, me } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-[radial-gradient(120%_120%_at_50%_0%,#FDF0F3_0%,#FAE4E9_55%,#F7DCE3_100%)] font-sans">
      <div className="mx-auto w-full max-w-[790px] flex-1 px-4 pt-7 sm:max-w-[1180px] sm:px-6 sm:pt-9 lg:px-8">
        <TopBar />
        <NavBar />

        {view === "home" && <HomeView />}
        {view === "category" && <CategoryView />}
        {view === "auth" && <AuthView />}
        {view === "profile" && <ProfileView />}
        {view === "support" && <SupportView />}
        {view === "messages" && <ChatView />}
        {(view === "privacy" || view === "terms") && <LegalView doc={view} />}
      </div>

      {/* ============ Footer — About · Contact · Privacy · Terms + social ============ */}
      <footer
        id="footer"
        className="mt-14 scroll-mt-8 bg-mm-navy pb-[max(0px,env(safe-area-inset-bottom))]"
      >
        <div className="mx-auto w-full max-w-[790px] px-6 py-10 sm:max-w-[1180px] lg:px-8">
          <div className="grid gap-8 sm:grid-cols-[1.2fr_1fr_1fr] sm:gap-6">
            {/* Brand */}
            <div>
              <div className="flex items-center gap-2.5">
                <img
                  src="/logo-m-256.png"
                  alt="MiniMooch logo"
                  className="h-10 w-10 drop-shadow-[0_0_12px_rgba(56,182,255,0.45)]"
                />
                <p className="text-2xl font-bold text-white">MiniMooch</p>
              </div>
              <p className="mt-1 text-sm font-semibold text-mm-blue">
                Be fair. Be kind. Be moochy.
              </p>
              <p className="mt-3 max-w-xs text-xs font-semibold leading-relaxed text-white/60">
                The American swap &amp; share community for baby and kids items
                — powered by Moochies.
              </p>
              {/* Social icons */}
              <div className="mt-4 flex items-center gap-2.5">
                {[
                  { Icon: Facebook, label: "MiniMooch on Facebook", href: "https://facebook.com/minimooch" },
                  { Icon: Instagram, label: "MiniMooch on Instagram", href: "https://instagram.com/minimooch" },
                  { Icon: Twitter, label: "MiniMooch on X (Twitter)", href: "https://x.com/minimooch" },
                  { Icon: Youtube, label: "MiniMooch on YouTube", href: "https://youtube.com/@minimooch" },
                  { Icon: Music2, label: "MiniMooch on TikTok", href: "https://tiktok.com/@minimooch" },
                ].map(({ Icon, label, href }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white/85 transition-all hover:scale-110 hover:bg-mm-blue/40 hover:text-white"
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>

            {/* Company links */}
            <nav aria-label="Company links">
              <p className="text-xs font-bold uppercase tracking-widest text-mm-blue">
                Company
              </p>
              <ul className="mt-3 space-y-2.5 text-sm font-semibold text-white/85">
                <li>
                  <FooterLink
                    onClick={() => {
                      go("home");
                      requestAnimationFrame(() =>
                        document
                          .getElementById("about")
                          ?.scrollIntoView({ behavior: "smooth" })
                      );
                    }}
                  >
                    About us
                  </FooterLink>
                </li>
                <li>
                  <FooterLink
                    onClick={() => {
                      go("support");
                    }}
                  >
                    Contact us
                  </FooterLink>
                </li>
                <li>
                  <a
                    href="mailto:hello@minimooch.com"
                    className="flex items-center gap-2 text-white/85 transition-colors hover:text-white"
                  >
                    <Mail className="h-4 w-4" aria-hidden="true" />
                    hello@minimooch.com
                  </a>
                </li>
              </ul>
            </nav>

            {/* Legal links */}
            <nav aria-label="Legal links">
              <p className="text-xs font-bold uppercase tracking-widest text-mm-blue">
                Legal
              </p>
              <ul className="mt-3 space-y-2.5 text-sm font-semibold text-white/85">
                <li>
                  <FooterLink onClick={() => go("privacy")}>
                    Privacy Policy
                  </FooterLink>
                </li>
                <li>
                  <FooterLink onClick={() => go("terms")}>
                    Terms &amp; Conditions
                  </FooterLink>
                </li>
                <li>
                  <FooterLink
                    onClick={() => {
                      go("home");
                      requestAnimationFrame(() =>
                        document
                          .getElementById("faq")
                          ?.scrollIntoView({ behavior: "smooth" })
                      );
                    }}
                  >
                    FAQ
                  </FooterLink>
                </li>
                {!me && (
                  <li>
                    <FooterLink onClick={() => go("auth")}>
                      Create account
                    </FooterLink>
                  </li>
                )}
              </ul>
            </nav>
          </div>

          <div className="mt-8 border-t border-white/15 pt-5 text-center text-xs font-semibold text-white/60">
            &copy; 2026 MiniMooch — Swap, Save &amp; Share. Powered by Moochies.
          </div>
        </div>
      </footer>

      {/* "You won 20 Moochies" + badge-unlock celebrations (once each) */}
      <Celebrations />
    </div>
  );
}

/** Footer link rendered as a button so it can drive the hash router */
function FooterLink({
  onClick,
  children,
}: {
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className="text-left text-white/85 transition-colors hover:text-white"
    >
      {children}
    </button>
  );
}

export default function MiniMoochApp() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}
