"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ImagePlus,
  Mic,
  MessageCircle,
  Play,
  Plus,
  Search,
  Send,
  Square,
  Users,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { io, type Socket } from "socket.io-client";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { api, type CommunityUser } from "@/lib/minimooch/client";
import { useAuth } from "./auth-context";
import { MoochieCoin } from "./icons";
import { useToast } from "@/hooks/use-toast";

type Thread = {
  userId: string;
  name: string;
  city: string;
  lastKind: string;
  lastText: string;
  lastAt: string;
  lastFromMe: boolean;
  unread: number;
};

type Msg = {
  id: string;
  fromId: string;
  toId?: string;
  kind: string;
  text: string;
  media: string | null;
  duration: number;
  createdAt: string;
};

type Partner = { id: string; name: string; city: string; isDemo?: boolean };

/** Listen for "chat with this parent" requests coming from item cards */
export function openChatWith(userIdOrEmail: string, name: string) {
  window.dispatchEvent(
    new CustomEvent("mm-chat", {
      detail: { userId: userIdOrEmail, name },
    })
  );
}

function timeAgo(iso: string): string {
  const diff = Date.now() - +new Date(iso);
  const m = Math.floor(diff / 60000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Tiny friendly voice player for voice bubbles */
function VoiceBubble({
  media,
  duration,
  mine,
}: {
  media: string;
  duration: number;
  mine: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (playing) {
      a.pause();
      setPlaying(false);
    } else {
      a.play().catch(() => setPlaying(false));
      setPlaying(true);
    }
  };

  return (
    <span className="flex min-w-[120px] items-center gap-2.5">
      <button
        onClick={toggle}
        aria-label={playing ? "Pause voice message" : "Play voice message"}
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform hover:scale-105 ${
          mine ? "bg-white/25 text-white" : "bg-mm-blue text-mm-navy"
        }`}
      >
        {playing ? (
          <Square className="h-3.5 w-3.5 fill-current" />
        ) : (
          <Play className="ml-0.5 h-4 w-4 fill-current" />
        )}
      </button>
      <span className="flex h-7 flex-1 items-end gap-[3px]" aria-hidden="true">
        {[6, 11, 16, 22, 15, 10, 18, 24, 14, 8, 12, 20, 9, 5].map((h, i) => (
          <span
            key={i}
            style={{ height: `${h}px`, animationDelay: `${i * 90}ms` }}
            className={`w-[3px] rounded-full ${playing ? "animate-voicebar" : ""} ${
              mine ? "bg-white/60" : "bg-mm-icon/60"
            }`}
          />
        ))}
      </span>
      <span className={`shrink-0 text-[11px] font-bold ${mine ? "text-white/85" : "text-mm-navy2"}`}>
        0:{String(duration || 1).padStart(2, "0")}
      </span>
      <audio
        ref={audioRef}
        src={media}
        onEnded={() => setPlaying(false)}
        onPause={() => setPlaying(false)}
        className="hidden"
      />
    </span>
  );
}

/** Downscale an image file to a compact JPEG data URL */
async function fileToDataUrl(file: File, max = 1000, quality = 0.8): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", quality);
}

export function ChatView() {
  const { me, refresh, go } = useAuth();
  const { toast } = useToast();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [people, setPeople] = useState<CommunityUser[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [partner, setPartner] = useState<Partner | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [typing, setTyping] = useState(false);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const socketRef = useRef<Socket | null>(null);
  const activeRef = useRef<string | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recSecRef = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const imgSubRef = useRef<((e: Event) => void) | null>(null);

  activeRef.current = activeId;

  /* ── data loaders ─────────────────────────────────────────── */
  const loadThreads = useCallback(async () => {
    if (!me) return;
    try {
      const data = await api<{ threads: Thread[] }>("/api/messages?threads=1");
      setThreads(data.threads);
    } catch {
      /* ignore transient */
    }
  }, [me]);

  const loadPeople = useCallback(async () => {
    if (!me) return;
    try {
      const data = await api<{ users: CommunityUser[] }>("/api/community");
      setPeople(data.users);
    } catch {
      /* ignore */
    }
  }, [me]);

  const loadThread = useCallback(
    async (userId: string, keepScroll?: boolean) => {
      if (!me) return;
      try {
        const data = await api<{ partner: Partner; messages: Msg[] }>(
          `/api/messages?with=${userId}`
        );
        setPartner(data.partner);
        setMessages(data.messages);
        setActiveId(userId);
        setTyping(false);
        void loadThreads();
        window.dispatchEvent(new CustomEvent("mm-refresh"));
        if (!keepScroll)
          setTimeout(
            () => endRef.current?.scrollIntoView({ behavior: "smooth" }),
            80
          );
      } catch (e) {
        toast({
          title: "Could not open the chat",
          description: e instanceof Error ? e.message : "Try again.",
        });
      }
    },
    [me, loadThreads, toast]
  );

  /* ── initial load + listen for cross-card chat requests ───── */
  useEffect(() => {
    if (!me) return;
    void loadThreads();
    void loadPeople();
    const h = async (e: Event) => {
      const d = (e as CustomEvent<{ userId: string; name?: string }>).detail;
      if (!d?.userId) return;
      if (d.userId.includes("@")) {
        // sample tile items identify owners by email — resolve to an id
        try {
          const data = await api<{ users: CommunityUser[] }>("/api/community");
          const user =
            data.users.find((u) => u.email === d.userId) ?? data.users[0];
          if (user) void loadThread(user.id);
        } catch {
          /* ignore */
        }
      } else {
        void loadThread(d.userId);
      }
    };
    imgSubRef.current = h;
    window.addEventListener("mm-chat", h);
    return () => {
      window.removeEventListener("mm-chat", h);
    };
  }, [me, loadThreads, loadPeople, loadThread]);

  /* ── real-time socket + gentle polling fallback ───────────── */
  useEffect(() => {
    if (!me) return;
    const socket = io("/?XTransformPort=3003", {
      transports: ["websocket", "polling"],
      reconnectionAttempts: 5,
      reconnectionDelay: 1500,
      timeout: 8000,
    });
    socketRef.current = socket;

    socket.on("connect", () => socket.emit("chat:join", { userId: me.user.id }));

    socket.on("chat:new", (msg: Msg) => {
      if (!msg?.id) return;
      if (
        activeRef.current &&
        (msg.fromId === activeRef.current || msg.toId === activeRef.current)
      ) {
        setMessages((prev) =>
          prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
        );
        void api(`/api/messages?with=${activeRef.current}`).catch(() => {});
      }
      void loadThreads();
      window.dispatchEvent(new CustomEvent("mm-refresh"));
      window.dispatchEvent(new CustomEvent("mm-chat-ping"));
    });

    socket.on("chat:typing", (d: { fromUserId: string; typing: boolean }) => {
      if (d.fromUserId === activeRef.current) setTyping(d.typing);
    });

    const poll = setInterval(() => {
      if (activeRef.current) void loadThread(activeRef.current, true);
      // always keep the thread list + unread badges fresh (socket may be away)
      void loadThreads();
    }, 5000);

    return () => {
      clearInterval(poll);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [me, loadThreads, loadThread]);

  /* ── autoscroll ───────────────────────────────────────────── */
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, typing]);

  /* ── sending ──────────────────────────────────────────────── */
  const send = async (payload: {
    kind: "text" | "voice" | "image";
    text?: string;
    media?: string;
    duration?: number;
  }) => {
    if (!activeId || !me) return;
    setSending(true);
    try {
      const res = await api<{ message: Msg }>("/api/messages", {
        method: "POST",
        body: { toUserId: activeId, ...payload },
      });
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
      socketRef.current?.emit("chat:send", {
        toUserId: activeId,
        message: res.message,
      });
      socketRef.current?.emit("chat:typing", { toUserId: activeId, typing: false });
      void loadThreads();
      // demo parents answer on their own — nudge the poll so it feels live
      if (partner?.isDemo) {
        setTimeout(() => {
          if (activeRef.current === activeId) void loadThread(activeId, true);
        }, 2600);
      }
    } catch (e) {
      toast({
        title: "Message not sent",
        description: e instanceof Error ? e.message : "Try again.",
      });
    } finally {
      setSending(false);
    }
  };

  const sendText = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    setInput("");
    await send({ kind: "text", text });
  };

  /* ── voice recording ──────────────────────────────────────── */
  const startRecording = async () => {
    if (recording) {
      recRef.current?.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      recSecRef.current = 0;
      setRecSeconds(0);

      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (recTimerRef.current) clearInterval(recTimerRef.current);
        setRecording(false);
        const secs = recSecRef.current;
        if (secs < 1) {
          toast({ title: "Hold it a bit longer — nothing was recorded." });
          return;
        }
        const blob = new Blob(chunksRef.current, {
          type: rec.mimeType || "audio/webm",
        });
        const reader = new FileReader();
        reader.onloadend = () => {
          void send({
            kind: "voice",
            media: String(reader.result),
            duration: secs,
          });
        };
        reader.readAsDataURL(blob);
      };

      rec.start();
      recRef.current = rec;
      setRecording(true);
      recTimerRef.current = setInterval(() => {
        recSecRef.current += 1;
        setRecSeconds(recSecRef.current);
        if (recSecRef.current >= 60) recRef.current?.stop(); // 60s cap
      }, 1000);
    } catch {
      toast({
        title: "Microphone unavailable",
        description:
          "Allow microphone access in your browser to send voice messages.",
      });
    }
  };

  /* ── image sending ────────────────────────────────────────── */
  const onPickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Please pick an image file." });
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      await send({ kind: "image", media: dataUrl });
    } catch {
      toast({ title: "Could not read that image — try another one." });
    }
  };

  const onType = (v: string) => {
    setInput(v);
    if (activeId)
      socketRef.current?.emit("chat:typing", { toUserId: activeId, typing: true });
  };

  /* ── guard ────────────────────────────────────────────────── */
  if (!me) {
    return (
      <div className="mt-10 rounded-[26px] bg-white p-10 text-center">
        <MessageCircle className="mx-auto h-12 w-12 text-mm-icon" />
        <p className="mt-4 text-xl font-bold text-mm-navy">
          Log in to chat with parents
        </p>
        <p className="mx-auto mt-2 max-w-sm text-sm font-semibold text-mm-navy2">
          Message parents about items, send photos and voice notes, and arrange
          your swaps in one place.
        </p>
        <button
          onClick={() => go("auth")}
          className="mt-6 rounded-xl bg-mm-btn px-8 py-3 text-sm font-bold text-white transition-colors hover:bg-mm-btnhover"
        >
          Create account or log in
        </button>
      </div>
    );
  }

  const filteredThreads = threads.filter((t) =>
    t.name.toLowerCase().includes(search.trim().toLowerCase())
  );
  const filteredPeople = people.filter((p) =>
    p.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
      className="mt-6 sm:mt-8"
    >
      <div className="overflow-hidden rounded-[26px] bg-white shadow-[0_4px_28px_rgba(34,63,123,0.07)] sm:rounded-[30px]">
        <div className="grid md:grid-cols-[320px_1fr]">
          {/* ══ Threads panel ══ */}
          <div
            className={`border-mm-pink/60 md:border-r ${
              activeId ? "hidden md:block" : "block"
            }`}
          >
            <div className="border-b border-mm-pink/60 px-4 py-4">
              <h1 className="flex items-center gap-2 text-xl font-bold text-mm-navy">
                <MessageCircle className="h-5 w-5 text-mm-icon" />
                Messages
              </h1>
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-mm-blue px-3 py-2.5">
                <Search className="h-4 w-4 text-mm-navy" aria-hidden="true" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search parents"
                  aria-label="Search parents"
                  className="w-full bg-transparent text-sm font-semibold text-mm-navy outline-none placeholder:text-mm-navy/60"
                />
              </div>
            </div>

            <div className="max-h-[300px] overflow-y-auto md:max-h-[440px]">
              {threads.length === 0 && (
                <p className="px-4 py-5 text-center text-[13px] font-semibold text-mm-navy2">
                  No chats yet — pick a parent below and say salam 👋
                </p>
              )}
              {filteredThreads.map((t) => (
                <button
                  key={t.userId}
                  onClick={() => void loadThread(t.userId)}
                  className={`flex w-full items-center gap-3 border-b border-mm-pink/30 px-4 py-3 text-left transition-colors hover:bg-mm-bg ${
                    activeId === t.userId ? "bg-mm-bg" : ""
                  }`}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mm-blue text-sm font-bold text-mm-navy">
                    {t.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-mm-navy">
                        {t.name}
                      </span>
                      <span className="shrink-0 text-[10px] font-semibold text-mm-navy2">
                        {timeAgo(t.lastAt)}
                      </span>
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-mm-navy2">
                        {t.lastFromMe ? "You: " : ""}
                        {t.lastText}
                      </span>
                      {t.unread > 0 && (
                        <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-mm-btn px-1.5 text-[10px] font-bold text-white">
                          {t.unread}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              ))}

              {/* community directory */}
              <div className="px-4 pb-4 pt-3">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-mm-navy2">
                  <Users className="h-3.5 w-3.5" /> Start a new chat
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {filteredPeople.slice(0, 8).map((p) => (
                    <button
                      key={p.id}
                      onClick={() => void loadThread(p.id)}
                      className="rounded-full bg-mm-pink px-3 py-1.5 text-xs font-bold text-mm-navy transition-colors hover:bg-[#F3C3CC]"
                    >
                      {p.name}
                    </button>
                  ))}
                  {filteredPeople.length === 0 && (
                    <p className="text-xs font-semibold text-mm-navy2">
                      No other parents found.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ══ Conversation panel ══ */}
          <div
            className={`flex min-h-[520px] flex-col md:min-h-[560px] ${
              activeId ? "flex" : "hidden md:flex"
            }`}
          >
            {!partner ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-mm-pink">
                  <MessageCircle className="h-8 w-8 text-mm-navy" />
                </span>
                <p className="text-lg font-bold text-mm-navy">
                  Pick a chat to start
                </p>
                <p className="max-w-xs text-sm font-semibold text-mm-navy2">
                  Talk about items, send photos of what you're swapping, or leave
                  a voice note — everything parents need to arrange a happy swap.
                </p>
              </div>
            ) : (
              <>
                {/* header */}
                <div className="flex items-center gap-3 border-b border-mm-pink/60 bg-white px-4 py-3">
                  <button
                    onClick={() => {
                      setActiveId(null);
                      setPartner(null);
                      setMessages([]);
                    }}
                    aria-label="Back to all chats"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-mm-bg text-mm-navy transition-colors hover:bg-mm-blue md:hidden"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mm-blue text-sm font-bold text-mm-navy">
                    {partner.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-mm-navy">
                      {partner.name}
                      {partner.isDemo && (
                        <span className="ml-2 rounded-full bg-mm-pink px-2 py-0.5 text-[10px] font-bold text-mm-navy">
                          demo parent
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] font-semibold text-mm-navy2">
                      {typing ? (
                        <span className="text-mm-icon">typing…</span>
                      ) : (
                        partner.city || "MiniMooch community"
                      )}
                    </p>
                  </div>
                  <MoochieCoin className="h-8 w-8 shrink-0" />
                </div>

                {/* messages */}
                <div className="flex-1 space-y-2.5 overflow-y-auto bg-[linear-gradient(180deg,#FDF3F6_0%,#F6EEFA_100%)] px-4 py-4">
                  {messages.length === 0 && (
                    <div className="mt-10 text-center">
                      <p className="text-sm font-bold text-mm-navy">
                        Say salam to {partner.name.split(" ")[0]} 👋
                      </p>
                      <p className="mx-auto mt-1 max-w-[240px] text-xs font-semibold text-mm-navy2">
                        Ask about the item, propose a meeting spot, or just send a
                        voice note.
                      </p>
                    </div>
                  )}
                  <AnimatePresence initial={false}>
                    {messages.map((m) => {
                      const mine = m.fromId === me.user.id;
                      return (
                        <motion.div
                          key={m.id}
                          initial={{ opacity: 0, y: 8, scale: 0.97 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={{ duration: 0.18 }}
                          className={`flex ${mine ? "justify-end" : "justify-start"}`}
                        >
                          <div
                            className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm shadow-sm sm:max-w-[70%] ${
                              mine
                                ? "rounded-br-md bg-mm-navy text-white"
                                : "rounded-bl-md bg-white text-mm-navy"
                            }`}
                          >
                            {m.kind === "text" && (
                              <p className="whitespace-pre-wrap font-semibold leading-relaxed">
                                {m.text}
                              </p>
                            )}
                            {m.kind === "voice" && m.media && (
                              <VoiceBubble media={m.media} duration={m.duration} mine={mine} />
                            )}
                            {m.kind === "image" && m.media && (
                              <button
                                onClick={() => setLightbox(m.media)}
                                aria-label="Open photo"
                                className="block"
                              >
                                { }
                                <img
                                  src={m.media}
                                  alt="Shared photo"
                                  className="max-h-56 w-56 rounded-xl object-cover sm:w-64"
                                />
                              </button>
                            )}
                            <p
                              className={`mt-1 text-right text-[10px] font-semibold ${
                                mine ? "text-white/60" : "text-mm-navy2/70"
                              }`}
                            >
                              {clock(m.createdAt)}
                            </p>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                  {typing && (
                    <div className="flex justify-start">
                      <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md bg-white px-4 py-3 shadow-sm">
                        {[0, 1, 2].map((i) => (
                          <span
                            key={i}
                            style={{ animationDelay: `${i * 160}ms` }}
                            className="h-2 w-2 animate-typing rounded-full bg-mm-icon/70"
                          />
                        ))}
                      </div>
                    </div>
                  )}
                  <div ref={endRef} />
                </div>

                {/* composer */}
                <form
                  onSubmit={sendText}
                  className="flex items-end gap-2 border-t border-mm-pink/60 bg-white px-3 py-3 sm:px-4"
                >
                  {recording ? (
                    <div className="flex flex-1 items-center gap-3 rounded-2xl bg-mm-pink px-4 py-3">
                      <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#D94F6B]" />
                      <span className="flex-1 text-sm font-bold text-mm-navy">
                        Recording… 0:{String(recSeconds).padStart(2, "0")} / 0:60
                      </span>
                      <button
                        type="button"
                        onClick={startRecording}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-mm-btn text-white transition-colors hover:bg-mm-btnhover"
                        aria-label="Stop recording and send"
                      >
                        <Send className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          recSecRef.current = 0;
                          setRecSeconds(0);
                          chunksRef.current = [];
                          recRef.current?.stream.getTracks().forEach((t) => t.stop());
                          recRef.current = null;
                          if (recTimerRef.current) clearInterval(recTimerRef.current);
                          setRecording(false);
                        }}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-mm-navy"
                        aria-label="Cancel recording"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => fileRef.current?.click()}
                          aria-label="Send a photo"
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-mm-blue text-mm-navy transition-colors hover:bg-mm-bluebtn"
                        >
                          <ImagePlus className="h-5 w-5" />
                        </button>
                        <button
                          type="button"
                          onClick={startRecording}
                          aria-label="Record a voice message"
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-mm-pink text-mm-navy transition-colors hover:bg-[#F3C3CC]"
                        >
                          <Mic className="h-5 w-5" />
                        </button>
                      </div>
                      <textarea
                        value={input}
                        onChange={(e) => onType(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            void sendText();
                          }
                        }}
                        rows={1}
                        placeholder={`Message ${partner.name.split(" ")[0]}…`}
                        aria-label="Write a message"
                        className="max-h-28 min-h-11 flex-1 resize-none rounded-2xl bg-mm-bg px-4 py-3 text-sm font-semibold text-mm-navy outline-none transition-colors placeholder:text-mm-navy2/70 focus:bg-mm-blue/30"
                      />
                      <button
                        type="submit"
                        disabled={sending || !input.trim()}
                        aria-label="Send message"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-mm-btn text-white transition-all hover:bg-mm-btnhover disabled:opacity-50"
                      >
                        <Send className="h-4.5 w-4.5" />
                      </button>
                    </>
                  )}
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={onPickImage}
                  />
                </form>
              </>
            )}
          </div>
        </div>
      </div>

      {/* image lightbox */}
      <Dialog open={lightbox !== null} onOpenChange={(v) => !v && setLightbox(null)}>
        <DialogContent className="max-w-lg rounded-[24px] bg-white p-3">
          {lightbox && (
             
            <img
              src={lightbox}
              alt="Shared photo enlarged"
              className="max-h-[70dvh] w-full rounded-2xl object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}

/** Small floating helper reused on cards: opens chat then navigates */
export function chatThenGo(go: (v: "messages") => void, userId: string, name: string) {
  openChatWith(userId, name);
  go("messages");
}

export { Plus as ChatPlusIcon };
