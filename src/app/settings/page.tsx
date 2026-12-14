"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { api, ClientApiError } from "@/lib/api-client";
import { useAuth } from "@/components/AuthContext";
import { useToast } from "@/components/Toast";
import { Avatar, Button, Input, Skeleton, Switch, Textarea } from "@/components/ui/primitives";
import { CoinsIcon } from "@/components/icons";

const COLORS = ["#e11d48", "#ea580c", "#d97706", "#65a30d", "#059669", "#0d9488", "#0891b2", "#2563eb", "#7c3aed", "#c026d3", "#db2777", "#64748b"];

export default function SettingsPage() {
  const { user, loading, openAuth, refresh } = useAuth();
  const toast = useToast();
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [avatarColor, setAvatarColor] = useState("#2563eb");
  const [notifyGoLive, setNotifyGoLive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [subs, setSubs] = useState<{ id: string; channelId: string; tier: string; founder: boolean }[]>([]);

  useEffect(() => {
    if (!user) return;
    const t0 = window.setTimeout(() => {
      setDisplayName(user.displayName);
      setBio(user.bio);
      setAvatarColor(user.avatarColor);
    }, 0);
    let cancelled = false;
    api
      .get<{ subscriptions: typeof subs }>("/api/me/subscriptions")
      .then((d) => {
        if (!cancelled) setSubs(d.subscriptions);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      window.clearTimeout(t0);
    };
  }, [user]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.patch("/api/users/me", { displayName, bio, avatarColor, notifyGoLive });
      await refresh();
      toast("Profile saved.");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not save profile.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8" aria-hidden>
        <Skeleton className="h-8 w-48" />
        <Skeleton className="mt-6 h-64 w-full" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 text-center">
        <h1 className="text-xl font-bold text-ink">Settings</h1>
        <p className="mt-2 text-sm text-ink3">Log in to manage your profile.</p>
        <Button className="mt-4" onClick={() => openAuth("login")}>
          Log in
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6">
      <h1 className="text-2xl font-bold text-ink">Settings</h1>
      <p className="mt-1 text-sm text-ink3">
        @{user.username} · {user.role} account ·{" "}
        <span className="inline-flex items-center gap-1">
          <CoinsIcon size={14} className="text-warn" /> {user.points.toLocaleString()} simulated points
        </span>
      </p>

      <form onSubmit={save} className="mt-6 flex flex-col gap-4 rounded-lg border border-line bg-panel p-5">
        <div className="flex items-center gap-4">
          <Avatar name={displayName || user.displayName} color={avatarColor} size="xl" />
          <div>
            <p className="text-sm font-semibold text-ink">Avatar color</p>
            <p className="text-xs text-ink3">Pick a color for your initials avatar.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Avatar color">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={avatarColor === c}
              aria-label={`Avatar color ${c}`}
              onClick={() => setAvatarColor(c)}
              className={`h-8 w-8 rounded-full transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${avatarColor === c ? "ring-2 ring-white ring-offset-2 ring-offset-panel" : ""}`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
        <Input label="Display name" name="displayName" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={40} required />
        <Textarea label="Bio" name="bio" value={bio} onChange={(e) => setBio(e.target.value)} rows={3} maxLength={300} hint="Shown on your channel page (max 300 characters)." />
        <div className="flex items-center justify-between gap-3 rounded-md border border-line bg-raised px-3.5 py-3">
          <div>
            <p className="text-sm font-medium text-ink">Notify me when followed channels go live</p>
            <p className="text-xs text-ink3">Simulated notifications in the header bell.</p>
          </div>
          <Switch checked={notifyGoLive} onChange={setNotifyGoLive} label="Notify when followed channels go live" />
        </div>
        {error ? (
          <p role="alert" className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        ) : null}
        <div>
          <Button type="submit" loading={busy}>
            Save changes
          </Button>
        </div>
      </form>

      <section className="mt-6 rounded-lg border border-line bg-panel p-5" aria-label="My subscriptions">
        <h2 className="text-base font-semibold text-ink">My subscriptions (simulated)</h2>
        {subs.length === 0 ? (
          <p className="mt-2 text-sm text-ink3">
            You have no subscriptions yet.{" "}
            <Link href="/" className="text-accent hover:underline">
              Browse live channels
            </Link>{" "}
            to subscribe.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {subs.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-2.5 text-sm">
                <span className="text-ink2">
                  {s.tier.replace("tier", "Tier ")}
                  {s.founder ? <span className="ml-2 rounded bg-badge-founder px-1.5 py-0.5 text-[10px] font-bold text-white">FOUNDER</span> : null}
                </span>
                <span className="text-xs text-ink3">Channel {s.channelId.slice(0, 8)}…</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
