#!/usr/bin/env node
/**
 * MiniMooch one-shot setup:
 *   1. creates .env from .env.example when missing (never overwrites)
 *   2. generates the Prisma client
 *   3. creates/updates the SQLite database (prisma db push)
 * Run:  npm run setup
 */
import { execSync } from "node:child_process";
import { copyFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.resolve(here, "..");

if (!existsSync(path.join(site, ".env"))) {
  copyFileSync(path.join(site, ".env.example"), path.join(site, ".env"));
  console.log("✅ .env created from .env.example");
} else {
  console.log("ℹ️  .env already exists — keeping your settings");
}

console.log("→ Generating the Prisma client…");
execSync("npx prisma generate", { cwd: site, stdio: "inherit" });

console.log("→ Creating the SQLite database (prisma db push)…");
execSync("npx prisma db push", { cwd: site, stdio: "inherit" });

console.log("\n🎉 Setup done — run  npm run dev  then open http://localhost:3000");
