"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { api, ClientApiError } from "@/lib/api-client";
import { useAuth } from "@/components/AuthContext";
import { useToast } from "@/components/Toast";
import {
  Badge, Button, formatCount, formatMoneyMinor, Input, Select, Skeleton, Switch, Textarea,
} from "@/components/ui/primitives";
import { ChartIcon, EyeIcon, HeartIcon, RocketIcon, ShieldIcon, StarIcon, TrophyIcon, WalletIcon } from "@/components/icons";
import type { Channel, DashboardData } from "@/components/types";

const GRADIENTS = [
  "from-emerald-500 to-teal-400",
  "from-violet-600 to-fuchsia-500",
  "from-sky-500 to-indigo-500",
  "from-amber-500 to-rose-500",
  "from-pink-500 to-purple-600",
  "from-cyan-500 to-blue-600",
];

function StatCard({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-line bg-panel px-4 py-3.5">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink3">
        {icon} {label}
      </p>
      <p className="mt-1 text-xl font-bold text-ink">{value}</p>
    </div>
  );
}

export default function DashboardPage() {
  const { user, loading, openAuth } = useAuth();
  const toast = useToast();
  const [data, setData] = useState<DashboardData | null>(null);
  const [categories, setCategories] = useState<{ slug: string; name: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // create channel form
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categorySlug, setCategorySlug] = useState("");
  const [gradient, setGradient] = useState(GRADIENTS[0]);

  // go live form
  const [liveTitle, setLiveTitle] = useState("");
  const [liveCategory, setLiveCategory] = useState("");

  // prediction form
  const [question, setQuestion] = useState("");
  const [optA, setOptA] = useState("");
  const [optB, setOptB] = useState("");

  // raid form
  const [raidTarget, setRaidTarget] = useState("");
  const [liveChannels, setLiveChannels] = useState<Channel[]>([]);

  // moderator form
  const [modUsername, setModUsername] = useState("");

  const load = useCallback(async () => {
    try {
      const [dash, cats, live] = await Promise.all([
        api.get<DashboardData>("/api/me/dashboard"),
        api.get<{ categories: { slug: string; name: string }[] }>("/api/categories"),
        api.get<{ channels: Channel[] }>("/api/channels?live=true&limit=24"),
      ]);
      setData(dash);
      setCategories(cats.categories);
      setLiveChannels(live.channels);
      if (dash.channel) {
        setLiveTitle(dash.channel.title);
      }
    } catch {
      setError("Could not load dashboard.");
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    const t = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(t);
  }, [user, load]);

  async function run(fn: () => Promise<void>, success: string) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      toast(success);
      await load();
    } catch (err) {
      const msg = err instanceof ClientApiError ? err.message : "Something went wrong.";
      setError(msg);
      toast(msg, "error");
    } finally {
      setBusy(false);
    }
  }

  async function createChannel(e: FormEvent) {
    e.preventDefault();
    await run(async () => {
      await api.post("/api/channels", { slug, title, description, categorySlug, gradient });
    }, "Channel created. You can go live below (simulated).");
  }

  async function goLive(e: FormEvent) {
    e.preventDefault();
    await run(async () => {
      await api.post("/api/channels/me/live", { title: liveTitle, categorySlug: liveCategory });
    }, "You are live (simulated)! Followers were notified.");
  }

  async function endStream() {
    await run(async () => {
      await api.delete("/api/channels/me/live");
    }, "Stream ended (simulated).");
  }

  async function saveChatMode(patch: { slowmodeSeconds?: number; subscriberOnlyChat?: boolean }) {
    await run(async () => {
      await api.patch("/api/channels/me/chat-mode", patch);
    }, "Chat settings saved.");
  }

  async function createPrediction(e: FormEvent) {
    e.preventDefault();
    if (!data?.channel) return;
    await run(async () => {
      await api.post(`/api/channels/${data.channel!.slug}/predictions`, { question, options: [optA, optB] });
    }, "Prediction created (simulated points).");
  }

  async function raid(e: FormEvent) {
    e.preventDefault();
    if (!data?.channel) return;
    await run(async () => {
      await api.post(`/api/channels/${data.channel!.slug}/raid`, { targetSlug: raidTarget });
    }, "Raid sent (simulated).");
  }

  async function addMod(e: FormEvent) {
    e.preventDefault();
    await run(async () => {
      await api.post("/api/channels/me/moderators", { username: modUsername });
    }, "Moderator added.");
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8" aria-hidden>
        <Skeleton className="h-8 w-64" />
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
        <Skeleton className="mt-6 h-64 w-full" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 text-center">
        <h1 className="text-xl font-bold text-ink">Creator dashboard</h1>
        <p className="mt-2 text-sm text-ink3">Log in with a streamer account to manage your channel.</p>
        <Button className="mt-4" onClick={() => openAuth("login")}>
          Log in
        </Button>
      </div>
    );
  }

  const channel = data?.channel ?? null;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
      <h1 className="flex items-center gap-2 text-2xl font-bold text-ink">
        <ChartIcon size={24} className="text-accent" /> Creator dashboard
      </h1>
      <p className="mt-1 text-sm text-ink3">
        Signed in as @{user.username} ({user.role}). Everything here is simulated — no real broadcast or payments.
      </p>
      {error ? (
        <p role="alert" className="mt-4 rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      ) : null}

      {!channel ? (
        <form onSubmit={createChannel} className="mt-6 flex flex-col gap-4 rounded-lg border border-line bg-panel p-5">
          <h2 className="text-base font-semibold text-ink">Create your channel</h2>
          {user.role !== "streamer" ? (
            <p className="rounded-md border border-warn/40 bg-warn/10 px-3 py-2 text-[13px] text-warn">
              Your account is a viewer account. Register a new account with the “Streamer” type to create a channel (demo streamer accounts are in the README).
            </p>
          ) : null}
          <Input label="Channel URL slug" name="slug" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} placeholder="e.g. nova-plays" required hint="Lowercase letters, numbers and hyphens. This is your /slug page." />
          <Input label="Channel title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nova Plays — variety streams" required maxLength={120} />
          <Textarea label="Description" name="description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={1000} />
          <Select label="Category" name="categorySlug" value={categorySlug} onChange={(e) => setCategorySlug(e.target.value)}>
            <option value="">No category</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </Select>
          <div>
            <p className="mb-1.5 text-[13px] font-medium text-ink2">Player gradient (simulated thumbnail)</p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Gradient">
              {GRADIENTS.map((g) => (
                <button
                  key={g}
                  type="button"
                  role="radio"
                  aria-checked={gradient === g}
                  aria-label={`Gradient ${g}`}
                  onClick={() => setGradient(g)}
                  className={`h-10 w-16 rounded-md bg-gradient-to-br ${g} ${gradient === g ? "ring-2 ring-white ring-offset-2 ring-offset-panel" : ""}`}
                />
              ))}
            </div>
          </div>
          <div>
            <Button type="submit" loading={busy} disabled={user.role !== "streamer"}>
              Create channel
            </Button>
          </div>
        </form>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Viewers now" value={formatCount(channel.viewerCount)} icon={<EyeIcon size={14} />} />
            <StatCard label="Followers" value={formatCount(channel.followerCount)} icon={<HeartIcon size={14} />} />
            <StatCard label="Subscribers" value={formatCount(channel.subscriberCount)} icon={<StarIcon size={14} />} />
            <StatCard label="Status" value={channel.isLive ? "LIVE" : "Offline"} icon={<RocketIcon size={14} />} />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-panel px-4 py-3">
            <p className="text-sm text-ink2">
              Your public page:{" "}
              <Link href={`/${channel.slug}`} className="font-medium text-accent hover:underline">
                /{channel.slug}
              </Link>
            </p>
            {channel.isLive ? <Badge tone="live">LIVE (simulated)</Badge> : <Badge tone="neutral">OFFLINE</Badge>}
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <section className="rounded-lg border border-line bg-panel p-5" aria-label="Go live">
              <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
                <RocketIcon size={18} className="text-accent" /> Go live (simulated)
              </h2>
              {channel.isLive ? (
                <div className="mt-3">
                  <p className="text-sm text-ink2">You are currently live (simulated). Viewers: {formatCount(channel.viewerCount)}.</p>
                  <Button variant="danger" className="mt-3" loading={busy} onClick={() => void endStream()}>
                    End stream
                  </Button>
                </div>
              ) : (
                <form onSubmit={goLive} className="mt-3 flex flex-col gap-3">
                  <Input label="Stream title" name="liveTitle" value={liveTitle} onChange={(e) => setLiveTitle(e.target.value)} required maxLength={120} />
                  <Select label="Category" name="liveCategory" value={liveCategory} onChange={(e) => setLiveCategory(e.target.value)}>
                    <option value="">No category</option>
                    {categories.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                  <div>
                    <Button type="submit" loading={busy}>
                      Go live (simulated)
                    </Button>
                  </div>
                </form>
              )}
            </section>

            <section className="rounded-lg border border-line bg-panel p-5" aria-label="Chat settings">
              <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
                <ShieldIcon size={18} className="text-accent" /> Chat settings
              </h2>
              <div className="mt-3 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3 rounded-md border border-line bg-raised px-3.5 py-3">
                  <div>
                    <p className="text-sm font-medium text-ink">Subscriber-only chat</p>
                    <p className="text-xs text-ink3">Only subscribers (and you/mods) can send messages.</p>
                  </div>
                  <Switch
                    checked={channel.subscriberOnlyChat}
                    label="Subscriber-only chat"
                    onChange={(v) => void saveChatMode({ subscriberOnlyChat: v })}
                  />
                </div>
                <div className="flex items-center justify-between gap-3 rounded-md border border-line bg-raised px-3.5 py-3">
                  <div>
                    <p className="text-sm font-medium text-ink">Slowmode: {channel.slowmodeSeconds}s</p>
                    <p className="text-xs text-ink3">Viewers must wait between messages. You and mods are exempt.</p>
                  </div>
                  <div className="flex gap-1.5">
                    {[0, 5, 15, 30].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => void saveChatMode({ slowmodeSeconds: s })}
                        aria-pressed={channel.slowmodeSeconds === s}
                        className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${channel.slowmodeSeconds === s ? "bg-accent text-accentink" : "bg-act text-ink2 hover:text-ink"}`}
                      >
                        {s}s
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-lg border border-line bg-panel p-5" aria-label="Payout estimator">
              <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
                <WalletIcon size={18} className="text-accent" /> Payout estimator
                <Badge tone="warn">Simulated</Badge>
              </h2>
              {data?.payout ? (
                <div className="mt-3">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs uppercase tracking-wide text-ink3">
                        <th className="pb-2 font-medium">Tier</th>
                        <th className="pb-2 font-medium">Subs</th>
                        <th className="pb-2 font-medium">Gross</th>
                        <th className="pb-2 text-right font-medium">You keep (95%)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.payout.lines.map((l) => (
                        <tr key={l.tier} className="border-t border-line text-ink2">
                          <td className="py-2">{l.tier.replace("tier", "Tier ")}</td>
                          <td className="py-2">{l.count}</td>
                          <td className="py-2">{formatMoneyMinor(l.grossMinor)}</td>
                          <td className="py-2 text-right text-ink">{formatMoneyMinor(l.netMinor)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-2 text-[13px] text-ink3">
                    Follower bonus (simulated): {formatMoneyMinor(data.payout.followerBonusMinor)}
                  </p>
                  <p className="mt-1 text-base font-bold text-ink">
                    Estimated monthly payout: {formatMoneyMinor(data.payout.totalMinor)}{" "}
                    <span className="text-xs font-normal text-ink3">(simulated, fictional money)</span>
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-sm text-ink3">No payout data yet.</p>
              )}
            </section>

            <section className="rounded-lg border border-line bg-panel p-5" aria-label="Prediction creator">
              <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
                <TrophyIcon size={18} className="text-accent" /> Points prediction
                <Badge tone="warn">Simulated</Badge>
              </h2>
              <form onSubmit={createPrediction} className="mt-3 flex flex-col gap-3">
                <Input label="Question" name="question" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Will we beat the boss first try?" required maxLength={160} />
                <div className="grid grid-cols-2 gap-2">
                  <Input label="Option A" name="optA" value={optA} onChange={(e) => setOptA(e.target.value)} placeholder="Yes" required maxLength={60} />
                  <Input label="Option B" name="optB" value={optB} onChange={(e) => setOptB(e.target.value)} placeholder="No" required maxLength={60} />
                </div>
                <p className="text-xs text-ink3">Viewers bet simulated channel points on your watch page. Lock and resolve from there.</p>
                <div>
                  <Button type="submit" loading={busy}>
                    Create prediction
                  </Button>
                </div>
              </form>
            </section>

            <section className="rounded-lg border border-line bg-panel p-5" aria-label="Raid launcher">
              <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
                <RocketIcon size={18} className="text-accent" /> Raid a channel
                <Badge tone="warn">Simulated</Badge>
              </h2>
              <form onSubmit={raid} className="mt-3 flex flex-col gap-3">
                <Select label="Live target" name="raidTarget" value={raidTarget} onChange={(e) => setRaidTarget(e.target.value)} required>
                  <option value="">Choose a live channel…</option>
                  {liveChannels
                    .filter((c) => c.slug !== channel.slug)
                    .map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.owner?.displayName ?? c.slug} — {formatCount(c.viewerCount)} viewers
                      </option>
                    ))}
                </Select>
                <p className="text-xs text-ink3">Sends a simulated raid: the target gains viewers and gets a notification.</p>
                <div>
                  <Button type="submit" loading={busy} disabled={!raidTarget}>
                    Raid (simulated)
                  </Button>
                </div>
              </form>
            </section>

            <section className="rounded-lg border border-line bg-panel p-5" aria-label="Moderators">
              <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
                <ShieldIcon size={18} className="text-accent" /> Moderators
              </h2>
              <p className="mt-1.5 text-[13px] text-ink3">
                {channel.moderatorIds.length === 0
                  ? "No moderators yet. Add one by username — they can delete chat messages."
                  : `${channel.moderatorIds.length} moderator(s) configured.`}
              </p>
              <form onSubmit={addMod} className="mt-3 flex items-end gap-2">
                <div className="flex-1">
                  <Input label="Username" name="modUsername" value={modUsername} onChange={(e) => setModUsername(e.target.value)} placeholder="e.g. pixelpete" required />
                </div>
                <Button type="submit" loading={busy}>
                  Add mod
                </Button>
              </form>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
