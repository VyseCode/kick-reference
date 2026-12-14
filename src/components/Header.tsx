"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";
import { useAuth } from "@/components/AuthContext";
import { useToast } from "@/components/Toast";
import { Avatar, Button, formatCount } from "@/components/ui/primitives";
import {
  BellIcon, ChevronDownIcon, CoinsIcon, GridIcon, HomeIcon, LogoutIcon, MenuIcon,
  SearchIcon, SettingsIcon, UserIcon, ChartIcon, LogoMark,
} from "@/components/icons";
import type { Channel, Category, NotificationItem } from "@/components/types";

export function Header({ onToggleSidebar }: { onToggleSidebar: () => void }) {
  const { user, loading, openAuth, setUser } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ channels: Channel[]; categories: Category[] } | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const searchRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false);
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) setBellOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  useEffect(() => {
    if (query.trim().length < 2) {
      const t = window.setTimeout(() => setResults(null), 0);
      return () => window.clearTimeout(t);
    }
    let cancelled = false;
    const t = window.setTimeout(async () => {
      try {
        const data = await api.get<{ channels: Channel[]; categories: Category[] }>(
          `/api/search?q=${encodeURIComponent(query.trim())}`,
        );
        if (!cancelled) {
          setResults(data);
          setSearchOpen(true);
        }
      } catch {
        if (!cancelled) setResults({ channels: [], categories: [] });
      }
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [query]);

  useEffect(() => {
    if (!user) {
      const t = window.setTimeout(() => setUnread(0), 0);
      return () => window.clearTimeout(t);
    }
    let cancelled = false;
    const load = async () => {
      try {
        const data = await api.get<{ notifications: NotificationItem[]; unreadCount: number }>("/api/notifications?limit=15");
        if (!cancelled) {
          setNotifications(data.notifications);
          setUnread(data.unreadCount);
        }
      } catch {
        /* bell is decorative when offline */
      }
    };
    void load();
    const t = window.setInterval(load, 20000);
    return () => {
      cancelled = true;
      window.clearInterval(t);
    };
  }, [user]);

  async function logout() {
    try {
      await api.post("/api/auth/logout");
    } catch {
      /* still clear local state */
    }
    setUser(null);
    setMenuOpen(false);
    toast("Signed out.");
    router.push("/");
  }

  async function markAllRead() {
    try {
      await api.post("/api/notifications", { all: true });
      setUnread(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      toast("Could not mark notifications read.", "error");
    }
  }

  return (
    <header className="sticky top-0 z-50 flex h-14 items-center gap-3 border-b border-line bg-rail px-3 sm:px-4">
      <button
        type="button"
        aria-label="Toggle sidebar"
        onClick={onToggleSidebar}
        className="inline-flex h-9 w-9 items-center justify-center rounded-md text-ink2 hover:bg-hov hover:text-ink lg:hidden"
      >
        <MenuIcon size={20} />
      </button>
      <Link href="/" className="flex items-center gap-2 shrink-0" aria-label="Streamly home">
        <span className="text-accent"><LogoMark size={28} /></span>
        <span className="hidden text-lg font-bold tracking-tight text-ink sm:block">Streamly</span>
      </Link>

      <div ref={searchRef} className="relative mx-auto w-full max-w-md flex-1">
        <div className="flex items-center overflow-hidden rounded-full border border-line bg-panel focus-within:ring-2 focus-within:ring-accent/70">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => results && setSearchOpen(true)}
            placeholder="Search channels or categories"
            aria-label="Search channels or categories"
            className="h-9 w-full bg-transparent px-4 text-sm text-ink placeholder:text-ink3 focus:outline-none"
          />
          <span className="flex h-9 w-11 items-center justify-center border-l border-line text-ink2" aria-hidden>
            <SearchIcon size={17} />
          </span>
        </div>
        {searchOpen && results ? (
          <div className="absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-lg border border-line bg-raised shadow-2xl" role="listbox" aria-label="Search results">
            {results.channels.length === 0 && results.categories.length === 0 ? (
              <p className="px-4 py-3 text-sm text-ink3">No results for “{query.trim()}”.</p>
            ) : (
              <>
                {results.channels.map((c) => (
                  <Link
                    key={c.id}
                    href={`/${c.slug}`}
                    onClick={() => setSearchOpen(false)}
                    className="flex items-center gap-3 px-3 py-2 hover:bg-hov"
                  >
                    <Avatar name={c.owner?.displayName ?? c.slug} color={c.owner?.avatarColor} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">{c.owner?.displayName ?? c.slug}</span>
                      <span className="block truncate text-xs text-ink3">{c.title}</span>
                    </span>
                    {c.isLive ? <span className="text-xs font-semibold text-danger">{formatCount(c.viewerCount)} watching</span> : null}
                  </Link>
                ))}
                {results.categories.map((c) => (
                  <Link
                    key={c.id}
                    href={`/categories/${c.slug}`}
                    onClick={() => setSearchOpen(false)}
                    className="flex items-center gap-3 px-3 py-2 hover:bg-hov"
                  >
                    <span className={`h-6 w-9 rounded bg-gradient-to-br ${c.gradient}`} aria-hidden />
                    <span className="text-sm text-ink">{c.name}</span>
                    <span className="text-xs text-ink3">Category</span>
                  </Link>
                ))}
              </>
            )}
          </div>
        ) : null}
      </div>

      <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
        <Link href="/" className="inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-sm text-ink2 hover:bg-hov hover:text-ink">
          <HomeIcon size={17} /> Home
        </Link>
        <Link href="/categories" className="inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-sm text-ink2 hover:bg-hov hover:text-ink">
          <GridIcon size={17} /> Categories
        </Link>
      </nav>

      {loading ? (
        <div className="h-9 w-24 skeleton rounded-md" aria-hidden />
      ) : user ? (
        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full border border-line bg-panel px-3 py-1.5 text-[13px] font-medium text-ink2 sm:inline-flex" title="Simulated channel points">
            <CoinsIcon size={15} className="text-warn" />
            {formatCount(user.points)}
          </span>
          <div ref={bellRef} className="relative">
            <button
              type="button"
              aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
              aria-expanded={bellOpen}
              onClick={() => setBellOpen((v) => !v)}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-md text-ink2 hover:bg-hov hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <BellIcon size={19} />
              {unread > 0 ? (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
                  {unread > 9 ? "9+" : unread}
                </span>
              ) : null}
            </button>
            {bellOpen ? (
              <div className="absolute right-0 top-11 z-50 w-[min(92vw,360px)] overflow-hidden rounded-lg border border-line bg-raised shadow-2xl">
                <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                  <p className="text-sm font-semibold text-ink">Notifications</p>
                  {unread > 0 ? (
                    <button type="button" onClick={markAllRead} className="text-xs font-medium text-accent hover:underline">
                      Mark all read
                    </button>
                  ) : null}
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="px-4 py-6 text-center text-sm text-ink3">No notifications yet.</p>
                  ) : (
                    notifications.map((n) => (
                      <Link
                        key={n.id}
                        href={n.channelSlug ? `/${n.channelSlug}` : "/"}
                        onClick={() => setBellOpen(false)}
                        className={`block border-b border-line/60 px-4 py-2.5 hover:bg-hov ${n.read ? "" : "bg-accent/5"}`}
                      >
                        <p className="text-sm font-medium text-ink">{n.title}</p>
                        {n.body ? <p className="truncate text-xs text-ink3">{n.body}</p> : null}
                      </Link>
                    ))
                  )}
                </div>
              </div>
            ) : null}
          </div>
          <div ref={menuRef} className="relative">
            <button
              type="button"
              aria-label="Account menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
              className="flex items-center gap-1 rounded-full p-0.5 hover:bg-hov focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Avatar name={user.displayName} color={user.avatarColor} size="md" />
              <ChevronDownIcon size={15} className="hidden text-ink3 sm:block" />
            </button>
            {menuOpen ? (
              <div className="absolute right-0 top-11 z-50 w-56 overflow-hidden rounded-lg border border-line bg-raised py-1.5 shadow-2xl" role="menu">
                <div className="border-b border-line px-4 py-2">
                  <p className="truncate text-sm font-semibold text-ink">{user.displayName}</p>
                  <p className="truncate text-xs text-ink3">@{user.username} · {user.role}</p>
                </div>
                <Link href="/dashboard" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 px-4 py-2 text-sm text-ink2 hover:bg-hov hover:text-ink" role="menuitem">
                  <ChartIcon size={16} /> Creator dashboard
                </Link>
                <Link href="/settings" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 px-4 py-2 text-sm text-ink2 hover:bg-hov hover:text-ink" role="menuitem">
                  <SettingsIcon size={16} /> Settings
                </Link>
                <Link href={`/u/${user.username}`} onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 px-4 py-2 text-sm text-ink2 hover:bg-hov hover:text-ink" role="menuitem">
                  <UserIcon size={16} /> My channel page
                </Link>
                <button type="button" onClick={logout} className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-danger hover:bg-hov" role="menuitem">
                  <LogoutIcon size={16} /> Log out
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="md" onClick={() => openAuth("login")}>
            Log in
          </Button>
          <Button size="md" onClick={() => openAuth("register")}>
            Sign up
          </Button>
        </div>
      )}
    </header>
  );
}
