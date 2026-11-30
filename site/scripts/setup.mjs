#!/usr/bin/env node
/**
 * MiniMooch one-shot setup — thin wrapper around scripts/ensure-ready.mjs
 * so everything (npm install if needed, .env, prisma client, SQLite DB)
 * lives in ONE place used by both `npm run setup` and `npm run dev`.
 * Run:  npm run setup
 */
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.resolve(here, "..");

const res = spawnSync(process.execPath, [path.join(here, "ensure-ready.mjs")], {
  cwd: site,
  stdio: "inherit",
});

if (res.status !== 0) {
  console.error("\n❌ Setup failed — read the error above and fix it, then run  npm run setup  again.");
  process.exit(res.status ?? 1);
}

console.log("🎉 Setup done — run  npm run dev  then open http://localhost:3000");
