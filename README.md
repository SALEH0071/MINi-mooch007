<div align="center">

# 🐮 MiniMooch

**Swap, Save & Share — the friendly marketplace where parents exchange kids' items with Moochies coins.**

موقع MiniMooch — تبادل أغراض الأطفال بين الأولياء بعملة الموتشي. مبني بـ Next.js 16 + Prisma + SQLite، يعمل مباشرة بلا أي إعداد خارجي.

`Next.js 16` · `React 19` · `TypeScript` · `Prisma + SQLite` · `Tailwind 4` · `shadcn/ui`

</div>

---

## ✨ Features / الميزات

- 👤 **Instant accounts** — sign up or continue with Google and you are in immediately (+20 welcome Moochies, no email wall)
- 💬 **Live messages** — chat with parents, voice notes & images
- 📦 **Listings & claims** — post items, request swaps, live view counters
- 🪙 **Moochies wallet** — transfers, packs, badges & levels
- 🔐 **Hardened auth** — hashed passwords, one-time email codes, HttpOnly session cookie, brute-force guard, CSP headers
- 💳 **Real payments** — Stripe Checkout + PayPal Orders v2 (optional — works without them)

## 🚀 Quick start / التشغيل

```bash
# 1) enter the site folder
cd site

# 2) install & run — setup is automatic now:
#    npm run dev creates .env, the Prisma client and the SQLite DB by itself
npm install
npm run dev
```

Open **http://localhost:3000** — that's it. No external database, no keys required.

> One-shot manual setup still exists if you prefer it: `npm run setup`. Diagnostics: `npm run doctor` prints a health check in Arabic. Even if the database is missing, the sign-up/sign-in error message now tells you exactly what to run.

> Email sending (SMTP) and payments (Stripe/PayPal) are optional. Without them the site works perfectly: accounts activate instantly and the one-time sign-in code is shown on screen instead of being emailed. Add your keys later in `site/.env` (see `site/.env.example`).

## 🧪 Test accounts (seeded community)

The app seeds a small US community so the marketplace feels alive from the first visit — listings, chats and transfers all work right away.

## 📁 Structure / البنية

```
MiniMooch-v2/
├── site/               ← Next.js 16 app (the whole product: UI + API + SQLite)
│   ├── src/app/        ← pages & API routes (auth, listings, messages, payments…)
│   ├── src/components/ ← UI components
│   ├── prisma/         ← database schema (SQLite)
│   └── scripts/        ← setup / build / test helpers
├── backend-php-v2/     ← optional PHP/MySQL backend for WordPress hosting
└── *.txt / *.docx / *.pdf  ← Arabic setup & deploy guides
```

## 🔒 Secrets / الأمان

`site/.env` (keys) and `*.db` (user data) are **never committed** — they are excluded by `.gitignore`. `.env.example` is the template.

## 📦 Production

```bash
npm run build   # creates the standalone build
npm start       # runs it
```

---

<div align="center">

Be fair. Be kind. Be moochy. 🐮

</div>
