"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/lib/api-client";
import { Avatar, Badge, Button, EmptyState, formatCount, Skeleton } from "@/components/ui/primitives";
import { EyeIcon } from "@/components/icons";
import type { Channel } from "@/components/types";

export default function UserChannelPage() {
  const params = useParams<{ username: string }>();
  const username = params.username;
  const [channel, setChannel] = useState<Channel | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .get<{ channels: Channel[] }>("/api/channels?limit=100")
      .then((d) => {
        if (cancelled) return;
        const found = d.channels.find((c) => c.owner?.username === username) ?? null;
        setChannel(found);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [username]);

  if (!loaded) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8" aria-hidden>
        <Skeleton className="h-24 w-full" />
        <Skeleton className="mt-4 h-40 w-full" />
      </div>
    );
  }

  if (!channel) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <EmptyState
          title="No channel for this user"
          description={`@${username} has not created a Streamly channel yet.`}
          action={
            <Link href="/" className="text-sm font-medium text-accent hover:underline">
              Browse live channels
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={channel.owner?.displayName ?? channel.slug} color={channel.owner?.avatarColor} size="xl" />
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold text-ink">{channel.owner?.displayName ?? channel.slug}</h1>
          <p className="text-sm text-ink3">
            @{channel.owner?.username} · {formatCount(channel.followerCount)} followers · {formatCount(channel.subscriberCount)} subscribers
          </p>
        </div>
        <Link href={`/${channel.slug}`}>
          <Button>{channel.isLive ? "Watch live (simulated)" : "View channel"}</Button>
        </Link>
      </div>
      <div className={`relative mt-6 aspect-video overflow-hidden rounded-xl bg-gradient-to-br ${channel.gradient}`}>
        <div className="absolute bottom-3 left-3 flex items-center gap-2">
          {channel.isLive ? <Badge tone="live">LIVE</Badge> : <Badge tone="neutral">OFFLINE</Badge>}
          <span className="inline-flex items-center gap-1 rounded bg-black/70 px-1.5 py-0.5 text-[11px] font-medium text-white">
            <EyeIcon size={12} /> {formatCount(channel.viewerCount)}
          </span>
        </div>
        <p className="absolute inset-x-0 top-1/2 -translate-y-1/2 px-6 text-center text-lg font-bold text-white drop-shadow">{channel.title}</p>
      </div>
      <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-ink2">
        {channel.description || "No bio yet."}
      </p>
    </div>
  );
}
