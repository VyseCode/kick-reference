"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api-client";
import { EmptyState, ErrorState, formatCount, Skeleton } from "@/components/ui/primitives";
import type { Category } from "@/components/types";

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .get<{ categories: Category[] }>("/api/categories")
      .then((d) => {
        if (!cancelled) setCategories(d.categories);
      })
      .catch(() => {
        if (!cancelled) setError("Could not load categories.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6">
      <h1 className="mb-5 text-2xl font-bold text-ink">All categories</h1>
      {error ? (
        <ErrorState message={error} onRetry={() => window.location.reload()} />
      ) : categories === null ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4" aria-hidden>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <Skeleton key={i} className="aspect-video w-full" />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <EmptyState title="No categories yet" description="Categories appear here once seeded." />
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {categories.map((c) => (
            <Link key={c.id} href={`/categories/${c.slug}`} className="group block">
              <div className={`relative aspect-video overflow-hidden rounded-lg bg-gradient-to-br ${c.gradient}`}>
                <span className="absolute bottom-2 left-2 rounded bg-black/70 px-1.5 py-0.5 text-[11px] font-medium text-white">
                  {formatCount(c.liveViewerCount ?? 0)} viewers
                </span>
              </div>
              <p className="mt-1.5 truncate text-sm font-semibold text-ink group-hover:text-accent">{c.name}</p>
              <p className="text-xs text-ink3">{c.liveChannelCount ?? 0} live channels</p>
              {c.description ? <p className="mt-0.5 line-clamp-2 text-xs text-ink3">{c.description}</p> : null}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
