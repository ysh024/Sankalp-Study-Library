"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

type ToastKind = "success" | "error" | "info";

interface ToastItem {
  id: string;
  kind: ToastKind;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastContextValue {
  pushToast: (toast: Omit<ToastItem, "id">) => void;
  success: (title: string, description?: string, action?: { label: string; onClick: () => void }) => void;
  error: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, "id">) => {
      const id = `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      setItems((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => dismiss(id), toast.kind === "error" ? 5500 : 3800);
    },
    [dismiss]
  );

  const success = useCallback(
    (title: string, description?: string, action?: { label: string; onClick: () => void }) => {
      pushToast({
        kind: "success",
        title,
        description,
        actionLabel: action?.label,
        onAction: action?.onClick,
      });
    },
    [pushToast]
  );

  const error = useCallback(
    (title: string, description?: string) => pushToast({ kind: "error", title, description }),
    [pushToast]
  );

  const info = useCallback(
    (title: string, description?: string) => pushToast({ kind: "info", title, description }),
    [pushToast]
  );

  return (
    <ToastContext.Provider value={{ pushToast, success, error, info }}>
      {children}
      {/* Floating bottom-right toast stack (zero layout shift!) */}
      <div className="no-print pointer-events-none fixed bottom-20 right-4 z-[90] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 lg:bottom-5">
        {items.map((t) => {
          const Icon =
            t.kind === "success" ? CheckCircle2 : t.kind === "error" ? AlertCircle : Info;
          const borderTone =
            t.kind === "success"
              ? "border-emerald-500/50 dark:border-emerald-500/40"
              : t.kind === "error"
                ? "border-rose-500/60"
                : "border-indigo-500/40";
          const iconTone =
            t.kind === "success"
              ? "text-emerald-600 dark:text-emerald-400"
              : t.kind === "error"
                ? "text-rose-600 dark:text-rose-400"
                : "text-indigo-600 dark:text-indigo-400";

          return (
            <div
              key={t.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-2.5 rounded-2xl border bg-white/95 p-3.5 shadow-xl backdrop-blur dark:bg-slate-900/95 ${borderTone}`}
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconTone}`} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-950 dark:text-white">{t.title}</p>
                {t.description && (
                  <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                    {t.description}
                  </p>
                )}
                {t.actionLabel && t.onAction && (
                  <button
                    type="button"
                    onClick={() => {
                      t.onAction?.();
                      dismiss(t.id);
                    }}
                    className="mt-1.5 text-[11px] font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    {t.actionLabel}
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
