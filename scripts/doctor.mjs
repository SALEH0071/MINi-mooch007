#!/usr/bin/env node
/**
 * MiniMooch doctor — فحص شامل يطبع بالعربية ما الذي يعمل وما الذي معطّل.
 * التشغيل:  npm run doctor
 */
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.resolve(here, "..");

const ok = (m) => console.log("  ✔ " + m);
const bad = (m) => console.log("  ✘ " + m);
const hint = (m) => console.log("    💡 " + m);

console.log("\n════════════════════════════════════════════");
console.log("   MiniMooch Doctor — فحص صحة الموقع");
console.log("════════════════════════════════════════════\n");

let problems = 0;

// 1) Node
const major = Number(process.versions.node.split(".")[0]);
if (major >= 18) ok(`Node.js ${process.versions.node} — ممتاز`);
else { bad(`Node.js ${process.versions.node} قديم جداً`); hint("ثبّت Node 18 أو أحدث من nodejs.org"); problems++; }

// 2) node_modules
if (existsSync(path.join(site, "node_modules", "next")))
  ok("الاعتماديات (node_modules) مثبّتة");
else { bad("الاعتماديات غير مثبّتة"); hint("شغّل: npm install"); problems++; }

// 3) .env
let envText = "";
if (existsSync(path.join(site, ".env"))) {
  envText = readFileSync(path.join(site, ".env"), "utf8");
  ok(".env موجود");
} else { bad(".env غير موجود (هو ملف المفاتيح والإعدادات)"); hint("شغّل: npm run setup  — أو فقط npm run dev وسينشأ تلقائياً"); problems++; }

// 4) DATABASE_URL
let dbUrl = envText.match(/^DATABASE_URL\s*=\s*"?([^"\r\n]+)"?/m)?.[1];
if (dbUrl) ok(`DATABASE_URL مضبوط (${dbUrl})`);
else { bad("DATABASE_URL غير موجود في .env"); hint("أضف سطر: DATABASE_URL=\"file:./dev.db\"  — أو شغّل npm run setup"); problems++; }

// 5) Prisma client
if (existsSync(path.join(site, "node_modules", ".prisma", "client", "index.js")))
  ok("عميل Prisma مولّد");
else { bad("عميل Prisma غير مولّد — هذا يُسقط التسجيل والدخول فوراً!"); hint("شغّل: npm run setup"); problems++; }

// 5b) نسخة CLI المحلية (يجب أن تكون 6 — النسخة 8 حذف generate و db push)
const prismaPkg = path.join(site, "node_modules", "prisma", "package.json");
if (!existsSync(prismaPkg)) {
  bad("الـ CLI المحلي prisma غير مثبّت — npx سيسحب نسخة 8 من النت وكل الأوامر ستنهار");
  hint("شغّل داخل مجلد site:  npm install -D prisma@6.19.2");
  problems++;
} else {
  const v = JSON.parse(readFileSync(prismaPkg, "utf8")).version || "";
  const major = Number(v.split(".")[0]);
  if (major === 6) ok(`prisma CLI محلي ${v} — متوافق تماماً`);
  else { bad(`prisma CLI محلي ${v} غير متوافق (المشروع يحتاج 6.x)`); hint("شغّل: npm install -D prisma@6.19.2"); problems++; }
}

// 6) ملف قاعدة البيانات
if (dbUrl?.startsWith("file:")) {
  const rel = dbUrl.replace(/^file:/, "").trim();
  const dbPath = path.isAbsolute(rel) ? rel : path.join(site, "prisma", rel);
  if (existsSync(dbPath)) ok(`قاعدة البيانات موجودة (${path.relative(site, dbPath)})`);
  else { bad(`ملف قاعدة البيانات غير موجود (${path.relative(site, dbPath)})`); hint("شغّل: npm run setup  — سيُنشأ تلقائياً"); problems++; }
}

// 7) المنفذ 3000
const portProbe = createServer();
await new Promise((res) => {
  portProbe.once("error", () => {
    ok("المنفذ 3000 مستعمل — الموقع شغّال الآن غالباً (هذا طبيعي)");
    portProbe.close();
    res();
  });
  portProbe.once("listening", () => {
    ok("المنفذ 3000 حر — شغّل الموقع بـ npm run dev");
    portProbe.close();
    res();
  });
  portProbe.listen(3000);
});

console.log("");
if (problems === 0)
  console.log("🎉 كل شيء سليم! شغّل: npm run dev   ثم افتح http://localhost:3000\n");
else
  console.log(`⚠️  وجدت ${problems} مشكل(ة) فوق — صحّحها بالأوامر المقترحة ثم أعد الفحص.\n   الحل الجامع دائماً:  npm run setup\n`);
