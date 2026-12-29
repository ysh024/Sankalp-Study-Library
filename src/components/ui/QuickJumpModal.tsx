"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  CalendarCheck,
  Grid3X3,
  IndianRupee,
  LayoutDashboard,
  Search,
  Settings,
  User,
  Users,
  X,
} from "lucide-react";
import { useLibraryStore } from "@/lib/data/store";

interface JumpItem {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const QUICK_PAGES: JumpItem[] = [
  { id: "p-dash", group: "Pages", title: "Dashboard", subtitle: "Overview & alerts", href: "/", icon: LayoutDashboard },
  { id: "p-map", group: "Pages", title: "Seat Map", subtitle: "72-seat hall map", href: "/map", icon: Grid3X3 },
  { id: "p-stu", group: "Pages", title: "Students", subtitle: "Directory & waiting list", href: "/students", icon: Users },
  { id: "p-fee", group: "Pages", title: "Fees", subtitle: "Overdue & reminders", href: "/fees", icon: IndianRupee },
  { id: "p-att", group: "Pages", title: "Attendance", subtitle: "Check-in & Gate QR", href: "/attendance", icon: CalendarCheck },
  { id: "p-rep", group: "Pages", title: "Reports", subtitle: "Owner analytics", href: "/reports", icon: BarChart3 },
  { id: "p-set", group: "Pages", title: "Settings", subtitle: "Shifts & seat labels", href: "/settings", icon: Settings },
];

export function QuickJumpModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { state } = useLibraryStore();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => inputRef.current?.focus(), 10);
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pages = QUICK_PAGES.filter(
      (p) => !q || p.title.toLowerCase().includes(q) || p.subtitle.toLowerCase().includes(q)
    );

    const students: JumpItem[] = state.students
      .filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.mobile.includes(q) ||
          s.exam.toLowerCase().includes(q)
      )
      .slice(0, q ? 6 : 4)
      .map((s) => {
        const alot = state.allotments.find((a) => a.studentId === s.id && a.endDate === null);
        const seat = alot ? state.seats.find((st) => st.id === alot.seatId) : null;
        return {
          id: `stu-${s.id}`,
          group: "Students",
          title: s.name,
          subtitle: `${s.mobile} · ${seat ? `Seat ${seat.displayLabel}` : s.status}`,
          href: `/students/${s.id}`,
          icon: User,
        };
      });

    const seats: JumpItem[] = q
      ? state.seats
          .filter((s) => s.displayLabel.toLowerCase() === q || String(s.number) === q)
          .slice(0, 4)
          .map((s) => ({
            id: `seat-${s.id}`,
            group: "Seats",
            title: `Jump to Seat ${s.displayLabel}`,
            subtitle: `Row ${s.row} · ${s.isActive ? "Active" : "Disabled"}`,
            href: `/map?focus=${encodeURIComponent(s.displayLabel)}`,
            icon: Grid3X3,
          }))
      : [];

    return [...seats, ...students, ...pages];
  }, [query, state]);

  const safeIndex = activeIndex >= results.length ? 0 : activeIndex;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((i) => (results.length === 0 ? 0 : (i + 1) % results.length));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((i) => (results.length === 0 ? 0 : (i - 1 + results.length) % results.length));
      } else if (e.key === "Enter" && results[safeIndex]) {
        e.preventDefault();
        router.push(results[safeIndex].href);
        setQuery("");
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, results, safeIndex, router, onClose]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-[70] flex items-start justify-center bg-slate-950/65 px-4 pt-[12vh] backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quick Jump"
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
          <Search className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Type seat number (e.g. 12), student name, mobile, or page..."
            className="flex-1 bg-transparent text-sm font-medium text-slate-950 placeholder:text-slate-500 focus:outline-none dark:text-white dark:placeholder:text-slate-400"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
            aria-label="Close quick jump"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm font-medium text-slate-500">
              No matches for &ldquo;{query}&rdquo;.
            </p>
          ) : (
            results.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === safeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    router.push(item.href);
                    setQuery("");
                    onClose();
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                    active
                      ? "bg-indigo-600 text-white"
                      : "text-slate-900 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{item.title}</p>
                      <p
                        className={`truncate text-xs ${
                          active ? "text-indigo-100" : "text-slate-600 dark:text-slate-400"
                        }`}
                      >
                        {item.group} · {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className={`h-4 w-4 shrink-0 ${active ? "opacity-100" : "opacity-30"}`} />
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2 text-[11px] font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
          <span>↑↓ Navigate · ↵ Open · Esc Close</span>
          <span className="font-mono font-bold">Ctrl + K</span>
        </div>
      </div>
    </div>
  );
}
