/**
 * MiniMooch — after-build fixer.
 * Next.js sometimes nests the standalone output inside a folder named after
 * the project (when it detects a parent workspace). This script finds the
 * real standalone root and copies .next/static + public into it, so
 * `npm start` always works.
 */
const fs = require("fs");
const path = require("path");

const root = __dirname + "/..";
const standalone = path.join(root, ".next", "standalone");

function findServerRoot() {
  if (fs.existsSync(path.join(standalone, "server.js"))) return standalone;
  // nested layout: .next/standalone/<name>/
  if (fs.existsSync(standalone)) {
    for (const name of fs.readdirSync(standalone)) {
      const candidate = path.join(standalone, name);
      if (fs.existsSync(path.join(candidate, "server.js"))) return candidate;
    }
  }
  return null;
}

const serverRoot = findServerRoot();
if (!serverRoot) {
  console.error("✗ .next/standalone server.js not found — did `next build` finish?");
  process.exit(1);
}

fs.cpSync(path.join(root, ".next", "static"), path.join(serverRoot, ".next", "static"), { recursive: true });
fs.cpSync(path.join(root, "public"), path.join(serverRoot, "public"), { recursive: true });
fs.writeFileSync(path.join(root, ".next", "standalone-root.txt"), path.relative(root, serverRoot));
console.log("✓ standalone ready at:", path.relative(root, serverRoot));
