import { db } from "@/lib/db";
import {
  bad,
  getAuthUser,
  json,
  publicUser,
} from "@/lib/minimooch/server";

/** ── Profile update API — PATCH /api/me/profile ──────────────────────────
 *  Accepts name / city / bio plus the avatar & cover images.
 *
 *  Security model (uploads are the risky part, so they are treated like
 *  untrusted input end-to-end):
 *   • Only data: URLs of image/jpeg | image/png | image/webp are accepted.
 *   • Magic-byte sniffing — the declared MIME must match the real header
 *     bytes, so a renamed .exe/.html cannot slip through as an "image".
 *   • Hard size caps (avatar 400 KB, cover 1.2 MB of decoded bytes) —
 *     the client crops & downscales before upload; huge payloads are
 *     rejected instead of stored.
 *   • Everything is stored as a plain string in SQLite (no filesystem
 *     execution), and rendered with <img> — never as HTML.
 *   • Update flood-guard: max 20 saves per 10 minutes per account.        */

const AVATAR_MAX_BYTES = 400 * 1024;
const COVER_MAX_BYTES = 1_200 * 1024;

const MAGIC: { mime: string; test: (b: Buffer) => boolean }[] = [
  { mime: "image/jpeg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    mime: "image/png",
    test: (b) =>
      b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  },
  {
    mime: "image/webp",
    test: (b) =>
      b.toString("latin1", 0, 4) === "RIFF" &&
      b.toString("latin1", 8, 12) === "WEBP",
  },
];

/** Returns the decoded buffer, or an error string. */
function validateImage(
  dataUrl: string,
  maxBytes: number,
  label: string
): Buffer | string {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(
    dataUrl
  );
  if (!m) return `${label} must be a JPEG, PNG or WebP image.`;
  const declared = m[1];
  let buf: Buffer;
  try {
    buf = Buffer.from(m[2], "base64");
  } catch {
    return `${label} could not be decoded.`;
  }
  if (buf.length === 0) return `${label} is empty.`;
  if (buf.length > maxBytes)
    return `${label} is too large (max ${Math.round(maxBytes / 1024)} KB after cropping).`;
  const magic = MAGIC.find((x) => x.mime === declared);
  if (!magic || !magic.test(buf))
    return `${label} file content does not look like a real ${declared}.`;
  return buf;
}

/** flood-guard: max 20 profile saves / 10 min / user */
const saves = new Map<string, number[]>();
const SAVE_WINDOW_MS = 10 * 60_000;
const MAX_SAVES = 20;

function saveFlooded(key: string): boolean {
  const now = Date.now();
  const arr = (saves.get(key) ?? []).filter((t) => now - t < SAVE_WINDOW_MS);
  saves.set(key, arr);
  return arr.length >= MAX_SAVES;
}

export async function PATCH(req: Request) {
  const me = await getAuthUser(req);
  if (!me) return bad("Not logged in.", 401);
  if (saveFlooded(me.id))
    return bad("Too many profile saves — please wait a few minutes.", 429);

  const body = await req.json().catch(() => ({}));

  // ── text fields (all optional) ──
  const data: {
    name?: string;
    city?: string;
    bio?: string;
    avatar?: string | null;
    cover?: string | null;
  } = {};

  if (body.name !== undefined) {
    const name = String(body.name).trim().replace(/\s+/g, " ");
    if (name.length < 2 || name.length > 40)
      return bad("Name must be 2–40 characters.");
    data.name = name;
  }
  if (body.city !== undefined) {
    const city = String(body.city).trim().slice(0, 60);
    data.city = city;
  }
  if (body.bio !== undefined) {
    const bio = String(body.bio).trim().slice(0, 120);
    data.bio = bio;
  }

  // ── images (pass null to remove) ──
  for (const [field, maxBytes, label] of [
    ["avatar", AVATAR_MAX_BYTES, "Profile photo"],
    ["cover", COVER_MAX_BYTES, "Cover photo"],
  ] as const) {
    if (body[field] === undefined) continue;
    const v = body[field];
    if (v === null) {
      data[field] = null; // explicit removal
      continue;
    }
    const result = validateImage(String(v), maxBytes, label);
    if (typeof result === "string") return bad(result);
    // store a canonical data URL with the *verified* mime
    const mime = String(v).slice(5, String(v).indexOf(";"));
    data[field] = `data:${mime};base64,${result.toString("base64")}`;
  }

  if (Object.keys(data).length === 0)
    return bad("Nothing to update.");

  const updated = await db.user.update({
    where: { id: me.id },
    data,
  });

  return json({ ok: true, user: publicUser(updated) });
}
