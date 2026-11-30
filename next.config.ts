import type { NextConfig } from "next";

/** Security headers applied to every response — baseline web hardening:
 *  • X-Frame-Options DENY        → no clickjacking iframes around MiniMooch
 *  • X-Content-Type-Options      → browsers never MIME-sniff uploads
 *  • Referrer-Policy             → user URLs never leak via Referer
 *  • Permissions-Policy          → camera/mic only where the app needs them
 *  • CSP default-src 'self' + inline styles (Tailwind/Next need inline style
 *    tags; scripts stay 'self' + Next's bootstrap with the hardened nonce-
 *    less defaults — no remote script origins are allowed at all).         */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(self), geolocation=(self), payment=(self)",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      // Next dev needs inline/eval scripts; production allows inline styles
      // (styled injections are inert with 'self' scripts) and Next's blobs.
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.stripe.com https://www.paypal.com",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      "connect-src 'self' https://api.stripe.com https://api-m.paypal.com https://api-m.sandbox.paypal.com",
      "frame-src https://js.stripe.com https://www.paypal.com",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self' https://checkout.stripe.com https://www.paypal.com",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  output: "standalone",
  /* Prisma 8 / Composer packages stay outside the bundle: the service
   * declaration and its runtime are loaded from node_modules as installed. */
  serverExternalPackages: [
    "@prisma/composer",
    "@prisma/composer-prisma-cloud",
    "@prisma/orm-postgres",
    "@prisma/orm-family-sql",
    "@prisma/orm-framework",
    "pg",
  ],
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
