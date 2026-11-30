/**
 * MiniMooch — production launcher. Finds the standalone server (nested or
 * not) and runs it with the site's .env values. Usage: `npm start`.
 */
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const root = __dirname + "/..";
const standalone = path.join(root, ".next", "standalone");

function findServerJs() {
  const direct = path.join(standalone, "server.js");
  if (fs.existsSync(direct)) return direct;
  if (fs.existsSync(standalone)) {
    for (const name of fs.readdirSync(standalone)) {
      const candidate = path.join(standalone, name, "server.js");
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return null;
}

const serverJs = findServerJs();
if (!serverJs) {
  console.error("✗ standalone build not found — run `npm run build` first.");
  process.exit(1);
}

process.env.NODE_ENV = process.env.NODE_ENV || "production";
console.log("MiniMooch starting (production)…");
const child = spawn("node", [serverJs], { stdio: "inherit", env: process.env });
child.on("exit", (code) => process.exit(code ?? 0));
