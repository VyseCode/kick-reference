"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, ClientApiError } from "@/lib/api-client";
import { useAuth } from "@/components/AuthContext";
import { useToast } from "@/components/Toast";
import { Badge, Button, formatCount, formatDuration, Input, Skeleton } from "@/components/ui/primitives";
import { CoinsIcon, FlameIcon, ScissorsIcon, TrophyIcon } from "@/components/icons";
import type { ClipItem, Hype, Prediction, VodItem } from "@/components/types";

export function HypeMeter({ slug }: { slug: string }) {
  const [hype, setHype] = useState<Hype | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const data = await api.get<{ hype: Hype }>(`/api/channels/${slug}/hype`);
        if (!cancelled) setHype(data.hype);
      } catch {
        /* meter hidden on failure */
      }
    };
    void load();
    const t = window.setInterval(() => void load(), 8000);
    return () => {
      cancelled = true;
      window.clearInterval(t);
    };
  }, [slug]);

  if (!hype) return null;
  return (
    <section className="rounded-lg border border-line bg-panel px-4 py-3" aria-label="Hype train">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
          <FlameIcon size={17} className="text-warn" />
          Hype Train
          <Badge tone="warn">Simulated</Badge>
        </p>
        <p className="text-xs text-ink3">
          Level {hype.level}/5 · {hype.messagesLast2Min} msgs/2min · {hype.subsLastHour} subs/hr
        </p>
      </div>
      <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-act" role="progressbar" aria-valuenow={Math.round(hype.progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Hype progress">
        <div
          className="h-full rounded-full bg-gradient-to-r from-warn to-danger transition-all duration-500"
          style={{ width: `${Math.max(2, hype.progress * 100)}%` }}
        />
      </div>
      <p className="mt-1.5 text-xs text-ink3">
        {hype.level >= 5 ? "Max hype! The train is fully charged (simulated)." : "Chat activity and new subs charge the train (simulated)."}
      </p>
    </section>
  );
}

export function PredictionPanel({ slug, isOwner }: { slug: string; isOwner: boolean }) {
  const { user, openAuth, refresh } = useAuth();
  const toast = useToast();
  const [active, setActive] = useState<Prediction | null>(null);
  const [history, setHistory] = useState<Prediction[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [points, setPoints] = useState(100);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api.get<{ active: Prediction | null; predictions: Prediction[] }>(`/api/channels/${slug}/predictions`);
      setActive(data.active);
      setHistory(data.predictions);
    } catch {
      /* panel hidden on failure */
    } finally {
      setLoaded(true);
    }
  }, [slug]);

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 0);
    const iv = window.setInterval(() => void load(), 10000);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(iv);
    };
  }, [load]);

  async function bet(optionIndex: number) {
    if (!user) {
      openAuth("login");
      return;
    }
    setBusy(true);
    try {
      await api.post(`/api/channels/${slug}/predictions/bet`, { optionIndex, points });
      toast(`Bet ${points} points placed (simulated).`);
      await refresh();
      await load();
    } catch (err) {
      toast(err instanceof ClientApiError ? err.message : "Could not place bet.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function lock() {
    setBusy(true);
    try {
      await api.post(`/api/channels/${slug}/predictions/lock`);
      toast("Prediction locked.");
      await load();
    } catch (err) {
      toast(err instanceof ClientApiError ? err.message : "Could not lock prediction.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function resolve(winningOptionIndex: number) {
    setBusy(true);
    try {
      const data = await api.post<{ winnersPaid: number; totalPool: number }>(`/api/channels/${slug}/predictions/resolve`, {
        winningOptionIndex,
      });
      toast(`Resolved (simulated): ${data.winnersPaid} winners paid from a ${data.totalPool}-point pool.`);
      await load();
    } catch (err) {
      toast(err instanceof ClientApiError ? err.message : "Could not resolve prediction.", "error");
    } finally {
      setBusy(false);
    }
  }

  if (!loaded) return <Skeleton className="h-36 w-full" />;
  if (!active && history.length === 0) return null;

  const total = active ? active.options.reduce((s, o) => s + o.totalPoints, 0) : 0;

  return (
    <section className="rounded-lg border border-line bg-panel px-4 py-3.5" aria-label="Channel points prediction">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
          <TrophyIcon size={17} className="text-warn" /> Prediction
          <Badge tone="warn">Simulated points</Badge>
        </p>
        {active ? <Badge tone={active.status === "open" ? "accent" : "neutral"}>{active.status.toUpperCase()}</Badge> : null}
      </div>
      {active ? (
        <>
          <p className="mt-2 text-[15px] font-medium text-ink">{active.question}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {active.options.map((opt, i) => {
              const pct = total > 0 ? Math.round((opt.totalPoints / total) * 100) : 50;
              return (
                <div key={i} className="rounded-md border border-line bg-raised px-3 py-2.5">
                  <p className="truncate text-sm font-medium text-ink">{opt.label}</p>
                  <p className="text-xs text-ink3">
                    {formatCount(opt.totalPoints)} pts · {pct}%
                  </p>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-act">
                    <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
                  </div>
                  {active.status === "open" ? (
                    <Button size="sm" variant="secondary" className="mt-2 w-full" loading={busy} onClick={() => void bet(i)}>
                      Bet here
                    </Button>
                  ) : null}
                  {isOwner && active.status !== "open" ? (
                    <Button size="sm" className="mt-2 w-full" loading={busy} onClick={() => void resolve(i)}>
                      Resolve: {opt.label}
                    </Button>
                  ) : null}
                </div>
              );
            })}
          </div>
          {active.status === "open" ? (
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <div className="w-36">
                <Input
                  label="Points to bet"
                  name="bet-points"
                  type="number"
                  min={1}
                  max={100000}
                  value={points}
                  onChange={(e) => setPoints(Math.max(1, Number(e.target.value) || 1))}
                />
              </div>
              <p className="flex items-center gap-1 pb-2 text-xs text-ink3">
                <CoinsIcon size={14} className="text-warn" /> Balance: {user ? formatCount(user.points) : "—"} (simulated)
              </p>
              {isOwner ? (
                <Button variant="secondary" size="sm" className="mb-1 ml-auto" loading={busy} onClick={() => void lock()}>
                  Lock betting
                </Button>
              ) : null}
            </div>
          ) : null}
        </>
      ) : (
        <p className="mt-2 text-sm text-ink3">No active prediction right now.</p>
      )}
      {history.filter((p) => p.status === "resolved").length > 0 ? (
        <div className="mt-3 border-t border-line pt-2.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink3">Recent results</p>
          {history
            .filter((p) => p.status === "resolved")
            .slice(0, 3)
            .map((p) => (
              <p key={p.id} className="mt-1 truncate text-[13px] text-ink2">
                {p.question} — winner: <span className="font-medium text-ink">{p.options[p.winningOptionIndex ?? 0]?.label}</span>
              </p>
            ))}
        </div>
      ) : null}
    </section>
  );
}

export function ClipsAndVods({ slug, isLive }: { slug: string; isLive: boolean }) {
  const { user, openAuth } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState<"clips" | "vods">("clips");
  const [clips, setClips] = useState<ClipItem[] | null>(null);
  const [vods, setVods] = useState<VodItem[] | null>(null);
  const [clipTitle, setClipTitle] = useState("");
  const [busy, setBusy] = useState(false);

  const loadClips = useCallback(async () => {
    try {
      const data = await api.get<{ clips: ClipItem[] }>(`/api/channels/${slug}/clips?limit=24`);
      setClips(data.clips);
    } catch {
      setClips([]);
    }
  }, [slug]);

  const loadVods = useCallback(async () => {
    try {
      const data = await api.get<{ vods: VodItem[] }>(`/api/channels/${slug}/vods?limit=24`);
      setVods(data.vods);
    } catch {
      setVods([]);
    }
  }, [slug]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadClips();
      void loadVods();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadClips, loadVods]);

  async function createClip(e: FormEvent) {
    e.preventDefault();
    if (!user) {
      openAuth("login");
      return;
    }
    setBusy(true);
    try {
      await api.post(`/api/channels/${slug}/clips`, { title: clipTitle.trim() || "Live moment", durationSeconds: 30 });
      toast("Clip created (simulated).");
      setClipTitle("");
      await loadClips();
    } catch (err) {
      toast(err instanceof ClientApiError ? err.message : "Could not create clip.", "error");
    } finally {
      setBusy(false);
    }
  }

  const items = tab === "clips" ? clips : vods;

  return (
    <section aria-label="Clips and VODs">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-md border border-line bg-panel p-0.5" role="tablist" aria-label="Media type">
          {(["clips", "vods"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`rounded px-3.5 py-1.5 text-sm font-medium capitalize transition-colors ${tab === t ? "bg-act text-ink" : "text-ink3 hover:text-ink"}`}
            >
              {t === "vods" ? "VODs" : "Clips"}
            </button>
          ))}
        </div>
        {isLive ? (
          <form onSubmit={createClip} className="ml-auto flex items-center gap-2">
            <label htmlFor="clip-title" className="sr-only">
              Clip title
            </label>
            <input
              id="clip-title"
              value={clipTitle}
              onChange={(e) => setClipTitle(e.target.value)}
              placeholder="Clip title (optional)"
              maxLength={120}
              className="h-9 w-44 rounded-md border border-line bg-panel px-3 text-sm text-ink placeholder:text-ink3 focus:outline-none focus:ring-2 focus:ring-accent/70"
            />
            <Button type="submit" size="sm" loading={busy}>
              <ScissorsIcon size={15} /> Clip it
            </Button>
          </form>
        ) : (
          <span className="ml-auto text-xs text-ink3">Clips can be created while live (simulated).</span>
        )}
      </div>

      {items === null ? (
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4" aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="aspect-video w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-line bg-panel px-4 py-8 text-center text-sm text-ink3">
          {tab === "clips" ? "No clips yet. Clip a live moment above." : "No VODs yet for this channel."}
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <div key={item.id} className="group min-w-0">
              <div className={`relative aspect-video overflow-hidden rounded-lg bg-gradient-to-br ${item.gradient}`}>
                <span className="absolute bottom-1.5 right-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-white">
                  {formatDuration(item.durationSeconds)}
                </span>
                <span className="absolute left-1.5 top-1.5 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-white">
                  Simulated
                </span>
              </div>
              <p className="mt-1.5 truncate text-sm font-medium text-ink group-hover:text-accent">{item.title}</p>
              <p className="text-xs text-ink3">{formatCount(item.viewCount)} views</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
