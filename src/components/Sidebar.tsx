"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { api } from "@/lib/api-client";
import { useAuth } from "@/components/AuthContext";
import { Avatar, formatCount, Skeleton } from "@/components/ui/primitives";
import { ChevronLeftIcon } from "@/components/icons";
import type { Channel } from "@/components/types";

function ChannelRow({ channel, active }: { channel: Channel; active: boolean }) {
  return (
    <Link
      href={`/${channel.slug}`}
      aria-current={active ? "page" : undefined}
      className={`group flex h-10 items-center gap-2.5 rounded-md px-2 transition-colors hover:bg-hov ${active ? "bg-hov" : ""}`}
    >
      <Avatar name={channel.owner?.displayName ?? channel.slug} color={channel.owner?.avatarColor} size="md" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-ink">{channel.owner?.displayName ?? channel.slug}</span>
        <span className="block truncate text-xs text-ink3">{channel.categorySlug || "Live"}</span>
      </span>
      {channel.isLive ? (
        <span className="flex items-center gap-1.5 text-xs font-medium text-ink2">
          <span className="live-dot h-2 w-2 rounded-full bg-live" aria-hidden />
          {formatCount(channel.viewerCount)}
        </span>
      ) : (
        <span className="text-xs text-ink3">Offline</span>
      )}
    </Link>
  );
}

export function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const [followed, setFollowed] = useState<Channel[]>([]);
  const [recommended, setRecommended] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [liveData, followingData] = await Promise.all([
          api.get<{ channels: Channel[] }>("/api/channels?live=true&limit=8"),
          user ? api.get<{ channels: Channel[] }>("/api/me/following").catch(() => ({ channels: [] })) : Promise.resolve({ channels: [] as Channel[] }),
        ]);
        if (cancelled) return;
        setRecommended(liveData.channels);
        setFollowed(followingData.channels);
      } catch {
        /* sidebar stays empty on failure */
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    const t = window.setInterval(load, 30000);
    return () => {
      cancelled = true;
      window.clearInterval(t);
    };
  }, [user]);

  const activeSlug = pathname?.split("/")[1] ?? "";

  if (collapsed) {
    return (
      <aside className="hidden w-[72px] shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-line bg-rail px-2 py-3 lg:flex" aria-label="Channels">
        <button
          type="button"
          aria-label="Expand sidebar"
          onClick={onToggle}
          className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-md text-ink2 hover:bg-hov hover:text-ink"
        >
          <ChevronLeftIcon size={18} className="rotate-180" />
        </button>
        {(followed.length > 0 ? followed : recommended).slice(0, 10).map((c) => (
          <Link key={c.id} href={`/${c.slug}`} title={c.owner?.displayName ?? c.slug} className="relative rounded-full hover:ring-2 hover:ring-accent">
            <Avatar name={c.owner?.displayName ?? c.slug} color={c.owner?.avatarColor} size="lg" />
            {c.isLive ? <span className="live-dot absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-rail bg-live" aria-hidden /> : null}
          </Link>
        ))}
      </aside>
    );
  }

  return (
    <aside className="hidden w-60 shrink-0 flex-col overflow-y-auto border-r border-line bg-rail px-2 py-3 lg:flex" aria-label="Channels">
      <div className="mb-1 flex items-center justify-between px-2">
        <h2 className="text-[11px] font-bold uppercase tracking-wider text-ink3">
          {user ? "Followed Channels" : "Live Channels"}
        </h2>
        <button
          type="button"
          aria-label="Collapse sidebar"
          onClick={onToggle}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink3 hover:bg-hov hover:text-ink"
        >
          <ChevronLeftIcon size={16} />
        </button>
      </div>
      {loading ? (
        <div className="flex flex-col gap-2 px-2 py-2" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : followed.length > 0 ? (
        <nav className="flex flex-col gap-0.5" aria-label="Followed channels">
          {followed.map((c) => (
            <ChannelRow key={c.id} channel={c} active={c.slug === activeSlug} />
          ))}
        </nav>
      ) : (
        <p className="px-2 py-2 text-[13px] leading-snug text-ink3">
          {user ? "Channels you follow will appear here." : "Log in and follow channels to pin them here."}
        </p>
      )}
      <h2 className="mb-1 mt-5 px-2 text-[11px] font-bold uppercase tracking-wider text-ink3">Recommended</h2>
      <nav className="flex flex-col gap-0.5" aria-label="Recommended channels">
        {recommended.map((c) => (
          <ChannelRow key={c.id} channel={c} active={c.slug === activeSlug} />
        ))}
        {!loading && recommended.length === 0 ? (
          <p className="px-2 py-2 text-[13px] text-ink3">No one is live right now.</p>
        ) : null}
      </nav>
      <p className="mt-auto px-2 pt-6 text-[11px] leading-relaxed text-ink3">
        Streamly is a fictional reference clone. All streams are simulated.
      </p>
    </aside>
  );
}

export function MobileNav() {
  const pathname = usePathname();
  const links = [
    { href: "/", label: "Home" },
    { href: "/categories", label: "Categories" },
    { href: "/dashboard", label: "Dashboard" },
    { href: "/settings", label: "Settings" },
  ];
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 flex border-t border-line bg-rail lg:hidden" aria-label="Mobile">
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={pathname === l.href ? "page" : undefined}
          className={`flex h-14 flex-1 items-center justify-center text-[13px] font-medium ${pathname === l.href ? "text-accent" : "text-ink2"}`}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
