import { db } from "@/lib/db";
import { bad, json, mailAdmin } from "@/lib/minimooch/server";

/**
 * Support messages. They are always stored in the database, AND when the
 * owner configured SMTP_ADMIN_EMAIL (+ SMTP_*) the same message is emailed
 * straight to the owner's personal inbox — same behaviour as the PHP
 * backend's SUPPORT_INBOX.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim().slice(0, 60);
    const email = String(body.email ?? "").trim().toLowerCase();
    const topic = String(body.topic ?? "General question").trim();
    const message = String(body.message ?? "").trim().slice(0, 2000);

    if (!name) return bad("Please tell us your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return bad("Please enter a valid email so we can reply.");
    if (message.length < 5) return bad("Please write your question.");

    await db.supportMessage.create({
      data: { name, email, topic, message },
    });

    // Email the owner's personal inbox (no-op until SMTP_ADMIN_EMAIL is set)
    await mailAdmin(
      `[MiniMooch Support] ${topic} — from ${name}`,
      `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;background:#f6f7fb;padding:24px">
        <div style="background:#223F7B;border-radius:14px;padding:20px;color:#fff;text-align:center">
          <h2 style="margin:0">New support message</h2>
          <p style="color:#A9C9EF;margin:6px 0 0;font-size:13px">From the MiniMooch Support page</p>
        </div>
        <div style="background:#fff;border-radius:14px;padding:22px;margin-top:12px">
          <p style="margin:0;font-size:14px"><b>Name:</b> ${name}</p>
          <p style="margin:4px 0;font-size:14px"><b>Reply to:</b> ${email}</p>
          <p style="margin:4px 0;font-size:14px"><b>Topic:</b> ${topic}</p>
          <p style="margin:14px 0 0;font-size:14px;line-height:1.6;color:#234">${message}</p>
        </div>
      </div>`,
    );

    return json({ ok: true });
  } catch {
    return bad("Could not send the message. Please try again.", 500);
  }
}
