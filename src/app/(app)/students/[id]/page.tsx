"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CalendarCheck,
  Grid3X3,
  IndianRupee,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Receipt,
  ShieldCheck,
} from "lucide-react";
import { useLibraryStore } from "@/lib/data/store";
import {
  buildWhatsAppReminderUrl,
  getAllotmentBalanceDue,
  getPresentStudentIds,
} from "@/lib/domain/rules";
import { diffDaysISO, formatINR, formatShortDate, formatTimestampIST } from "@/lib/format";
import { CollectFeeModal } from "@/components/modals/CollectFeeModal";
import { ReceiptModal } from "@/components/modals/ReceiptModal";
import { EditStudentModal } from "@/components/modals/EditStudentModal";
import { EmptyState } from "@/components/ui/primitives";
import { Pagination } from "@/components/ui/Pagination";
import type { Allotment, Payment } from "@/types";
import { en } from "@/i18n/en";

type ProfileTab = "overview" | "payments" | "attendance";

function StudentProfileContent() {
  const params = useParams<{ id: string }>();
  const { state, todayISO, toggleAttendance, releaseSeat } = useLibraryStore();

  const [tab, setTab] = useState<ProfileTab>("overview");
  const [seatPage, setSeatPage] = useState(1);
  const [payPage, setPayPage] = useState(1);
  const [attPage, setAttPage] = useState(1);

  const [collectTarget, setCollectTarget] = useState<Allotment | null>(null);
  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const student = state.students.find((s) => s.id === params.id);
  if (!student) {
    return (
      <div className="space-y-4">
        <Link
          href="/students"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          {en.students.backToList}
        </Link>
        <EmptyState title="Student not found" />
      </div>
    );
  }

  const allotments = state.allotments
    .filter((a) => a.studentId === student.id)
    .sort((a, b) =>
      a.endDate === null ? -1 : b.endDate === null ? 1 : b.startDate.localeCompare(a.startDate)
    );
  const pastAllotments = allotments.filter((a) => a.endDate !== null);

  const payments = state.payments
    .filter((p) => p.studentId === student.id)
    .sort((a, b) => b.paidAt.localeCompare(a.paidAt));
  const attendance = state.attendance
    .filter((r) => r.studentId === student.id)
    .sort((a, b) => b.checkIn.localeCompare(a.checkIn));

  const presentNow = getPresentStudentIds(state.attendance).has(student.id);
  const activeAllotment = allotments.find((a) => a.endDate === null) ?? null;
  const activeSeat = activeAllotment
    ? state.seats.find((s) => s.id === activeAllotment.seatId)
    : null;
  const activeShift = activeAllotment
    ? state.shifts.find((s) => s.id === activeAllotment.shiftId)
    : null;
  const activeBalance = activeAllotment
    ? getAllotmentBalanceDue(
        activeAllotment,
        state.payments,
        todayISO,
        state.settings.dueWarningDays
      )
    : 0;
  const daysLeft = activeAllotment ? diffDaysISO(todayISO, activeAllotment.paidUntil) : null;
  const totalPaidLifetime = payments.reduce((sum, p) => sum + p.amount, 0);

  const receiptAllotment = receiptPayment
    ? state.allotments.find((a) => a.id === receiptPayment.allotmentId) ?? null
    : null;

  const SEAT_PAGE_SIZE = 5;
  const LIST_PAGE_SIZE = 10;
  const safeSeatPage = Math.min(seatPage, Math.max(1, Math.ceil(pastAllotments.length / SEAT_PAGE_SIZE)));
  const pagedPastAllotments = pastAllotments.slice(
    (safeSeatPage - 1) * SEAT_PAGE_SIZE,
    safeSeatPage * SEAT_PAGE_SIZE
  );
  const safePayPage = Math.min(payPage, Math.max(1, Math.ceil(payments.length / LIST_PAGE_SIZE)));
  const pagedPayments = payments.slice((safePayPage - 1) * LIST_PAGE_SIZE, safePayPage * LIST_PAGE_SIZE);
  const safeAttPage = Math.min(attPage, Math.max(1, Math.ceil(attendance.length / LIST_PAGE_SIZE)));
  const pagedAttendance = attendance.slice(
    (safeAttPage - 1) * LIST_PAGE_SIZE,
    safeAttPage * LIST_PAGE_SIZE
  );

  return (
    <div className="space-y-4">
      <Link
        href="/students"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        {en.students.backToList}
      </Link>

      {/* Compact Profile Header */}
      <div className="rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl dark:text-white">
                {student.name}
              </h1>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                  student.status === "active"
                    ? "bg-emerald-600 text-white"
                    : student.status === "waiting"
                      ? "bg-blue-600 text-white"
                      : "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200"
                }`}
              >
                {student.status}
              </span>
              {presentNow && (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  Inside now
                </span>
              )}
            </div>
            <p className="mt-1 text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
              {student.exam} · Joined {formatShortDate(student.joinedOn)}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Phone className="h-3.5 w-3.5 text-slate-400" />
                {student.mobile}
              </span>
              {student.guardianMobile && (
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  Guardian: {student.guardianMobile}
                </span>
              )}
              {student.address && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {student.address}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => toggleAttendance(student.id, "manual")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                presentNow
                  ? "border-amber-400 bg-amber-100 text-amber-950 hover:bg-amber-200 dark:border-amber-600 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-900/70"
                  : "border-emerald-400 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/70"
              }`}
            >
              <CalendarCheck className="h-3.5 w-3.5" />
              {presentNow ? "Check Out" : "Check In"}
            </button>
            {activeAllotment && (
              <>
                <button
                  type="button"
                  onClick={() => setCollectTarget(activeAllotment)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-indigo-500"
                >
                  <IndianRupee className="h-3.5 w-3.5" />
                  Collect Fee
                </button>
                {activeSeat && activeShift && (
                  <a
                    href={buildWhatsAppReminderUrl({
                      studentName: student.name,
                      mobile: student.mobile,
                      libraryName: state.settings.libraryName,
                      seatLabel: activeSeat.displayLabel,
                      shiftName: activeShift.name,
                      amount:
                        activeBalance || Math.max(0, activeAllotment.feeAmount - activeAllotment.discount),
                      paidUntil: activeAllotment.paidUntil,
                      isOverdue: (daysLeft ?? 0) < 0,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/70"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp
                  </a>
                )}
              </>
            )}
          </div>
        </div>

        {/* 4-Chip Instant Summary Strip (no scrolling needed to inspect key facts!) */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-4 sm:grid-cols-4 dark:border-slate-800">
          <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/70">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Current Seat
            </p>
            <p className="mt-0.5 text-sm font-bold text-slate-950 dark:text-white">
              {activeSeat ? `Seat ${activeSeat.displayLabel} (Row ${activeSeat.row})` : "No active seat"}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/70">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Fee Status
            </p>
            <p
              className={`mt-0.5 text-sm font-bold tabular-nums ${
                !activeAllotment
                  ? "text-slate-600 dark:text-slate-300"
                  : (daysLeft ?? 0) < 0
                    ? "text-rose-600 dark:text-rose-400"
                    : (daysLeft ?? 0) <= state.settings.dueWarningDays
                      ? "text-amber-700 dark:text-amber-400"
                      : "text-emerald-700 dark:text-emerald-400"
              }`}
            >
              {!activeAllotment
                ? "—"
                : (daysLeft ?? 0) < 0
                  ? `${formatINR(activeBalance)} overdue`
                  : `Until ${formatShortDate(activeAllotment.paidUntil)}`}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/70">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Total Paid
            </p>
            <p className="mt-0.5 text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatINR(totalPaidLifetime)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/70">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Visits Logged
            </p>
            <p className="mt-0.5 text-sm font-bold tabular-nums text-slate-950 dark:text-white">
              {attendance.length}
            </p>
          </div>
        </div>
      </div>

      {/* Clean 3-Tab Switcher (Eliminates vertical scroll clutter!) */}
      <div className="grid w-full grid-cols-3 rounded-xl border border-slate-200 bg-white p-1 shadow-xs sm:inline-flex sm:w-auto dark:border-slate-800 dark:bg-slate-900">
        {(
          [
            ["overview", "Seat & Info"],
            ["payments", `Payments (${payments.length})`],
            ["attendance", `Attendance (${attendance.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-lg px-2.5 py-2 text-center text-xs font-bold transition sm:px-4 ${
              tab === key
                ? "bg-slate-950 text-white dark:bg-indigo-600"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: Overview & Seat History */}
      {tab === "overview" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
              <Grid3X3 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Active Seat
            </h2>
            {activeAllotment && activeSeat ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/70">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-bold text-slate-950 dark:text-white">
                    Seat {activeSeat.displayLabel} · Row {activeSeat.row}
                  </span>
                  <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                    Active
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {activeShift?.name} · Started {formatShortDate(activeAllotment.startDate)}
                </p>
                <p className="mt-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                  Paid until{" "}
                  <strong className="text-slate-950 dark:text-white">
                    {formatShortDate(activeAllotment.paidUntil)}
                  </strong>{" "}
                  · Balance due:{" "}
                  <strong
                    className={
                      activeBalance > 0
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-emerald-700 dark:text-emerald-400"
                    }
                  >
                    {formatINR(activeBalance)}
                  </strong>
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    href={`/map?focus=${activeSeat.displayLabel}`}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    View on Map
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        window.confirm(`Release Seat ${activeSeat.displayLabel}? History stays saved.`)
                      ) {
                        releaseSeat(activeAllotment.id);
                      }
                    }}
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                  >
                    Release Seat
                  </button>
                </div>
              </div>
            ) : (
              <EmptyState title="No active seat assigned" description="Assign a free seat from the Seat Map." />
            )}

            {/* Personal Details */}
            <dl className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">ID Proof</dt>
                <dd className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white">
                  {student.idProofLast4 ? (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      {student.idProofType?.replace("_", " ")} · XXXX-{student.idProofLast4}
                    </>
                  ) : (
                    "Not provided"
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Notes</dt>
                <dd className="max-w-[65%] text-right font-medium text-slate-800 dark:text-slate-200">
                  {student.notes || "—"}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
              Past Seat History ({pastAllotments.length})
            </h2>
            {pastAllotments.length === 0 ? (
              <EmptyState title="No past seats" description="Released seats will appear here cleanly." />
            ) : (
              <>
                <div className="space-y-2">
                  {pagedPastAllotments.map((a) => {
                    const seat = state.seats.find((s) => s.id === a.seatId);
                    const shift = state.shifts.find((s) => s.id === a.shiftId);
                    return (
                      <div
                        key={a.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-700 dark:bg-slate-800/70"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 dark:text-white">
                            Seat {seat?.displayLabel} · {shift?.name}
                          </span>
                          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                            Released {formatShortDate(a.endDate!)}
                          </span>
                        </div>
                        <p className="mt-1 text-slate-500 dark:text-slate-400">
                          {formatShortDate(a.startDate)} – {formatShortDate(a.endDate!)} · Paid until{" "}
                          {formatShortDate(a.paidUntil)}
                        </p>
                      </div>
                    );
                  })}
                </div>
                <Pagination
                  page={safeSeatPage}
                  totalItems={pastAllotments.length}
                  pageSize={SEAT_PAGE_SIZE}
                  onPageChange={setSeatPage}
                />
              </>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: Paginated Payment History */}
      {tab === "payments" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {en.students.paymentHistory}
            </h2>
            <span className="text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              Total: {formatINR(totalPaidLifetime)}
            </span>
          </div>

          {payments.length === 0 ? (
            <EmptyState title="No payments recorded yet" />
          ) : (
            <>
              {/* Mobile cards */}
              <div className="space-y-2 md:hidden">
                {pagedPayments.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                        {p.receiptNo} · {p.mode.toUpperCase()}
                      </span>
                      <span className="text-sm font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {formatINR(p.amount)}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>
                        {formatShortDate(p.periodStart)} – {formatShortDate(p.periodEnd)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setReceiptPayment(p)}
                        className="inline-flex items-center gap-1 font-bold text-indigo-600 dark:text-indigo-400"
                      >
                        <Receipt className="h-3.5 w-3.5" /> Receipt
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <tr>
                      <th className="py-2">Receipt</th>
                      <th className="py-2">Date</th>
                      <th className="py-2">Period</th>
                      <th className="py-2">Mode</th>
                      <th className="py-2 text-right">Amount</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {pagedPayments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 font-mono font-semibold text-slate-900 dark:text-white">
                          {p.receiptNo}
                        </td>
                        <td className="py-2.5 text-slate-600 dark:text-slate-400">
                          {formatTimestampIST(p.paidAt)}
                        </td>
                        <td className="py-2.5 text-slate-600 dark:text-slate-400">
                          {formatShortDate(p.periodStart)} – {formatShortDate(p.periodEnd)}
                          {p.isPartial && (
                            <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                              Partial
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 font-semibold uppercase text-slate-700 dark:text-slate-300">
                          {p.mode}
                        </td>
                        <td className="py-2.5 text-right font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                          {formatINR(p.amount)}
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => setReceiptPayment(p)}
                            className="font-semibold text-indigo-700 hover:underline dark:text-indigo-400"
                          >
                            Receipt
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={safePayPage}
                totalItems={payments.length}
                pageSize={LIST_PAGE_SIZE}
                onPageChange={setPayPage}
              />
            </>
          )}
        </section>
      )}

      {/* TAB 3: Paginated Attendance Log */}
      {tab === "attendance" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
            {en.students.attendanceLog} ({attendance.length})
          </h2>
          {attendance.length === 0 ? (
            <EmptyState title="No attendance records yet" />
          ) : (
            <>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {pagedAttendance.map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">
                        In: {formatTimestampIST(r.checkIn)}
                      </p>
                      <p className="text-slate-500 dark:text-slate-400">
                        {r.checkOut ? `Out: ${formatTimestampIST(r.checkOut)}` : "Still inside"} ·{" "}
                        {r.markedBy}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {r.source}
                    </span>
                  </div>
                ))}
              </div>
              <Pagination
                page={safeAttPage}
                totalItems={attendance.length}
                pageSize={LIST_PAGE_SIZE}
                onPageChange={setAttPage}
              />
            </>
          )}
        </section>
      )}

      <EditStudentModal open={editOpen} onClose={() => setEditOpen(false)} student={student} />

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
        student={student}
        seat={receiptAllotment ? state.seats.find((s) => s.id === receiptAllotment.seatId) ?? null : null}
        shift={receiptAllotment ? state.shifts.find((s) => s.id === receiptAllotment.shiftId) ?? null : null}
        libraryName={state.settings.libraryName}
        libraryAddress={state.settings.address}
        libraryPhone={state.settings.phone}
      />
    </div>
  );
}

export default function StudentProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-6 w-32 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
          <div className="h-36 animate-pulse rounded-2xl bg-slate-200/80 dark:bg-slate-800/70" />
        </div>
      }
    >
      <StudentProfileContent />
    </Suspense>
  );
}
