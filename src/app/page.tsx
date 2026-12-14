"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api-client";
import { Avatar, Badge, EmptyState, ErrorState, formatCount, Skeleton } from "@/components/ui/primitives";
import { EyeIcon } from "@/components/icons";
import type { Category, Channel } from "@/components/types";

function ChannelCard({ channel }: { channel: Channel }) {
  return (
    <Link href={`/${channel.slug}`} className="group block min-w-0">
      <div className={`relative aspect-video overflow-hidden rounded-lg bg-gradient-to-br ${channel.gradient}`}>
        <div className="absolute inset-0 bg-black/10 transition-colors group-hover:bg-black/0" aria-hidden />
        <div className="absolute bottom-2 left-2 flex items-center gap-1.5">
          <Badge tone="live">LIVE</Badge>
          <span className="inline-flex items-center gap-1 rounded bg-black/70 px-1.5 py-0.5 text-[11px] font-medium text-white">
            <EyeIcon size={12} /> {formatCount(channel.viewerCount)}
          </span>
        </div>
        <span className="absolute right-2 top-2 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
          Simulated
        </span>
      </div>
      <div className="mt-2.5 flex items-start gap-2.5">
        <Avatar name={channel.owner?.displayName ?? channel.slug} color={channel.owner?.avatarColor} size="md" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink group-hover:text-accent">{channel.title}</p>
          <p className="truncate text-[13px] text-ink2">{channel.owner?.displayName ?? channel.slug}</p>
          {channel.categorySlug ? (
            <p className="truncate text-xs text-ink3">{channel.categorySlug}</p>
          ) : null}
        </div>
      </div>
    </Link>
  );
}

export default function HomePage() {
  const [channels, setChannels] = useState<Channel[] | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [ch, cat] = await Promise.all([
          api.get<{ channels: Channel[] }>("/api/channels?live=true&limit=24"),
          api.get<{ categories: Category[] }>("/api/categories"),
        ]);
        if (cancelled) return;
        setChannels(ch.channels);
        setCategories(cat.categories);
      } catch {
        if (!cancelled) setError("Could not load live channels. Is the server running?");
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6">
      <section aria-label="Categories">
        <div className="mb-3 flex items-end justify-between">
          <h1 className="text-xl font-bold text-ink">Categories</h1>
          <Link href="/categories" className="text-sm font-medium text-accent hover:underline">
            View all
          </Link>
        </div>
        {categories.length === 0 ? (
          <div className="flex gap-3 overflow-x-auto pb-2" aria-hidden>
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="aspect-video w-52 shrink-0" />
            ))}
          </div>
        ) : (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {categories.slice(0, 10).map((c) => (
              <Link key={c.id} href={`/categories/${c.slug}`} className="group w-52 shrink-0">
                <div className={`relative aspect-video overflow-hidden rounded-lg bg-gradient-to-br ${c.gradient}`}>
                  <span className="absolute bottom-2 left-2 rounded bg-black/70 px-1.5 py-0.5 text-[11px] font-medium text-white">
                    {formatCount(c.liveViewerCount ?? 0)} viewers
                  </span>
                </div>
                <p className="mt-1.5 truncate text-sm font-semibold text-ink group-hover:text-accent">{c.name}</p>
                <p className="text-xs text-ink3">{c.liveChannelCount ?? 0} live channels</p>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section aria-label="Live channels" className="mt-8">
        <h2 className="mb-4 text-xl font-bold text-ink">Live channels</h2>
        {error ? (
          <ErrorState message={error} onRetry={() => window.location.reload()} />
        ) : channels === null ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" aria-hidden>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i}>
                <Skeleton className="aspect-video w-full" />
                <Skeleton className="mt-2.5 h-4 w-3/4" />
                <Skeleton className="mt-1.5 h-3 w-1/2" />
              </div>
            ))}
          </div>
        ) : channels.length === 0 ? (
          <EmptyState
            title="No one is live right now"
            description="When streamers go live (simulated), their channels will appear here."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {channels.map((c) => (
              <ChannelCard key={c.id} channel={c} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
