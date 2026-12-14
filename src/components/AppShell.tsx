"use client";

import { Suspense, useState, type ReactNode } from "react";
import { AuthProvider } from "@/components/AuthContext";
import { ToastProvider } from "@/components/Toast";
import { Header } from "@/components/Header";
import { Sidebar, MobileNav } from "@/components/Sidebar";
import { AuthModal } from "@/components/AuthModal";

export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <AuthProvider>
      <ToastProvider>
        <div className="flex h-dvh flex-col bg-app text-ink">
          <Header onToggleSidebar={() => setCollapsed((v) => !v)} />
          <div className="flex min-h-0 flex-1">
            <Suspense fallback={<aside className="hidden w-60 shrink-0 border-r border-line bg-rail lg:block" aria-hidden />}>
              <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((v) => !v)} />
            </Suspense>
            <main className="min-w-0 flex-1 overflow-y-auto pb-16 lg:pb-0"><Suspense fallback={<div className="px-6 py-8 text-sm text-ink3">Loading…</div>}>{children}</Suspense></main>
          </div>
          <Suspense fallback={null}>
            <MobileNav />
          </Suspense>
          <AuthModal />
        </div>
      </ToastProvider>
    </AuthProvider>
  );
}
