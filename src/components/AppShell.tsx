"use client";

import { useState, type ReactNode } from "react";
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
            <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((v) => !v)} />
            <main className="min-w-0 flex-1 overflow-y-auto pb-16 lg:pb-0">{children}</main>
          </div>
          <MobileNav />
          <AuthModal />
        </div>
      </ToastProvider>
    </AuthProvider>
  );
}
