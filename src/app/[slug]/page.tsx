"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, ClientApiError } from "@/lib/api-client";
import { useAuth } from "@/components/AuthContext";
import { useToast } from "@/components/Toast";
import { SimulatedPlayer } from "@/components/SimulatedPlayer";
import { LiveChat } from "@/components/LiveChat";
import { ClipsAndVods, HypeMeter, PredictionPanel } from "@/components/WatchExtras";
import { Modal } from "@/components/Modal";
import { Avatar, Badge, Button, EmptyState, ErrorState, formatCount, Skeleton } from "@/components/ui/primitives";
import { CheckIcon, EyeIcon, HeartIcon, StarIcon } from "@/components/icons";
import type { Channel } from "@/components/types";

const TIERS = [
  { id: "tier1", name: "Tier 1", price: "$4.99/mo", perks: ["Subscriber badge in chat", "Subscriber-only chat access", "Custom emotes (text badges)"] },
  { id: "tier2", name: "Tier 2", price: "$9.99/mo", perks: ["Everything in Tier 1", "Priority chat highlight", "Loyalty badge upgrades"] },
  { id: "tier3", name: "Tier 3", price: "$24.99/mo", perks: ["Everything in Tier 2", "Founder badge (first 10 subs)", "Shout-outs from the streamer"] },
] as const;

export default function WatchPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const { user, openAuth } = useAuth();
  const toast = useToast();
  const [channel, setChannel] = useState<Channel | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [subOpen, setSubOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tickViewers, setTickViewers] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api.get<{ channel: Channel }>(`/api/channels/${slug}`);
      setChannel(data.channel);
      setTickViewers(data.channel.viewerCount);
    } catch (err) {
      if (err instanceof ClientApiError && err.status === 404) setNotFound(true);
      else setError("Could not load this channel.");
    }
  }, [slug]);

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(t);
  }, [load, user]);

  useEffect(() => {
    if (!channel?.isLive) return;
    const t = window.setInterval(() => {
      setTickViewers((v) => {
        if (v === null) return v;
        const drift = Math.floor(Math.random() * 21) - 8;
        return Math.max(0, v + drift);
      });
    }, 5000);
    return () => window.clearInterval(t);
  }, [channel?.isLive]);

  async function toggleFollow() {
    if (!user) {
      openAuth("login");
      return;
    }
    setBusy(true);
    try {
      if (channel?.isFollowing) {
        await api.delete(`/api/channels/${slug}/follow`);
        toast("Unfollowed.");
      } else {
        await api.post(`/api/channels/${slug}/follow`);
        toast("Following — you'll get a notification when they go live (simulated).");
      }
      await load();
    } catch (err) {
      toast(err instanceof ClientApiError ? err.message : "Could not update follow.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function subscribe(tier: string) {
    if (!user) {
      openAuth("login");
      return;
    }
    setBusy(true);
    try {
      const data = await api.post<{ subscription: { tier: string; founder: boolean } }>(`/api/channels/${slug}/subscribe`, { tier });
      toast(
        data.subscription.founder
          ? "Subscribed (simulated) — you earned a FOUNDER badge!"
          : "Subscribed (simulated). No real payment was taken.",
      );
      setSubOpen(false);
      await load();
    } catch (err) {
      toast(err instanceof ClientApiError ? err.message : "Could not subscribe.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function unsubscribe() {
    setBusy(true);
    try {
      await api.delete(`/api/channels/${slug}/subscribe`);
      toast("Subscription cancelled (simulated).");
      await load();
    } catch (err) {
      toast(err instanceof ClientApiError ? err.message : "Could not cancel subscription.", "error");
    } finally {
      setBusy(false);
    }
  }

  if (notFound) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <EmptyState
          title="Channel not found"
          description="This channel does not exist on Streamly."
          action={
            <Link href="/" className="text-sm font-medium text-accent hover:underline">
              Back to home
            </Link>
          }
        />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <ErrorState message={error} onRetry={() => void load()} />
      </div>
    );
  }

  if (!channel) {
    return (
      <div className="mx-auto w-full max-w-[1600px] px-4 py-5 sm:px-6" aria-hidden>
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div>
            <Skeleton className="aspect-video w-full" />
            <Skeleton className="mt-4 h-12 w-2/3" />
            <Skeleton className="mt-3 h-24 w-full" />
          </div>
          <Skeleton className="h-[480px] w-full" />
        </div>
      </div>
    );
  }

  const displayViewers = tickViewers ?? channel.viewerCount;
  const isOwner = Boolean(channel.isOwner);
  const isModerator = false; // server enforces; UI shows delete affordances for owner

  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-4 sm:px-6">
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <SimulatedPlayer gradient={channel.gradient} title={channel.title} isLive={channel.isLive} viewerCount={displayViewers} />

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Avatar name={channel.owner?.displayName ?? channel.slug} color={channel.owner?.avatarColor} size="xl" />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 text-base font-bold text-ink">
                {channel.owner?.displayName ?? channel.slug}
                {channel.subscription?.founder ? <Badge tone="founder">FOUNDER</Badge> : null}
                {channel.subscription ? <Badge tone="sub">SUB-{channel.subscription.tier.replace("tier", "")}</Badge> : null}
              </p>
              <p className="text-[13px] text-ink3">
                {formatCount(channel.followerCount)} followers · {formatCount(channel.subscriberCount)} subscribers
              </p>
            </div>
            {!isOwner ? (
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="md" loading={busy} onClick={() => void toggleFollow()} aria-pressed={Boolean(channel.isFollowing)}>
                  {channel.isFollowing ? (
                    <>
                      <CheckIcon size={16} /> Following
                    </>
                  ) : (
                    <>
                      <HeartIcon size={16} /> Follow
                    </>
                  )}
                </Button>
                {channel.subscription ? (
                  <Button variant="secondary" size="md" loading={busy} onClick={() => void unsubscribe()}>
                    <StarIcon size={16} /> {channel.subscription.tier.replace("tier", "Tier ")}
                  </Button>
                ) : (
                  <Button size="md" onClick={() => setSubOpen(true)}>
                    <StarIcon size={16} /> Subscribe
                  </Button>
                )}
              </div>
            ) : (
              <Link href="/dashboard" className="text-sm font-medium text-accent hover:underline">
                Manage in dashboard
              </Link>
            )}
          </div>

          <h1 className="mt-3 text-xl font-bold text-ink">{channel.title}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] text-ink3">
            {channel.categorySlug ? (
              <Link href={`/categories/${channel.categorySlug}`} className="rounded bg-act px-2 py-0.5 font-medium text-ink2 hover:text-ink">
                {channel.categorySlug}
              </Link>
            ) : null}
            {channel.isLive ? (
              <span className="inline-flex items-center gap-1.5">
                <EyeIcon size={14} /> {formatCount(displayViewers)} watching (simulated)
              </span>
            ) : (
              <span>Offline — last stream simulated</span>
            )}
            <span>·</span>
            <span>Streamly simulated broadcast</span>
          </div>

          <div className="mt-4 flex flex-col gap-3">
            <HypeMeter slug={slug} />
            <PredictionPanel slug={slug} isOwner={isOwner} />
          </div>

          <div className="mt-6">
            <h2 className="mb-3 text-base font-bold text-ink">About</h2>
            <p className="max-w-3xl whitespace-pre-wrap text-sm leading-relaxed text-ink2">
              {channel.description || "This streamer has not written a bio yet."}
            </p>
          </div>

          <div className="mt-7">
            <ClipsAndVods slug={slug} isLive={channel.isLive} />
          </div>
        </div>

        <div className="xl:sticky xl:top-[72px] xl:h-[calc(100dvh-88px)]">
          <LiveChat
            slug={slug}
            isLive={channel.isLive}
            channelMode={{ slowmodeSeconds: channel.slowmodeSeconds, subscriberOnlyChat: channel.subscriberOnlyChat }}
            isOwner={isOwner}
            isModerator={isModerator}
            subscriptionTier={channel.subscription?.tier ?? null}
          />
        </div>
      </div>

      <Modal open={subOpen} onClose={() => setSubOpen(false)} title={`Subscribe to ${channel.owner?.displayName ?? channel.slug}`} wide>
        <p className="mb-4 rounded-md border border-warn/40 bg-warn/10 px-3 py-2 text-[13px] text-warn">
          Simulated checkout — no real payment is taken. Prices are fictional.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          {TIERS.map((tier) => (
            <div key={tier.id} className="flex flex-col rounded-lg border border-line bg-raised p-4">
              <p className="text-sm font-bold text-ink">{tier.name}</p>
              <p className="mt-0.5 text-lg font-bold text-accent">{tier.price}</p>
              <ul className="mt-2.5 flex-1 space-y-1.5 text-[13px] text-ink2">
                {tier.perks.map((perk) => (
                  <li key={perk} className="flex gap-1.5">
                    <CheckIcon size={14} className="mt-0.5 shrink-0 text-accent" />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>
              <Button className="mt-4 w-full" loading={busy} onClick={() => void subscribe(tier.id)}>
                Subscribe (simulated)
              </Button>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
