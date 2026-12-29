"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CalendarCheck,
  IndianRupee,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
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
import type { Allotment, Payment } from "@/types";
import { en } from "@/i18n/en";

function StudentProfileContent() {
  const params = useParams<{ id: string }>();
  const { state, todayISO, toggleAttendance, releaseSeat } = useLibraryStore();
  const [collectTarget, setCollectTarget] = useState<Allotment | null>(null);
  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const student = state.students.find((s) => s.id === params.id);
  if (!student) {
    return (
      <div className="space-y-4">
        <Link href="/students" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" />
          {en.students.backToList}
        </Link>
        <EmptyState title="Student not found" />
      </div>
    );
  }

  const allotments = state.allotments
    .filter((a) => a.studentId === student.id)
    .sort((a, b) => (a.endDate === null ? -1 : b.endDate === null ? 1 : b.startDate.localeCompare(a.startDate)));
  const payments = state.payments
    .filter((p) => p.studentId === student.id)
    .sort((a, b) => b.paidAt.localeCompare(a.paidAt));
  const attendance = state.attendance
    .filter((r) => r.studentId === student.id)
    .sort((a, b) => b.checkIn.localeCompare(a.checkIn));

  const presentNow = getPresentStudentIds(state.attendance).has(student.id);
  const activeAllotment = allotments.find((a) => a.endDate === null) ?? null;
  const activeSeat = activeAllotment ? state.seats.find((s) => s.id === activeAllotment.seatId) : null;
  const activeShift = activeAllotment ? state.shifts.find((s) => s.id === activeAllotment.shiftId) : null;
  const receiptAllotment = receiptPayment
    ? state.allotments.find((a) => a.id === receiptPayment.allotmentId) ?? null
    : null;

  return (
    <div className="space-y-5">
      <Link href="/students" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
        <ArrowLeft className="h-4 w-4" />
        {en.students.backToList}
      </Link>

      {/* Profile Header */}
      <div className="rounded-2xl border border-slate-300/80 border-t-4 border-t-indigo-600 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">{student.name}</h1>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ${
                  student.status === "active"
                    ? "bg-emerald-600 text-white"
                    : student.status === "waiting"
                      ? "bg-blue-600 text-white"
                      : "bg-slate-200 text-slate-800"
                }`}
              >
                {student.status}
              </span>
              {presentNow && (
                <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-medium text-white">
                  Inside now
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {student.exam} · Joined {formatShortDate(student.joinedOn)}
            </p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-slate-400" />
                {student.mobile}
              </span>
              {student.guardianMobile && (
                <span className="inline-flex items-center gap-1.5">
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
              {student.idProofLast4 && (
                <span className="inline-flex items-center gap-1.5 text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  ID ({student.idProofType?.replace("_", " ")}): XXXX-{student.idProofLast4}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Pencil className="h-4 w-4" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => toggleAttendance(student.id, "manual")}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
                presentNow
                  ? "border-amber-300 bg-amber-50 text-amber-900"
                  : "border-emerald-300 bg-emerald-50 text-emerald-800"
              }`}
            >
              <CalendarCheck className="h-4 w-4" />
              {presentNow ? "Check Out" : "Check In"}
            </button>
            {activeAllotment && (
              <>
                <button
                  type="button"
                  onClick={() => setCollectTarget(activeAllotment)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
                >
                  <IndianRupee className="h-4 w-4" />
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
                        getAllotmentBalanceDue(
                          activeAllotment,
                          state.payments,
                          todayISO,
                          state.settings.dueWarningDays
                        ) || Math.max(0, activeAllotment.feeAmount - activeAllotment.discount),
                      paidUntil: activeAllotment.paidUntil,
                      isOverdue: diffDaysISO(todayISO, activeAllotment.paidUntil) < 0,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/70"
                  >
                    <MessageCircle className="h-4 w-4" />
                    WhatsApp
                  </a>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* History Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Seat Allotments */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">{en.students.allotmentHistory}</h2>
          {allotments.length === 0 ? (
            <EmptyState title="No seat allotments yet" />
          ) : (
            <div className="space-y-2.5">
              {allotments.map((a) => {
                const seat = state.seats.find((s) => s.id === a.seatId);
                const shift = state.shifts.find((s) => s.id === a.shiftId);
                const bal = getAllotmentBalanceDue(a, state.payments, todayISO, state.settings.dueWarningDays);
                return (
                  <div key={a.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm dark:border-slate-700 dark:bg-slate-800/70">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        Seat {seat?.displayLabel} · {shift?.name}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          a.endDate === null ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300" : "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
                        }`}
                      >
                        {a.endDate === null ? "Active" : `Released ${formatShortDate(a.endDate)}`}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Started {formatShortDate(a.startDate)} · Paid until {formatShortDate(a.paidUntil)} · Balance{" "}
                      {formatINR(bal)}
                    </p>
                    {a.endDate === null && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Release Seat ${seat?.displayLabel}? History stays saved.`)) {
                            releaseSeat(a.id);
                          }
                        }}
                        className="mt-2 text-xs font-medium text-rose-700 hover:underline dark:text-rose-400"
                      >
                        Release seat
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Attendance Log */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">{en.students.attendanceLog}</h2>
          {attendance.length === 0 ? (
            <EmptyState title="No attendance records yet" />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {attendance.slice(0, 12).map((r) => (
                <div key={r.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <p className="font-medium text-slate-900 dark:text-white">In: {formatTimestampIST(r.checkIn)}</p>
                    <p className="text-slate-500 dark:text-slate-400">
                      {r.checkOut ? `Out: ${formatTimestampIST(r.checkOut)}` : "Still inside"}
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {r.source}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Payments */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">{en.students.paymentHistory}</h2>
        {payments.length === 0 ? (
          <EmptyState title="No payments recorded yet" />
        ) : (
          <div className="max-h-[340px] overflow-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead className="sticky top-0 border-b border-slate-200 bg-white text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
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
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 font-mono font-medium text-slate-900 dark:text-white">{p.receiptNo}</td>
                    <td className="py-2.5 text-slate-600 dark:text-slate-400">{formatTimestampIST(p.paidAt)}</td>
                    <td className="py-2.5 text-slate-600 dark:text-slate-400">
                      {formatShortDate(p.periodStart)} – {formatShortDate(p.periodEnd)}
                      {p.isPartial && (
                        <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                          Partial
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 uppercase text-slate-700 dark:text-slate-300">{p.mode}</td>
                    <td className="py-2.5 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {formatINR(p.amount)}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setReceiptPayment(p)}
                        className="font-medium text-indigo-700 hover:underline dark:text-indigo-400"
                      >
                        Receipt
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <EditStudentModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        student={student}
      />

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
          <div className="h-6 w-32 animate-pulse rounded-lg bg-slate-200" />
          <div className="h-36 animate-pulse rounded-2xl bg-slate-200/80" />
        </div>
      }
    >
      <StudentProfileContent />
    </Suspense>
  );
}
