"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { api, ClientApiError } from "@/lib/api-client";
import { useAuth } from "@/components/AuthContext";
import { useToast } from "@/components/Toast";
import { Badge, Button, IconButton } from "@/components/ui/primitives";
import { LockIcon, SendIcon, TrashIcon } from "@/components/icons";
import type { ChatMessageItem } from "@/components/types";

type ChatMode = { slowmodeSeconds: number; subscriberOnlyChat: boolean };

function badgeTone(badge: string): "owner" | "mod" | "sub" | "founder" | "neutral" {
  if (badge === "OWNER") return "owner";
  if (badge === "MOD") return "mod";
  if (badge === "FOUNDER") return "founder";
  if (badge.startsWith("SUB")) return "sub";
  return "neutral";
}

function renderBody(body: string) {
  return body.split(/(:[a-z]+:)/g).map((part, i) => {
    const m = /^:([a-z]+):$/.exec(part);
    if (m) {
      return (
        <span key={i} className="mx-0.5 inline-flex rounded bg-act px-1 py-px align-baseline text-[11px] font-bold uppercase text-accent">
          {m[1]}
        </span>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

export function LiveChat({
  slug,
  isLive,
  channelMode,
  isOwner,
  isModerator,
  subscriptionTier,
}: {
  slug: string;
  isLive: boolean;
  channelMode: ChatMode;
  isOwner: boolean;
  isModerator: boolean;
  subscriptionTier: string | null;
}) {
  const { user, openAuth } = useAuth();
  const toast = useToast();
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [slowmodeLeft, setSlowmodeLeft] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);
  const lastSentRef = useRef(0);

  const load = useCallback(async () => {
    try {
      const data = await api.get<{ messages: ChatMessageItem[]; ambient: ChatMessageItem[]; channel: ChatMode }>(
        `/api/channels/${slug}/chat?limit=50&ambient=1`,
      );
      const merged = [...data.ambient, ...data.messages].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      );
      setMessages(merged);
    } catch {
      /* keep last messages on transient failure */
    }
  }, [slug]);

  useEffect(() => {
    const t0 = window.setTimeout(() => void load(), 0);
    const t = window.setInterval(() => void load(), 4000);
    return () => {
      window.clearTimeout(t0);
      window.clearInterval(t);
    };
  }, [load]);

  useEffect(() => {
    const el = listRef.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  useEffect(() => {
    if (slowmodeLeft <= 0) return;
    const t = window.setInterval(() => setSlowmodeLeft((v) => Math.max(0, v - 1)), 1000);
    return () => window.clearInterval(t);
  }, [slowmodeLeft]);

  const subOnlyBlocked = channelMode.subscriberOnlyChat && !isOwner && !isModerator && !subscriptionTier;

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    if (!user) {
      openAuth("login");
      return;
    }
    setBusy(true);
    try {
      const data = await api.post<{ message: ChatMessageItem }>(`/api/channels/${slug}/chat`, { body });
      setMessages((prev) => [...prev, data.message]);
      setDraft("");
      lastSentRef.current = Date.now();
      if (channelMode.slowmodeSeconds > 0 && !isOwner && !isModerator) {
        setSlowmodeLeft(channelMode.slowmodeSeconds);
      }
      stickRef.current = true;
    } catch (err) {
      toast(err instanceof ClientApiError ? err.message : "Could not send message.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function removeMessage(id: string) {
    try {
      await api.delete(`/api/chat/${id}`);
      setMessages((prev) => prev.filter((m) => m.id !== id));
      toast("Message deleted.");
    } catch (err) {
      toast(err instanceof ClientApiError ? err.message : "Could not delete message.", "error");
    }
  }

  const canModerate = isOwner || isModerator;

  return (
    <section className="flex min-h-[420px] flex-col overflow-hidden rounded-lg border border-line bg-panel lg:min-h-0 lg:h-full" aria-label="Live chat">
      <header className="flex h-12 items-center justify-between border-b border-line px-3.5">
        <h2 className="text-sm font-semibold text-ink">Stream Chat</h2>
        <span className="text-[11px] font-medium uppercase tracking-wide text-ink3">Simulated</span>
      </header>
      {channelMode.subscriberOnlyChat ? (
        <p className="flex items-center gap-1.5 border-b border-line bg-badge-sub/10 px-3.5 py-2 text-xs text-ink2">
          <LockIcon size={13} className="text-badge-sub" />
          Subscriber-only mode is on.
        </p>
      ) : null}
      <div
        ref={listRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3.5 py-3"
        aria-live="polite"
      >
        {messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink3">Chat is quiet… be the first to say hello.</p>
        ) : (
          messages.map((m) => {
            const name = m.author?.displayName ?? m.authorName ?? "unknown";
            const mine = user ? m.author?.id === user.id : false;
            return (
              <div key={m.id} className="group flex items-start gap-1.5 text-[13px] leading-snug">
                <div className="min-w-0 flex-1">
                  {m.badges.map((b) => (
                    <Badge key={b} tone={badgeTone(b)} className="mr-1 align-middle">
                      {b}
                    </Badge>
                  ))}
                  <span className="font-semibold text-ink2">{name}</span>
                  <span className="text-ink3">: </span>
                  <span className="break-words text-ink">{renderBody(m.body)}</span>
                  {m.simulated ? <span className="ml-1 text-[10px] text-ink3">(sim)</span> : null}
                </div>
                {(canModerate || mine) && !m.simulated ? (
                  <IconButton
                    label="Delete message"
                    className="h-6 w-6 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
                    onClick={() => void removeMessage(m.id)}
                  >
                    <TrashIcon size={13} />
                  </IconButton>
                ) : null}
              </div>
            );
          })
        )}
      </div>
      <form onSubmit={send} className="border-t border-line p-3">
        {subOnlyBlocked ? (
          <p className="mb-2 text-xs text-warn">Subscribe to this channel to chat (subscriber-only mode).</p>
        ) : null}
        {slowmodeLeft > 0 ? (
          <p className="mb-2 text-xs text-ink3">Slowmode: you can chat again in {slowmodeLeft}s.</p>
        ) : null}
        <div className="flex items-center gap-2">
          <label htmlFor="chat-input" className="sr-only">
            Send a chat message
          </label>
          <input
            id="chat-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={user ? (isLive ? "Send a message" : "Chat (channel offline)") : "Log in to chat"}
            maxLength={500}
            disabled={busy || slowmodeLeft > 0}
            className="h-10 min-w-0 flex-1 rounded-md border border-line bg-raised px-3 text-sm text-ink placeholder:text-ink3 focus:outline-none focus:ring-2 focus:ring-accent/70 disabled:opacity-60"
          />
          <Button type="submit" size="md" loading={busy} disabled={!draft.trim() || slowmodeLeft > 0} aria-label="Send chat message">
            <SendIcon size={16} />
            <span className="hidden sm:inline">Chat</span>
          </Button>
        </div>
        <p className="mt-1.5 text-[11px] text-ink3">Try an emote like :hype: — simulated chat, be kind.</p>
      </form>
    </section>
  );
}
