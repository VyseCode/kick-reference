"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, ClientApiError } from "@/lib/api-client";
import { Avatar, Badge, EmptyState, ErrorState, formatCount, Skeleton } from "@/components/ui/primitives";
import { EyeIcon } from "@/components/icons";
import type { Category, Channel } from "@/components/types";

export default function CategoryPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const [category, setCategory] = useState<Category | null>(null);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .get<{ category: Category; channels: Channel[] }>(`/api/categories/${slug}`)
      .then((d) => {
        if (cancelled) return;
        setCategory(d.category);
        setChannels(d.channels);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ClientApiError && err.status === 404) setNotFound(true);
        else setError("Could not load this category.");
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (notFound) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <EmptyState title="Category not found" description="This category does not exist on Streamly." action={<Link href="/categories" className="text-sm font-medium text-accent hover:underline">Browse categories</Link>} />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6">
      {error ? (
        <ErrorState message={error} onRetry={() => window.location.reload()} />
      ) : !category ? (
        <div aria-hidden>
          <Skeleton className="h-8 w-64" />
          <Skeleton className="mt-4 aspect-[6/1] w-full" />
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="aspect-video w-full" />
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className={`relative overflow-hidden rounded-xl bg-gradient-to-br ${category.gradient} px-5 py-6`}>
            <h1 className="text-2xl font-bold text-white drop-shadow">{category.name}</h1>
            {category.description ? <p className="mt-1 max-w-xl text-sm text-white/85">{category.description}</p> : null}
            <p className="mt-2 text-xs font-medium text-white/80">
              {channels.length} live channels · {formatCount(channels.reduce((s, c) => s + c.viewerCount, 0))} viewers (simulated)
            </p>
          </div>
          <h2 className="mb-4 mt-7 text-lg font-bold text-ink">Live now</h2>
          {channels.length === 0 ? (
            <EmptyState title="No live channels in this category" description="Check back soon — streamers go live throughout the day (simulated)." />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {channels.map((c) => (
                <Link key={c.id} href={`/${c.slug}`} className="group block min-w-0">
                  <div className={`relative aspect-video overflow-hidden rounded-lg bg-gradient-to-br ${c.gradient}`}>
                    <div className="absolute bottom-2 left-2 flex items-center gap-1.5">
                      <Badge tone="live">LIVE</Badge>
                      <span className="inline-flex items-center gap-1 rounded bg-black/70 px-1.5 py-0.5 text-[11px] font-medium text-white">
                        <EyeIcon size={12} /> {formatCount(c.viewerCount)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-start gap-2.5">
                    <Avatar name={c.owner?.displayName ?? c.slug} color={c.owner?.avatarColor} size="md" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink group-hover:text-accent">{c.title}</p>
                      <p className="truncate text-[13px] text-ink2">{c.owner?.displayName ?? c.slug}</p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
