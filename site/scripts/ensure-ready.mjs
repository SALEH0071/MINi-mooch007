#!/usr/bin/env node
/**
 * MiniMooch auto-setup — runs automatically BEFORE `npm run dev` and `npm start`.
 *   1. creates .env from .env.example when missing (never overwrites)
 *   2. makes sure DATABASE_URL exists in .env (appends the default when missing)
 *   3. generates the Prisma client when missing
 *   4. syncs the SQLite database schema (prisma db push — fast & idempotent)
 * Result: `npm run dev` alone can never crash on a missing database again.
 */
import { execSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.resolve(here, "..");

let didSomething = false;

// ── 1) .env ──────────────────────────────────────────────────────────
if (!existsSync(path.join(site, ".env"))) {
  copyFileSync(path.join(site, ".env.example"), path.join(site, ".env"));
  console.log("✅ .env created from .env.example");
  didSomething = true;
} else {
  const envText = readFileSync(path.join(site, ".env"), "utf8");
  if (!/^DATABASE_URL\s*=/m.test(envText)) {
    appendFileSync(path.join(site, ".env"), '\nDATABASE_URL="file:./dev.db"\n');
    console.log("✅ DATABASE_URL added to your .env (it was missing)");
    didSomething = true;
  }
}

// ── 2) Prisma client ─────────────────────────────────────────────────
if (!existsSync(path.join(site, "node_modules", ".prisma", "client", "index.js"))) {
  console.log("→ Generating the Prisma client (first run)…");
  execSync("npx prisma generate", { cwd: site, stdio: "inherit" });
  didSomething = true;
}

// ── 3) SQLite database schema (fast when already in sync) ────────────
const push = spawnSync("npx", ["prisma", "db", "push", "--skip-generate"], {
  cwd: site,
  stdio: "pipe",
  encoding: "utf8",
  shell: process.platform === "win32",
});
if (push.status !== 0) {
  console.error("\n❌ Could not create/sync the database. Error was:\n");
  console.error(push.stderr || push.stdout);
  console.error("\n💡 Fix it with:  npm run setup   then run  npm run dev  again\n");
  process.exit(1);
} else {
  const out = (push.stdout || "") + (push.stderr || "");
  if (/already in sync/i.test(out)) {
    // silent — nothing to do
  } else {
    console.log("✅ SQLite database ready (dev.db)");
    didSomething = true;
  }
}

if (didSomething) console.log(""); // breathing room before next dev output
