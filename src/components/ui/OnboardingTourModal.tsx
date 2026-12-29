"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CalendarCheck,
  CheckCircle2,
  Compass,
  Grid3X3,
  IndianRupee,
  LayoutDashboard,
  Map,
  Rocket,
  Settings,
  Users,
  X,
} from "lucide-react";
import { useLibraryStore } from "@/lib/data/store";

const TOUR_STORAGE_KEY = "sankalp-tour-seen-v1";

// Tiny pub/sub so any button anywhere (header, mobile menu, settings) can launch the tour with zero context bloat
let manualOpen = false;
const tourListeners = new Set<() => void>();

function emitTour() {
  for (const cb of tourListeners) cb();
}

export function openOnboardingTour() {
  manualOpen = true;
  emitTour();
}

function closeManualTour() {
  manualOpen = false;
  emitTour();
}

function subscribeTour(cb: () => void) {
  tourListeners.add(cb);
  return () => {
    tourListeners.delete(cb);
  };
}

function getManualSnapshot() {
  return manualOpen;
}

function getSeenSnapshot(): boolean {
  try {
    return window.localStorage.getItem(TOUR_STORAGE_KEY) === "1";
  } catch {
    return true;
  }
}

function markTourSeen() {
  try {
    window.localStorage.setItem(TOUR_STORAGE_KEY, "1");
  } catch {
    // ignore storage errors
  }
  emitTour();
}

interface TourStep {
  id: string;
  tag: string;
  title: string;
  summary: string;
  href: string;
  cta: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  points: string[];
  adminOnly?: boolean;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: "dashboard",
    tag: "Step 1 · Overview",
    title: "Your Daily Control Dashboard",
    summary:
      "Get the full picture of your library in 5 seconds — occupied seats, students inside right now, fees collected, and pending dues.",
    href: "/",
    cta: "Stay on Dashboard",
    icon: LayoutDashboard,
    accent: "bg-indigo-600 text-white",
    points: [
      "See live Occupied / Free / Disabled seat counts and row progress bars.",
      "Review Due & Overdue fees with 1-click WhatsApp reminder links.",
      "Smart Alerts warn you when a student is absent 7+ days or overdue 10+ days.",
    ],
  },
  {
    id: "map",
    tag: "Step 2 · Seat Map",
    title: "Visual 72-Seat Floor Plan",
    summary:
      "Replaces paper registers with your exact hall layout — Row D (Back Wall), shared middle study table (C & B), and Row A with Main Door beside Seat 1.",
    href: "/map",
    cta: "Open Seat Map",
    icon: Grid3X3,
    accent: "bg-blue-600 text-white",
    points: [
      "Free (green), Paid (blue bar), Due (amber), Overdue (solid red), Off (dashed).",
      "Click any free seat to assign, or an occupied seat to swap, collect fee, or release.",
      "Use Arrow Keys + Enter on desktop, or flip seat direction (1 → 18 / 18 → 1).",
    ],
  },
  {
    id: "students",
    tag: "Step 3 · Students",
    title: "Student Records & Excel Import",
    summary:
      "Keep every student's mobile, exam goal, seat history, payments, and attendance log in one searchable profile.",
    href: "/students",
    cta: "Open Students",
    icon: Users,
    accent: "bg-emerald-600 text-white",
    points: [
      "Use Import Excel (.xlsx / .csv) with the built-in template to bulk-add your register.",
      "Built-in privacy guard blocks full 12-digit Aadhaar (optional last 4 digits only).",
      "Track Waiting List students and match them automatically when seats open up.",
    ],
  },
  {
    id: "fees",
    tag: "Step 4 · Fees & Receipts",
    title: "Cash / UPI Fees & 1-Page Receipts",
    summary:
      "Collect full or partial payments, spot busy renewal days on the 14-day calendar, and print clean A5 receipts or share on WhatsApp.",
    href: "/fees",
    cta: "Open Fees",
    icon: IndianRupee,
    accent: "bg-amber-500 text-slate-950",
    points: [
      "Due = 0–5 days left · Overdue = paid date passed · Paid = more than 5 days left.",
      "Partial payments save balance due and advance paid-until only once settled in full.",
      "Use the guided WhatsApp Reminder Queue to message overdue students quickly.",
    ],
  },
  {
    id: "attendance",
    tag: "Step 5 · Attendance",
    title: "One-Tap Check In & Check Out",
    summary:
      "Every single Check In and Check Out is permanently saved with exact IST timestamps and who marked it — rows never jump when clicked.",
    href: "/attendance",
    cta: "Open Attendance",
    icon: CalendarCheck,
    accent: "bg-teal-600 text-white",
    points: [
      "Spot who is Inside Now and who has been absent 7+ days at a glance.",
      "Open any student profile to inspect their complete Check In / Out visit history.",
      "Includes a rotating Gate QR pass token preview for future student self-scans.",
    ],
  },
  {
    id: "roadmap",
    tag: "Step 6 · Quick-Start Roadmap",
    title: "Your Setup Roadmap",
    summary:
      "Follow these 4 simple steps to run your library smoothly from day one — and replay this guide anytime from the Tour button in the top bar.",
    href: "/settings",
    cta: "Go to Settings",
    icon: Rocket,
    accent: "bg-violet-600 text-white",
    adminOnly: true,
    points: [
      "1. Settings — Verify library name, phone, timing (8 AM – 9 PM), and monthly fee.",
      "2. Access — Optionally add 1 Staff account (Admin sees reports; Staff handles desk).",
      "3. Students — Add or Excel-import your current students.",
      "4. Seat Map & Fees — Assign seats, collect fees, and print receipts or export .xlsx.",
    ],
  },
];

function OnboardingTourInner() {
  const pathname = usePathname();
  const { authStatus, hydrated, state } = useLibraryStore();

  const isManual = useSyncExternalStore(subscribeTour, getManualSnapshot, () => false);
  const seen = useSyncExternalStore(subscribeTour, getSeenSnapshot, () => true);

  const [stepIdx, setStepIdx] = useState(0);

  const isFirstVisitOnDashboard =
    hydrated && authStatus === "authenticated" && pathname === "/" && !seen;
  const open = isManual || isFirstVisitOnDashboard;

  const dismiss = () => {
    markTourSeen();
    closeManualTour();
    setStepIdx(0);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        markTourSeen();
        closeManualTour();
        setStepIdx(0);
      } else if (e.key === "ArrowRight") {
        setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        setStepIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;

  const step = TOUR_STEPS[stepIdx] ?? TOUR_STEPS[0];
  const StepIcon = step.icon;
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TOUR_STEPS.length - 1;
  const progressPct = Math.round(((stepIdx + 1) / TOUR_STEPS.length) * 100);

  return (
    <div
      className="no-print fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Quick App Tour and Roadmap"
      onClick={dismiss}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Gradient Header */}
        <div className="relative bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 px-5 pb-5 pt-5 text-white sm:px-6">
          <button
            type="button"
            onClick={dismiss}
            aria-label="Close tutorial"
            className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-3 pr-8">
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-md ${step.accent}`}>
              <StepIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-200">
                  {step.tag}
                </span>
                {step.adminOnly && state.role === "staff" && (
                  <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                    Admin only
                  </span>
                )}
              </div>
              <h2 className="mt-1 text-lg font-extrabold tracking-tight sm:text-xl">
                {step.title}
              </h2>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-indigo-400 transition-[width] duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Body */}
        <div className="slim-scroll flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {step.summary}
          </p>

          <ul className="mt-4 space-y-2.5">
            {step.points.map((pt) => (
              <li
                key={pt}
                className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-800 sm:text-sm dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-200"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{pt}</span>
              </li>
            ))}
          </ul>

          {/* Interactive Roadmap Strip */}
          <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Map className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                App Roadmap ({stepIdx + 1}/{TOUR_STEPS.length})
              </span>
              <span className="text-[11px] text-slate-400">Tap any step</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {[
                { label: "Dashboard", icon: LayoutDashboard },
                { label: "Seat Map", icon: Grid3X3 },
                { label: "Students", icon: Users },
                { label: "Fees", icon: IndianRupee },
                { label: "Attend.", icon: CalendarCheck },
                { label: "Roadmap", icon: Compass },
              ].map((item, idx) => {
                const Icon = item.icon;
                const active = idx === stepIdx;
                const done = idx < stepIdx;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => setStepIdx(idx)}
                    className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-[10px] font-bold transition ${
                      active
                        ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                        : done
                          ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {isLast && (
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { href: "/settings", label: "1. Settings", icon: Settings },
                { href: "/students", label: "2. Students", icon: Users },
                { href: "/map", label: "3. Seat Map", icon: Grid3X3 },
                { href: "/reports", label: "4. Reports", icon: BarChart3 },
              ].map((lnk) => {
                const Icon = lnk.icon;
                return (
                  <Link
                    key={lnk.href}
                    href={lnk.href}
                    onClick={dismiss}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-800 transition hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {lnk.label}
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5 sm:px-6 dark:border-slate-800 dark:bg-slate-950">
          <button
            type="button"
            onClick={dismiss}
            className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            {isLast ? "Close" : "Skip tutorial"}
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>
            )}

            {!isLast ? (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500"
              >
                Next <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={dismiss}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
              >
                <Rocket className="h-3.5 w-3.5" /> Finish &amp; Start
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function OnboardingTourModal() {
  return (
    <React.Suspense fallback={null}>
      <OnboardingTourInner />
    </React.Suspense>
  );
}
