"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { XIcon } from "@/components/icons";

type Toast = { id: number; message: string; tone: "success" | "error" };
const ToastCtx = createContext<(message: string, tone?: "success" | "error") => void>(() => {});

export function useToast() {
  return useContext(ToastCtx);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);

  const push = useCallback((message: string, tone: "success" | "error" = "success") => {
    const id = ++counter.current;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4200);
  }, []);

  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[90] flex w-[min(92vw,360px)] flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-2 rounded-lg border px-3.5 py-3 shadow-xl fade-up ${
              t.tone === "error" ? "border-danger/40 bg-[#2a1416] text-danger" : "border-line bg-raised text-ink"
            }`}
          >
            <p className="flex-1 text-sm">{t.message}</p>
            <button
              type="button"
              aria-label="Dismiss notification"
              className="text-ink3 hover:text-ink"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
            >
              <XIcon size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
