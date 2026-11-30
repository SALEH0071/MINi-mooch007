import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const quicksand = localFont({
  src: "../fonts/Quicksand-latin.woff2",
  variable: "--font-quicksand",
  weight: "300 700",
  display: "swap",
});

export const metadata: Metadata = {
  title: "MiniMooch — Swap, Save & Share",
  description:
    "MiniMooch is the community exchange platform where parents swap baby and kids items using Moochies. Give what you've outgrown, get what you need — Moochies make it easy.",
  keywords: [
    "MiniMooch",
    "Moochies",
    "swap",
    "parents",
    "kids items",
    "baby exchange",
    "community marketplace",
  ],
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/icon-512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: "/icon-192.png",
  },
  openGraph: {
    title: "MiniMooch — Swap, Save & Share",
    description:
      "Parents swap baby & kids items with Moochies — no cash, just community credits.",
    siteName: "MiniMooch",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${quicksand.variable} antialiased bg-background font-sans text-foreground`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
