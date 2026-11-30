/**
 * Local test stubs for MiniMooch v2:
 *  - HTTP mock of Stripe + PayPal REST APIs on 127.0.0.1:12111
 *  - SMTP capture server on 127.0.0.1:1025 (real SMTP conversation,
 *    messages stored per-recipient in memory + dumped to /tmp/mm-mail.json)
 */
import net from "net";
import fs from "fs";

// ────────────────────────────── SMTP capture server ──────────────────────
const mailboxes = {};

function smtpServer(socket) {
  let buffer = "";
  let state = "greet";
  let envelope = { from: null, to: [] };
  let dataLines = [];
  socket.write("220 mailstub.minimooch ESMTP ready\r\n");

  socket.on("data", (chunk) => {
    buffer += chunk.toString();
    let idx;
    while ((idx = buffer.indexOf("\r\n")) !== -1) {
      const line = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      handle(line);
    }
  });

  function respond(s) {
    socket.write(s + "\r\n");
  }

  function handle(line) {
    if (state === "data") {
      if (line === ".") {
        const raw = dataLines.join("\r\n");
        const to = (envelope.to[0] ?? "").replace(/^<|>$/g, "");
        (mailboxes[to] = mailboxes[to] ?? []).push({
          to,
          raw,
          at: new Date().toISOString(),
        });
        fs.writeFileSync("/tmp/mm-mail.json", JSON.stringify(mailboxes, null, 2));
        dataLines = [];
        state = "greet";
        respond("250 OK stored");
        return;
      }
      if (line.startsWith("..")) line = line.slice(1);
      dataLines.push(line);
      return;
    }
    const cmd = line.toUpperCase();
    if (cmd.startsWith("EHLO") || cmd.startsWith("HELO")) {
      respond("250-mailstub greets you\r\n250 OK");
    } else if (cmd.startsWith("MAIL FROM")) {
      envelope.from = line.slice(10).trim();
      respond("250 OK");
    } else if (cmd.startsWith("RCPT TO")) {
      envelope.to.push(line.slice(8).trim());
      respond("250 OK");
    } else if (cmd.startsWith("DATA")) {
      state = "data";
      respond("354 go ahead");
    } else if (cmd.startsWith("RSET")) {
      envelope = { from: null, to: [] };
      respond("250 OK");
    } else if (cmd.startsWith("QUIT")) {
      respond("221 bye");
      socket.end();
    } else if (cmd.startsWith("NOOP")) {
      respond("250 OK");
    } else {
      respond("250 OK");
    }
  }
}

net.createServer(smtpServer).listen(1025, "127.0.0.1", () =>
  console.log("SMTP stub on 127.0.0.1:1025"),
);

// ───────────────────────── Stripe / PayPal HTTP mock ─────────────────────
function json(res, code, obj) {
  res.writeHead(code, { "Content-Type": "application/json" });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve) => {
    let b = "";
    req.on("data", (c) => (b += c));
    req.on("end", () => resolve(b));
  });
}

const sessions = {}; // sessionId -> { paymentId, paid }

const http = await import("http");
http
  .createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1:12111");

    // ── Stripe ──
    if (url.pathname === "/v1/checkout/sessions" && req.method === "POST") {
      const form = new URLSearchParams(await readBody(req));
      const paymentId = form.get("metadata[paymentId]") ?? "pay_unknown";
      const sessionId = "cs_test_" + Math.random().toString(36).slice(2, 14);
      sessions[sessionId] = { paymentId, paid: true };
      return json(res, 200, {
        id: sessionId,
        url: `http://127.0.0.1:12111/stripe-hosted-pay?session_id=${sessionId}`,
      });
    }
    const m = url.pathname.match(/^\/v1\/checkout\/sessions\/(.+)$/);
    if (m) {
      const s = sessions[m[1]];
      return json(res, s ? 200 : 404, s
        ? { id: m[1], payment_status: "paid", status: "complete" }
        : { error: { message: "no such session" } });
    }

    // ── PayPal ──
    if (url.pathname === "/v1/oauth2/token") {
      return json(res, 200, { access_token: "pp_mock_token", expires_in: 3600 });
    }
    if (url.pathname === "/v2/checkout/orders" && req.method === "POST") {
      const body = JSON.parse((await readBody(req)) || "{}");
      const paymentId = body.purchase_units?.[0]?.custom_id ?? "pay_unknown";
      const orderId = "ORD" + Math.random().toString(36).slice(2, 12);
      return json(res, 200, {
        id: orderId,
        status: "CREATED",
        links: [
          { rel: "approve", href: `http://127.0.0.1:12111/pp-paypal-approve?order_id=${orderId}` },
        ],
      });
    }
    const c = url.pathname.match(/^\/v2\/checkout\/orders\/([^/]+)\/capture$/);
    if (c) {
      return json(res, 200, { id: c[1], status: "COMPLETED" });
    }

    json(res, 404, { error: { message: "stub: not found " + url.pathname } });
  })
  .listen(12111, "127.0.0.1", () =>
    console.log("Payments mock on 127.0.0.1:12111"),
  );
