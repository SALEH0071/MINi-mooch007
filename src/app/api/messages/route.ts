import { db } from "@/lib/db";
import { bad, getAuthUser, json, notify } from "@/lib/minimooch/server";

/** Friendly canned replies used by the seeded demo parents so every chat feels alive */
const DEMO_REPLIES = [
  "Salam! Yes, the item is still available 😊 When would you like to pick it up?",
  "Hi! Thanks for your message — my little one outgrew it, it's in great shape!",
  "Hello! We can meet this weekend if that works for you?",
  "Ahlan! Sure — I can also send you a photo of it if you want.",
  "Hi there! It's yours if you'd like it. I'm near the center, easy to reach.",
  "Salam! I saw your request — I'll keep it aside for you. Let's chat here to arrange the handover!",
];

const DEMO_EMAILS = [
  "amina@minimooch.dev",
  "youssef@minimooch.dev",
  "fatima@minimooch.dev",
  "omar@minimooch.dev",
  "khadija@minimooch.dev",
  "mehdi@minimooch.dev",
];

/** GET ?threads=1 → list of conversations;  GET ?with=<userId> → one conversation */
export async function GET(req: Request) {
  const me = await getAuthUser(req);
  if (!me) return bad("Not logged in.", 401);
  const url = new URL(req.url);

  if (url.searchParams.get("threads")) {
    const msgs = await db.message.findMany({
      where: { OR: [{ fromId: me.id }, { toId: me.id }] },
      orderBy: { createdAt: "desc" },
    });
    const byPartner = new Map<string, { last: (typeof msgs)[number]; unread: number }>();
    for (const m of msgs) {
      const partner = m.fromId === me.id ? m.toId : m.fromId;
      const entry = byPartner.get(partner);
      if (!entry) byPartner.set(partner, { last: m, unread: m.toId === me.id && !m.read ? 1 : 0 });
      else if (m.toId === me.id && !m.read) entry.unread += 1;
    }
    const partners = await db.user.findMany({
      where: { id: { in: Array.from(byPartner.keys()) } },
      select: { id: true, name: true, city: true },
    });
    const partnerMap = new Map<string, { id: string; name: string; city: string }>(
      partners.map((p) => [p.id, p]),
    );
    const threads = Array.from(byPartner.entries()).map(([id, v]) => ({
      userId: id,
      name: partnerMap.get(id)?.name ?? "Parent",
      city: partnerMap.get(id)?.city ?? "",
      lastKind: v.last.kind,
      lastText: v.last.kind === "text" ? v.last.text : v.last.kind === "voice" ? "Voice message" : "Photo",
      lastAt: v.last.createdAt,
      lastFromMe: v.last.fromId === me.id,
      unread: v.unread,
    }));
    threads.sort((a, b) => +new Date(b.lastAt) - +new Date(a.lastAt));
    return json({ threads });
  }

  const withId = url.searchParams.get("with");
  if (!withId) return bad("Missing ?with=<userId>");
  const other = await db.user.findUnique({
    where: { id: withId },
    select: { id: true, name: true, city: true, email: true },
  });
  if (!other) return bad("Parent not found.", 404);

  // Demo magic: seeded parents reply on their own a moment after you write
  if (DEMO_EMAILS.includes(other.email)) {
    // atomic check+insert so parallel polls can never produce double replies
    await db.$transaction(async (tx) => {
      const last = await tx.message.findFirst({
        where: { fromId: me.id, toId: other.id },
        orderBy: { createdAt: "desc" },
      });
      if (!last) return;
      const replyAfter = await tx.message.findFirst({
        where: { fromId: other.id, toId: me.id, createdAt: { gt: last.createdAt } },
      });
      const age = Date.now() - +new Date(last.createdAt);
      if (replyAfter || age <= 1500) return;
      const created = await tx.message.create({
        data: {
          fromId: other.id,
          toId: me.id,
          kind: "text",
          text: DEMO_REPLIES[Math.floor(Math.random() * DEMO_REPLIES.length)],
        },
      });
      await tx.notification.create({
        data: {
          userId: me.id,
          title: `New message from ${other.name}`,
          body: "Open your messages to read it and keep the swap going.",
          kind: "message",
        },
      });
      void created;
    });
  }

  const messages = await db.message.findMany({
    where: {
      OR: [
        { fromId: me.id, toId: withId },
        { fromId: withId, toId: me.id },
      ],
    },
    orderBy: { createdAt: "asc" },
    take: 200,
  });

  // Mark received messages as read
  await db.message.updateMany({
    where: { fromId: withId, toId: me.id, read: false },
    data: { read: true },
  });

  return json({
    partner: { id: other.id, name: other.name, city: other.city, isDemo: DEMO_EMAILS.includes(other.email) },
    messages: messages.map((m) => ({
      id: m.id,
      fromId: m.fromId,
      kind: m.kind,
      text: m.text,
      media: m.media,
      duration: m.duration,
      createdAt: m.createdAt,
    })),
  });
}

/** POST — send a message { toUserId, kind, text?, media?, duration? } */
export async function POST(req: Request) {
  const me = await getAuthUser(req);
  if (!me) return bad("Not logged in.", 401);

  const body = await req.json();
  const toUserId = String(body.toUserId ?? "");
  const kind = ["text", "voice", "image"].includes(body.kind) ? body.kind : "text";
  const text = String(body.text ?? "").trim().slice(0, 2000);
  const media =
    typeof body.media === "string" &&
    (body.media.startsWith("data:audio/") || body.media.startsWith("data:image/"))
      ? body.media.slice(0, 1_600_000)
      : null;
  const duration = Math.max(0, Math.min(180, Math.floor(Number(body.duration ?? 0))));

  if (!toUserId || toUserId === me.id) return bad("Pick someone to chat with.");
  const other = await db.user.findUnique({ where: { id: toUserId } });
  if (!other) return bad("Parent not found.", 404);
  if (kind === "text" && !text) return bad("Write a message first.");
  if (kind !== "text" && !media) return bad("Recording or photo missing.");

  const msg = await db.message.create({
    data: { fromId: me.id, toId: toUserId, kind, text, media, duration },
  });

  await notify(
    toUserId,
    `New message from ${me.name}`,
    kind === "text" ? text.slice(0, 80) : kind === "voice" ? "You received a voice message." : "You received a photo.",
    "message"
  );

  return json({
    message: {
      id: msg.id,
      fromId: msg.fromId,
      kind: msg.kind,
      text: msg.text,
      media: msg.media,
      duration: msg.duration,
      createdAt: msg.createdAt,
    },
  });
}
