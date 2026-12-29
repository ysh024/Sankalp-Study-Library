"use client";

import React, { useMemo, useState } from "react";
import { CalendarCheck, CheckCircle2, QrCode, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { useLibraryStore } from "@/lib/data/store";
import {
  getLastAttendanceDate,
  getPresentStudentIds,
  getTodayVisitorIds,
} from "@/lib/domain/rules";
import { diffDaysISO, formatTimeOnlyIST } from "@/lib/format";
import { StatCard } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

export default function AttendancePage() {
  const { state, todayISO, toggleAttendance } = useLibraryStore();
  const [search, setSearch] = useState("");
  const [qrToken, setQrToken] = useState("SSL-GATE-4829");

  const presentIds = useMemo(() => getPresentStudentIds(state.attendance), [state.attendance]);
  const todayVisitorIds = useMemo(() => getTodayVisitorIds(state.attendance, todayISO), [state.attendance, todayISO]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const seatById = new Map(state.seats.map((s) => [s.id, s]));
    return state.students
      .filter((s) => s.status === "active")
      .map((student) => {
        const allotment = state.allotments.find((a) => a.studentId === student.id && a.endDate === null);
        const seat = allotment ? seatById.get(allotment.seatId) : null;
        const isPresent = presentIds.has(student.id);
        const lastVisit = getLastAttendanceDate(student.id, state.attendance);
        const daysAbsent = lastVisit ? Math.max(0, diffDaysISO(lastVisit.slice(0, 10), todayISO)) : null;
        return { student, seat, isPresent, lastVisit, daysAbsent };
      })
      .filter((r) => {
        if (!q) return true;
        return (
          r.student.name.toLowerCase().includes(q) ||
          r.student.mobile.includes(q) ||
          (r.seat?.displayLabel.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => a.student.name.localeCompare(b.student.name));
  }, [state, todayISO, presentIds, search]);

  const longAbsentCount = rows.filter(
    (r) => !r.isPresent && r.daysAbsent !== null && r.daysAbsent >= state.settings.absenceAlertDays
  ).length;

  const rotateToken = () => {
    setQrToken(`SSL-GATE-${Math.floor(1000 + Math.random() * 9000)}`);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">{en.attendance.title}</h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{en.attendance.subtitle}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-3.5">
        <StatCard
          label={en.attendance.presentNow}
          value={presentIds.size}
          subtext="Checked in"
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          label={en.attendance.todayVisitors}
          value={todayVisitorIds.size}
          subtext="Visited today"
          icon={CalendarCheck}
          tone="blue"
        />
        <div className="col-span-2 sm:col-span-1">
          <StatCard
            label={`Absent ${state.settings.absenceAlertDays}+ days`}
            value={longAbsentCount}
            subtext="May need a follow-up call"
            icon={ShieldCheck}
            tone="amber"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* One-tap Attendance List */}
        <section className="rounded-2xl border border-slate-300/80 bg-white p-5 shadow-sm xl:col-span-2 dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Quick Check-In / Check-Out</h2>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={en.attendance.searchPlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-950 placeholder:text-slate-400 focus:border-indigo-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="max-h-[560px] divide-y divide-slate-100 overflow-y-auto pr-1 dark:divide-slate-800">
            {rows.map(({ student, seat, isPresent, lastVisit, daysAbsent }) => (
              <div
                key={student.id}
                style={{ contain: "layout style" }}
                className={`flex min-h-[64px] items-center justify-between gap-3 rounded-lg px-2 py-2.5 transition-colors ${
                  isPresent ? "bg-emerald-50/50 dark:bg-emerald-950/20" : ""
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 overflow-hidden">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {student.name}
                    </p>
                    {seat && (
                      <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        Seat {seat.displayLabel}
                      </span>
                    )}
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-opacity ${
                        isPresent
                          ? "bg-emerald-100 text-emerald-800 opacity-100 dark:bg-emerald-950 dark:text-emerald-300"
                          : daysAbsent !== null && daysAbsent >= state.settings.absenceAlertDays
                            ? "bg-amber-100 text-amber-900 opacity-100 dark:bg-amber-950 dark:text-amber-300"
                            : "pointer-events-none opacity-0"
                      }`}
                    >
                      {isPresent
                        ? "Inside"
                        : daysAbsent !== null && daysAbsent >= state.settings.absenceAlertDays
                          ? `${daysAbsent}d absent`
                          : "—"}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {isPresent && lastVisit
                      ? `In at ${formatTimeOnlyIST(lastVisit)}`
                      : daysAbsent === 0
                        ? "Visited today"
                        : daysAbsent !== null
                          ? `Last seen ${daysAbsent}d ago`
                          : "No visits yet"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleAttendance(student.id, "manual")}
                  className={`h-9 w-24 shrink-0 rounded-xl border-2 text-center text-xs font-bold transition-colors ${
                    isPresent
                      ? "border-amber-500 bg-amber-400 text-slate-950 hover:bg-amber-300"
                      : "border-emerald-600 bg-emerald-600 text-white hover:border-emerald-700 hover:bg-emerald-700"
                  }`}
                >
                  {isPresent ? en.attendance.checkOut : en.attendance.checkIn}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Gate QR Preview Card */}
        <section className="rounded-2xl border border-slate-800 bg-slate-950 p-5 text-white shadow-md">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">{en.attendance.gateQrTitle}</h2>
            <span className="rounded-full bg-indigo-500 px-2.5 py-0.5 text-[10px] font-bold text-white">
              Gate Pass
            </span>
          </div>
          <p className="mt-1.5 text-xs font-medium text-slate-300">{en.attendance.gateQrDesc}</p>

          <div className="mt-4 flex flex-col items-center rounded-2xl border border-white/15 bg-white/5 p-6 text-center">
            <div className="flex h-36 w-36 items-center justify-center rounded-2xl bg-white shadow-lg">
              <QrCode className="h-24 w-24 text-slate-950" />
            </div>
            <p className="mt-3 font-mono text-sm font-bold tracking-wider text-indigo-300">{qrToken}</p>
            <p className="mt-0.5 text-[11px] font-medium text-slate-300">{state.settings.libraryName} · Rotating Gate Pass</p>
            <button
              type="button"
              onClick={rotateToken}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-500"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Rotate Demo Token
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
