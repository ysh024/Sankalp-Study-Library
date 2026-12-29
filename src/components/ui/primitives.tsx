"use client";

import React, { useEffect } from "react";
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Clock,
  Lock,
  ShieldAlert,
  X,
} from "lucide-react";
import type { SeatVisualState } from "@/types";
import { en } from "@/i18n/en";

/**
 * Calm, refined, high-contrast seat hierarchy (zero rainbow fatigue, WCAG AA+):
 * - Free:     Airy white card with crisp emerald border (vacancies immediately visible)
 * - Paid:     Clean white card with bold blue top cap & crisp dark ink (calm, settled)
 * - Due:      Warm soft amber card with bold amber cap (follow up soon)
 * - Overdue:  Solid crimson card with white ink (ONLY urgent state is solid fill!)
 * - Disabled: Subtle hatched slate card (out of service)
 */
export const SEAT_STATE_META: Record<
  SeatVisualState,
  {
    label: string;
    bg: string;
    border: string;
    topBar: string;
    text: string;
    subtext: string;
    dot: string;
    desk: string;
    pillBg: string;
    badgeBg: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  available: {
    label: en.seatStates.available,
    bg: "bg-emerald-50/60 hover:bg-emerald-100/80 dark:bg-emerald-950/30 dark:hover:bg-emerald-950/60",
    border: "border border-emerald-400 dark:border-emerald-600/80",
    topBar: "bg-transparent",
    text: "text-emerald-950 dark:text-emerald-200",
    subtext: "text-emerald-700 dark:text-emerald-400",
    dot: "bg-emerald-500",
    desk: "bg-emerald-500",
    pillBg: "bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700",
    badgeBg: "bg-emerald-600 text-white",
    icon: CheckCircle2,
  },
  paid: {
    label: en.seatStates.paid,
    bg: "bg-white hover:bg-blue-50/60 dark:bg-slate-900 dark:hover:bg-slate-800",
    border: "border border-slate-300 dark:border-slate-700",
    topBar: "bg-blue-600 dark:bg-blue-500",
    text: "text-slate-900 dark:text-slate-100",
    subtext: "text-slate-600 dark:text-slate-400",
    dot: "bg-blue-600",
    desk: "bg-blue-600",
    pillBg: "bg-blue-50 text-blue-800 border-blue-300 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-700",
    badgeBg: "bg-blue-600 text-white",
    icon: CheckCircle2,
  },
  due: {
    label: en.seatStates.due,
    bg: "bg-amber-50 hover:bg-amber-100/90 dark:bg-amber-950/40 dark:hover:bg-amber-950/70",
    border: "border border-amber-400 dark:border-amber-600",
    topBar: "bg-amber-500 dark:bg-amber-400",
    text: "text-amber-950 dark:text-amber-100",
    subtext: "text-amber-800 dark:text-amber-300",
    dot: "bg-amber-500",
    desk: "bg-amber-500",
    pillBg: "bg-amber-100 text-amber-950 border-amber-400 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-600",
    badgeBg: "bg-amber-500 text-slate-950",
    icon: Clock,
  },
  overdue: {
    label: en.seatStates.overdue,
    bg: "bg-rose-600 hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-500",
    border: "border border-rose-700 dark:border-rose-500",
    topBar: "bg-transparent",
    text: "text-white",
    subtext: "text-rose-100",
    dot: "bg-rose-600",
    desk: "bg-rose-200",
    pillBg: "bg-rose-600 text-white border-rose-700",
    badgeBg: "bg-white text-rose-700",
    icon: AlertCircle,
  },
  disabled: {
    label: en.seatStates.disabled,
    bg: "seat-disabled-hatch hover:bg-slate-200/80 dark:hover:bg-slate-800",
    border: "border border-dashed border-slate-300 dark:border-slate-600",
    topBar: "bg-transparent",
    text: "text-slate-500 dark:text-slate-400",
    subtext: "text-slate-500 dark:text-slate-400",
    dot: "bg-slate-400",
    desk: "bg-slate-400",
    pillBg: "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600",
    badgeBg: "bg-slate-600 text-white",
    icon: Ban,
  },
};

export function SeatStatePill({ state }: { state: SeatVisualState }) {
  const meta = SEAT_STATE_META[state];
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.pillBg}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      {meta.label}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`flex max-h-[92vh] w-full ${maxWidth} flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl dark:border-slate-700 dark:bg-slate-900`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-5 py-4 dark:border-slate-800 dark:bg-slate-950">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-950 dark:text-white">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            aria-label={en.actions.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="slim-scroll overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end bg-slate-950/55 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-950 px-5 py-4 text-white">
          <div className="min-w-0">
            <h2 className="text-base font-bold">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs font-medium text-slate-300">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
            aria-label={en.actions.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="slim-scroll flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

export function StatCard({
  label,
  value,
  subtext,
  icon: Icon,
  tone = "slate",
  masked = false,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "slate" | "emerald" | "blue" | "amber" | "rose";
  masked?: boolean;
}) {
  const styles = {
    slate: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    emerald: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300",
    blue: "bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300",
    amber: "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300",
    rose: "bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300",
  }[tone];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</p>
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
            masked ? "bg-slate-100 text-slate-500 dark:bg-slate-800" : styles
          }`}
        >
          {masked ? <Lock className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
        </span>
      </div>
      <p
        className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${
          masked ? "text-slate-400" : "text-slate-950 dark:text-white"
        }`}
      >
        {masked ? en.dashboard.staffMaskedValue : value}
      </p>
      {subtext && (
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {masked ? en.dashboard.staffMaskedNote : subtext}
        </p>
      )}
    </div>
  );
}

export function OwnerOnlyNotice({ onSwitchOwner }: { onSwitchOwner?: () => void }) {
  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-amber-300 bg-amber-50 p-8 text-center dark:border-amber-700 dark:bg-amber-950/40">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400 text-slate-950">
        <ShieldAlert className="h-6 w-6" />
      </div>
      <h2 className="mt-4 text-lg font-bold text-slate-950 dark:text-white">{en.roles.restrictedTitle}</h2>
      <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">{en.roles.restrictedDesc}</p>
      {onSwitchOwner && (
        <button
          type="button"
          onClick={onSwitchOwner}
          className="mt-5 inline-flex items-center justify-center rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-600"
        >
          Back to Dashboard
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center dark:border-slate-700 dark:bg-slate-900/50">
      <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{title}</p>
      {description && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
