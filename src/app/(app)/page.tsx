"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  Clock,
  Grid3X3,
  IndianRupee,
  MessageCircle,
  UserPlus,
  Users,
} from "lucide-react";
import { useLibraryStore } from "@/lib/data/store";
import {
  buildWhatsAppReminderUrl,
  computeSmartAlerts,
  getAllotmentBalanceDue,
  getPresentStudentIds,
  getTodayVisitorIds,
} from "@/lib/domain/rules";
import { diffDaysISO, formatINR, formatShortDate, formatTime12h } from "@/lib/format";
import { EmptyState, StatCard } from "@/components/ui/primitives";
import { CollectFeeModal } from "@/components/modals/CollectFeeModal";
import { ReceiptModal } from "@/components/modals/ReceiptModal";
import { AddStudentModal } from "@/components/modals/AddStudentModal";
import type { Allotment, Payment, RowLetter } from "@/types";
import { en } from "@/i18n/en";

export default function DashboardPage() {
  const { state, todayISO, releaseSeat } = useLibraryStore();
  const [collectTarget, setCollectTarget] = useState<Allotment | null>(null);
  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);
  const [addStudentOpen, setAddStudentOpen] = useState(false);

  const isOwner = state.role === "owner";
  const monthPrefix = todayISO.slice(0, 7);
  const regularShift = state.shifts.find((s) => s.isActive) ?? state.shifts[0];

  const stats = useMemo(() => {
    const activeAllotments = state.allotments.filter((a) => a.endDate === null);
    const totalSeats = state.seats.length;
    const disabledSeats = state.seats.filter((s) => !s.isActive).length;
    const occupiedSeatIds = new Set(activeAllotments.map((a) => a.seatId));
    const occupiedSeats = occupiedSeatIds.size;
    const freeSeats = Math.max(0, totalSeats - disabledSeats - occupiedSeats);

    const presentIds = getPresentStudentIds(state.attendance);
    const todayVisitorIds = getTodayVisitorIds(state.attendance, todayISO);

    const monthCollection = state.payments
      .filter((p) => p.paidAt.slice(0, 7) === monthPrefix)
      .reduce((sum, p) => sum + p.amount, 0);

    const pendingFees = activeAllotments.reduce(
      (sum, a) => sum + getAllotmentBalanceDue(a, state.payments, todayISO, state.settings.dueWarningDays),
      0
    );

    const waitingCount = state.waitingList.filter((w) => w.status === "waiting").length;

    return {
      totalSeats,
      usableSeats: totalSeats - disabledSeats,
      disabledSeats,
      occupiedSeats,
      freeSeats,
      presentNow: presentIds.size,
      todayVisitors: todayVisitorIds.size,
      monthCollection,
      pendingFees,
      waitingCount,
    };
  }, [state, todayISO, monthPrefix]);

  const rowBreakdown = useMemo(() => {
    const activeSeatIds = new Set(
      state.allotments.filter((a) => a.endDate === null).map((a) => a.seatId)
    );
    const rows: Array<{ row: RowLetter; label: string }> = [
      { row: "A", label: "Entry · Door" },
      { row: "B", label: "Middle Desk" },
      { row: "C", label: "Middle Desk" },
      { row: "D", label: "Back Wall" },
    ];
    return rows.map(({ row, label }) => {
      const rowSeats = state.seats.filter((s) => s.row === row && s.isActive);
      const filled = rowSeats.filter((s) => activeSeatIds.has(s.id)).length;
      const total = rowSeats.length;
      const pct = total > 0 ? Math.round((filled / total) * 100) : 0;
      return { row, label, filled, free: total - filled, total, pct };
    });
  }, [state.seats, state.allotments]);

  const dueList = useMemo(() => {
    const seatById = new Map(state.seats.map((s) => [s.id, s]));
    const studentById = new Map(state.students.map((s) => [s.id, s]));
    const shiftById = new Map(state.shifts.map((s) => [s.id, s]));

    return state.allotments
      .filter((a) => a.endDate === null)
      .map((allotment) => {
        const daysLeft = diffDaysISO(todayISO, allotment.paidUntil);
        const balance = getAllotmentBalanceDue(
          allotment,
          state.payments,
          todayISO,
          state.settings.dueWarningDays
        );
        return {
          allotment,
          student: studentById.get(allotment.studentId),
          seat: seatById.get(allotment.seatId),
          shift: shiftById.get(allotment.shiftId),
          daysLeft,
          balance,
        };
      })
      .filter((item) => item.daysLeft <= state.settings.dueWarningDays && item.student && item.seat)
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 7);
  }, [state, todayISO]);

  const alerts = useMemo(
    () =>
      computeSmartAlerts({
        settings: state.settings,
        seats: state.seats,
        shifts: state.shifts,
        students: state.students,
        allotments: state.allotments,
        attendance: state.attendance,
        waitingList: state.waitingList,
        todayISO,
      }),
    [state, todayISO]
  );

  const receiptAllotment = receiptPayment
    ? state.allotments.find((a) => a.id === receiptPayment.allotmentId) ?? null
    : null;

  return (
    <div className="space-y-5">
      {/* Clean Executive Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
              {en.dashboard.title}
            </h1>
            {regularShift && (
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <Clock className="h-3 w-3" />
                {formatTime12h(regularShift.startTime)} – {formatTime12h(regularShift.endTime)}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {state.settings.libraryName} · {en.dashboard.subtitle}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <button
            type="button"
            onClick={() => setAddStudentOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <UserPlus className="h-4 w-4 shrink-0" />
            {en.dashboard.addStudent}
          </button>
          <Link
            href="/map"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-500 sm:py-2"
          >
            <Grid3X3 className="h-4 w-4 shrink-0" />
            {en.dashboard.openMap}
          </Link>
        </div>
      </div>

      {/* Primary KPIs */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <StatCard
          label="Seats Occupied"
          value={`${stats.occupiedSeats}/${stats.usableSeats}`}
          subtext={`${stats.freeSeats} free · ${stats.disabledSeats} disabled`}
          icon={Grid3X3}
          tone="blue"
        />
        <StatCard
          label={en.dashboard.presentNow}
          value={stats.presentNow}
          subtext={`${stats.todayVisitors} visited today`}
          icon={CalendarCheck}
          tone="emerald"
        />
        <StatCard
          label={en.dashboard.monthCollection}
          value={formatINR(stats.monthCollection)}
          subtext={`${stats.waitingCount} on waiting list`}
          icon={IndianRupee}
          tone="emerald"
          masked={!isOwner}
        />
        <StatCard
          label={en.dashboard.pendingFees}
          value={formatINR(stats.pendingFees)}
          subtext={`${dueList.filter((d) => d.daysLeft < 0).length} overdue right now`}
          icon={Clock}
          tone="rose"
          masked={!isOwner}
        />
      </div>

      {/* Row-by-Row Hall Occupancy */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-950 dark:text-white">Hall Occupancy by Row</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Single hall · 4 rows × 18 seats</p>
          </div>
          <Link
            href="/map"
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            Open Seat Map <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {rowBreakdown.map(({ row, label, filled, free, total, pct }) => (
            <Link
              key={row}
              href="/map"
              className="group rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 transition hover:border-indigo-400 hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-indigo-500 dark:hover:bg-slate-800"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-950 dark:text-white">Row {row}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{label}</p>
                </div>
                <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">{pct}%</span>
              </div>
              <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all group-hover:bg-indigo-600"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] font-medium tabular-nums">
                <span className="text-slate-600 dark:text-slate-400">
                  {filled}/{total} filled
                </span>
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">{free} free</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Main Split: Due & Overdue + Smart Alerts */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] xl:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-bold text-slate-950 dark:text-white">
                {en.dashboard.upcomingDue}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Overdue and due within next {state.settings.dueWarningDays} days
              </p>
            </div>
            <Link
              href="/fees"
              className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              {en.dashboard.viewAllFees}
            </Link>
          </div>

          {dueList.length === 0 ? (
            <EmptyState title={en.dashboard.noDue} description="Every active student is paid up." />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {dueList.map(({ allotment, student, seat, shift, daysLeft, balance }) => {
                if (!student || !seat || !shift) return null;
                const isOverdue = daysLeft < 0;
                const waUrl = buildWhatsAppReminderUrl({
                  studentName: student.name,
                  mobile: student.mobile,
                  libraryName: state.settings.libraryName,
                  seatLabel: seat.displayLabel,
                  shiftName: shift.name,
                  amount: balance,
                  paidUntil: allotment.paidUntil,
                  isOverdue,
                });
                return (
                  <div
                    key={allotment.id}
                    className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/students/${student.id}`}
                          className="text-sm font-semibold text-slate-950 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400"
                        >
                          {student.name}
                        </Link>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          Seat {seat.displayLabel}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            isOverdue
                              ? "bg-rose-600 text-white"
                              : "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
                          }`}
                        >
                          {isOverdue
                            ? `${Math.abs(daysLeft)}d overdue`
                            : daysLeft === 0
                              ? "Due today"
                              : `Due in ${daysLeft}d`}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Paid until {formatShortDate(allotment.paidUntil)} · Balance{" "}
                        <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                          {formatINR(balance)}
                        </span>
                        {allotment.pendingPeriodStart && " (partial paid)"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/70"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        {en.dashboard.remind}
                      </a>
                      <button
                        type="button"
                        onClick={() => setCollectTarget(allotment)}
                        className="inline-flex items-center rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                      >
                        {en.dashboard.collectFee}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Smart Alerts */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <h2 className="text-sm font-bold text-slate-950 dark:text-white">
              {en.dashboard.smartAlerts}
            </h2>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {alerts.length}
            </span>
          </div>

          {alerts.length === 0 ? (
            <EmptyState title={en.dashboard.noAlerts} />
          ) : (
            <div className="space-y-2.5">
              {alerts.map((alert) => {
                const style =
                  alert.severity === "high"
                    ? "border-rose-200 bg-rose-50/70 dark:border-rose-900 dark:bg-rose-950/40"
                    : alert.severity === "medium"
                      ? "border-amber-200 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/40"
                      : "border-blue-200 bg-blue-50/70 dark:border-blue-900 dark:bg-blue-950/40";
                const iconTone =
                  alert.severity === "high"
                    ? "text-rose-600 dark:text-rose-400"
                    : alert.severity === "medium"
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-blue-600 dark:text-blue-400";
                return (
                  <div key={alert.id} className={`rounded-xl border p-3 ${style}`}>
                    <div className="flex items-start gap-2.5">
                      {alert.kind === "waiting_match" ? (
                        <Users className={`mt-0.5 h-4 w-4 shrink-0 ${iconTone}`} />
                      ) : (
                        <AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${iconTone}`} />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">{alert.title}</p>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                          {alert.description}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {alert.kind === "release_suggestion" && alert.allotmentId && isOwner && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`${alert.title}? Past records will remain saved.`)) {
                                  releaseSeat(alert.allotmentId!);
                                }
                              }}
                              className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700"
                            >
                              {en.dashboard.suggestRelease}
                            </button>
                          )}
                          {alert.kind === "waiting_match" && (
                            <Link
                              href="/map"
                              className="rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700"
                            >
                              Assign Seat
                            </Link>
                          )}
                          {alert.studentId && alert.kind !== "waiting_match" && (
                            <Link
                              href={`/students/${alert.studentId}`}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                            >
                              View Student
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <CollectFeeModal
        open={Boolean(collectTarget)}
        onClose={() => setCollectTarget(null)}
        allotment={collectTarget}
        onSuccess={(p) => setReceiptPayment(p)}
      />

      <ReceiptModal
        open={Boolean(receiptPayment)}
        onClose={() => setReceiptPayment(null)}
        payment={receiptPayment}
        student={receiptPayment ? state.students.find((s) => s.id === receiptPayment.studentId) ?? null : null}
        seat={receiptAllotment ? state.seats.find((s) => s.id === receiptAllotment.seatId) ?? null : null}
        shift={receiptAllotment ? state.shifts.find((s) => s.id === receiptAllotment.shiftId) ?? null : null}
        libraryName={state.settings.libraryName}
        libraryAddress={state.settings.address}
        libraryPhone={state.settings.phone}
      />

      <AddStudentModal open={addStudentOpen} onClose={() => setAddStudentOpen(false)} />
    </div>
  );
}
