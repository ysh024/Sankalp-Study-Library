"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  IndianRupee,
  MessageCircle,
  Receipt,
  Search,
  Send,
} from "lucide-react";
import { useLibraryStore } from "@/lib/data/store";
import { buildWhatsAppReminderUrl, getAllotmentBalanceDue } from "@/lib/domain/rules";
import { addDaysISO, diffDaysISO, formatDayMonth, formatINR, formatShortDate, formatTimestampIST } from "@/lib/format";
import { EmptyState, Modal, StatCard } from "@/components/ui/primitives";
import { Pagination } from "@/components/ui/Pagination";
import { CollectFeeModal } from "@/components/modals/CollectFeeModal";
import { ReceiptModal } from "@/components/modals/ReceiptModal";
import type { Allotment, Payment } from "@/types";
import { en } from "@/i18n/en";

export default function FeesPage() {
  const { state, todayISO } = useLibraryStore();
  const [tab, setTab] = useState<"overdue" | "due" | "payments">("overdue");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [collectTarget, setCollectTarget] = useState<Allotment | null>(null);
  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);
  const [remindedIds, setRemindedIds] = useState<string[]>([]);
  const [queueOpen, setQueueOpen] = useState(false);

  const isOwner = state.role === "owner";
  const seatById = useMemo(() => new Map(state.seats.map((s) => [s.id, s])), [state.seats]);
  const shiftById = useMemo(() => new Map(state.shifts.map((s) => [s.id, s])), [state.shifts]);
  const studentById = useMemo(() => new Map(state.students.map((s) => [s.id, s])), [state.students]);

  const q = search.trim().toLowerCase();

  const dueRows = useMemo(() => {
    return state.allotments
      .filter((a) => a.endDate === null)
      .map((allotment) => ({
        allotment,
        student: studentById.get(allotment.studentId),
        seat: seatById.get(allotment.seatId),
        shift: shiftById.get(allotment.shiftId),
        daysLeft: diffDaysISO(todayISO, allotment.paidUntil),
        balance: getAllotmentBalanceDue(
          allotment,
          state.payments,
          todayISO,
          state.settings.dueWarningDays
        ),
      }))
      .filter((r) => r.student && r.seat && r.shift)
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [state, todayISO, studentById, seatById, shiftById]);

  const overdueList = dueRows.filter((r) => r.daysLeft < 0);
  const dueSoonList = dueRows.filter(
    (r) => r.daysLeft >= 0 && r.daysLeft <= state.settings.dueWarningDays
  );

  const collectedToday = useMemo(
    () =>
      state.payments
        .filter((p) => p.paidAt.slice(0, 10) === todayISO)
        .reduce((s, p) => s + p.amount, 0),
    [state.payments, todayISO]
  );
  const overdueTotal = overdueList.reduce((s, r) => s + r.balance, 0);
  const dueSoonTotal = dueSoonList.reduce((s, r) => s + r.balance, 0);

  const reminderQueue = [...overdueList, ...dueSoonList].filter(
    (r) => !remindedIds.includes(r.allotment.id)
  );
  const currentQueueItem = reminderQueue[0] ?? null;

  const activeList = (tab === "overdue" ? overdueList : dueSoonList).filter((r) => {
    if (!q) return true;
    return (
      r.student!.name.toLowerCase().includes(q) ||
      r.student!.mobile.includes(q) ||
      r.seat!.displayLabel.toLowerCase().includes(q)
    );
  });

  const filteredPayments = state.payments
    .filter((p) => {
      if (!q) return true;
      const stu = studentById.get(p.studentId);
      return (
        p.receiptNo.toLowerCase().includes(q) ||
        (stu?.name.toLowerCase().includes(q) ?? false) ||
        p.mode.includes(q)
      );
    })
    .sort((a, b) => b.paidAt.localeCompare(a.paidAt));

  const PAGE_SIZE = 20;
  const totalPayPages = Math.max(1, Math.ceil(filteredPayments.length / PAGE_SIZE));
  const safePayPage = Math.min(page, totalPayPages);
  const pagedPayments = filteredPayments.slice((safePayPage - 1) * PAGE_SIZE, safePayPage * PAGE_SIZE);

  const totalDuePages = Math.max(1, Math.ceil(activeList.length / PAGE_SIZE));
  const safeDuePage = Math.min(page, totalDuePages);
  const pagedDueList = activeList.slice((safeDuePage - 1) * PAGE_SIZE, safeDuePage * PAGE_SIZE);

  const receiptAllotment = receiptPayment
    ? state.allotments.find((a) => a.id === receiptPayment.allotmentId) ?? null
    : null;

  const markReminded = (allotmentId: string) => {
    setRemindedIds((prev) => (prev.includes(allotmentId) ? prev : [...prev, allotmentId]));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white">
            {en.fees.title}
          </h1>
          <p className="mt-0.5 text-sm font-medium text-slate-600 dark:text-slate-400">
            {en.fees.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setQueueOpen(true)}
          disabled={reminderQueue.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          Reminder Queue ({reminderQueue.length})
        </button>
      </div>

      {/* Daily Collection & Pending Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-3.5">
        <StatCard
          label="Collected Today"
          value={formatINR(collectedToday)}
          subtext="Cash + UPI today"
          icon={IndianRupee}
          tone="emerald"
          masked={!isOwner}
        />
        <StatCard
          label="Total Overdue"
          value={formatINR(overdueTotal)}
          subtext={`${overdueList.length} overdue`}
          icon={Clock}
          tone="rose"
          masked={!isOwner}
        />
        <div className="col-span-2 sm:col-span-1">
          <StatCard
            label={`Due Next ${state.settings.dueWarningDays}d`}
            value={formatINR(dueSoonTotal)}
            subtext={`${dueSoonList.length} upcoming renewals`}
            icon={CheckCircle2}
            tone="amber"
            masked={!isOwner}
          />
        </div>
      </div>

      {/* 14-Day Upcoming Fee Renewal Calendar Strip */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
            Next 14 Days · Fee Renewals
          </h2>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Spots upcoming collection days
          </span>
        </div>
        <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-14">
          {Array.from({ length: 14 }).map((_, i) => {
            const iso = addDaysISO(todayISO, i);
            const dueCount = dueRows.filter((r) => r.allotment.paidUntil === iso).length;
            const isToday = i === 0;
            return (
              <div
                key={iso}
                className={`flex flex-col items-center justify-center rounded-xl border py-2 text-center ${
                  dueCount > 0
                    ? "border-amber-400 bg-amber-50 dark:border-amber-600 dark:bg-amber-950/50"
                    : isToday
                      ? "border-indigo-500 bg-indigo-50 dark:border-indigo-500 dark:bg-indigo-950/50"
                      : "border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40"
                }`}
              >
                <span className="text-[9px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                  {isToday ? "Today" : formatDayMonth(iso).split(" ")[1]}
                </span>
                <span className="text-xs font-extrabold tabular-nums text-slate-950 dark:text-white">
                  {formatDayMonth(iso).split(" ")[0]}
                </span>
                <span
                  className={`mt-1 h-1.5 w-1.5 rounded-full ${
                    dueCount > 0 ? "bg-amber-500" : "bg-transparent"
                  }`}
                  title={dueCount > 0 ? `${dueCount} renewal(s) due` : undefined}
                />
                {dueCount > 0 && (
                  <span className="mt-0.5 text-[9px] font-bold text-amber-800 dark:text-amber-300">
                    {dueCount}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Tabs + Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid w-full grid-cols-3 rounded-xl border-2 border-slate-300 bg-white p-1 sm:inline-flex sm:w-auto dark:border-slate-700 dark:bg-slate-900">
          {(
            [
              ["overdue", en.fees.tabs.overdue, overdueList.length],
              ["due", en.fees.tabs.dueSoon, dueSoonList.length],
              ["payments", "Payments", state.payments.length],
            ] as const
          ).map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setTab(key);
                setPage(1);
              }}
              className={`rounded-lg px-2 py-1.5 text-center text-[11px] font-bold transition sm:px-3.5 sm:text-xs ${
                tab === key
                  ? "bg-slate-950 text-white dark:bg-indigo-600"
                  : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              {label} <span className="ml-0.5 opacity-75 tabular-nums">{count}</span>
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search student, seat, or receipt..."
            className="w-full rounded-xl border-2 border-slate-300 bg-white py-2 pl-9 pr-3 text-sm font-medium text-slate-950 placeholder:text-slate-500 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-400"
          />
        </div>
      </div>

      {tab === "payments" ? (
        filteredPayments.length === 0 ? (
          <EmptyState title={en.fees.noPayments} />
        ) : (
          <>
            {/* Mobile Payment Cards (< md) */}
            <div className="space-y-2.5 md:hidden">
              {pagedPayments.map((p) => {
                const stu = studentById.get(p.studentId);
                return (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          {p.receiptNo} · {p.mode.toUpperCase()}
                        </p>
                        {stu ? (
                          <Link
                            href={`/students/${stu.id}`}
                            className="mt-0.5 block truncate text-sm font-bold text-slate-950 hover:text-indigo-600 dark:text-white"
                          >
                            {stu.name}
                          </Link>
                        ) : (
                          <span className="text-sm font-bold text-slate-900 dark:text-white">—</span>
                        )}
                      </div>
                      <span className="shrink-0 text-sm font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {formatINR(p.amount)}
                      </span>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <span className="truncate">
                        {formatShortDate(p.periodStart)} – {formatShortDate(p.periodEnd)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setReceiptPayment(p)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Receipt className="h-3.5 w-3.5" /> Receipt
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden min-h-[420px] overflow-hidden rounded-2xl border border-slate-300/80 bg-white shadow-sm md:block dark:border-slate-700 dark:bg-slate-900">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] table-fixed text-left text-sm">
                <thead className="border-b-2 border-slate-200 bg-slate-950 text-xs font-bold uppercase tracking-wide text-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3">Receipt</th>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Period</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pagedPayments.map((p) => {
                    const stu = studentById.get(p.studentId);
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/60">
                        <td className="px-4 py-3 font-mono text-xs font-bold text-slate-900 dark:text-white">
                          {p.receiptNo}
                        </td>
                        <td className="px-4 py-3">
                          {stu ? (
                            <Link
                              href={`/students/${stu.id}`}
                              className="font-semibold text-slate-900 hover:text-indigo-700 dark:text-white dark:hover:text-indigo-400"
                            >
                              {stu.name}
                            </Link>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                          {formatTimestampIST(p.paidAt)}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                          {formatShortDate(p.periodStart)} – {formatShortDate(p.periodEnd)}
                          {p.isPartial && (
                            <span className="ml-1.5 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                              Partial
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs font-bold uppercase text-slate-700 dark:text-slate-300">
                          {p.mode}
                        </td>
                        <td className="px-4 py-3 text-right font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
                          {formatINR(p.amount)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setReceiptPayment(p)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                            View
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  </tbody>
                </table>
              </div>
            </div>
            <Pagination
              page={safePayPage}
              totalItems={filteredPayments.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </>
        )
      ) : activeList.length === 0 ? (
        <EmptyState title={en.fees.noPending} />
      ) : (
        <div className="space-y-2.5">
          {pagedDueList.map(({ allotment, student, seat, shift, daysLeft, balance }) => {
            if (!student || !seat || !shift) return null;
            const isOverdue = daysLeft < 0;
            const reminded = remindedIds.includes(allotment.id);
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
                className={`flex flex-col gap-3 rounded-2xl border border-slate-300/80 border-l-4 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between dark:border-slate-700 dark:bg-slate-900 ${
                  isOverdue ? "border-l-rose-600" : "border-l-amber-500"
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/students/${student.id}`}
                      className="text-sm font-bold text-slate-950 hover:text-indigo-700 dark:text-white dark:hover:text-indigo-400"
                    >
                      {student.name}
                    </Link>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      Seat {seat.displayLabel}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                        isOverdue ? "bg-rose-600 text-white" : "bg-amber-400 text-slate-950"
                      }`}
                    >
                      {isOverdue
                        ? `${Math.abs(daysLeft)}d overdue`
                        : daysLeft === 0
                          ? "Due today"
                          : `Due in ${daysLeft}d`}
                    </span>
                    {reminded && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" /> Reminded
                      </span>
                    )}
                    {allotment.pendingPeriodStart && (
                      <span className="rounded-full bg-blue-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                        Partial paid
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                    {student.mobile} · Paid until {formatShortDate(allotment.paidUntil)} · Balance{" "}
                    <span className="font-extrabold tabular-nums text-slate-950 dark:text-white">
                      {formatINR(balance)}
                    </span>
                  </p>
                </div>
                <div className="grid shrink-0 grid-cols-2 items-center gap-2 sm:flex">
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => markReminded(allotment.id)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-emerald-600 bg-white px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-50 dark:bg-slate-950 dark:text-emerald-400 dark:hover:bg-emerald-950/60"
                  >
                    <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                    {en.fees.whatsappRemind}
                  </a>
                  <button
                    type="button"
                    onClick={() => setCollectTarget(allotment)}
                    className="rounded-xl bg-slate-950 px-3.5 py-2 text-center text-xs font-bold text-white hover:bg-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                  >
                    {en.fees.collectFee}
                  </button>
                </div>
              </div>
            );
          })}
          <Pagination
            page={safeDuePage}
            totalItems={activeList.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* WhatsApp Reminder Queue Modal */}
      <Modal
        open={queueOpen}
        onClose={() => setQueueOpen(false)}
        title="WhatsApp Reminder Queue"
        subtitle={`${reminderQueue.length} remaining · ${remindedIds.length} sent this session`}
        maxWidth="max-w-md"
      >
        {currentQueueItem && currentQueueItem.student && currentQueueItem.seat && currentQueueItem.shift ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
              <div className="flex items-center justify-between gap-2">
                <p className="text-base font-extrabold text-slate-950 dark:text-white">
                  {currentQueueItem.student.name}
                </p>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                    currentQueueItem.daysLeft < 0
                      ? "bg-rose-600 text-white"
                      : "bg-amber-400 text-slate-950"
                  }`}
                >
                  {currentQueueItem.daysLeft < 0
                    ? `${Math.abs(currentQueueItem.daysLeft)}d overdue`
                    : `Due in ${currentQueueItem.daysLeft}d`}
                </span>
              </div>
              <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                Seat {currentQueueItem.seat.displayLabel} · {currentQueueItem.shift.name} ·{" "}
                {currentQueueItem.student.mobile}
              </p>
              <p className="mt-2 text-lg font-extrabold tabular-nums text-slate-950 dark:text-white">
                Balance: {formatINR(currentQueueItem.balance)}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <a
                href={buildWhatsAppReminderUrl({
                  studentName: currentQueueItem.student.name,
                  mobile: currentQueueItem.student.mobile,
                  libraryName: state.settings.libraryName,
                  seatLabel: currentQueueItem.seat.displayLabel,
                  shiftName: currentQueueItem.shift.name,
                  amount: currentQueueItem.balance,
                  paidUntil: currentQueueItem.allotment.paidUntil,
                  isOverdue: currentQueueItem.daysLeft < 0,
                })}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => markReminded(currentQueueItem.allotment.id)}
                className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" />
                Open WhatsApp &amp; Next
              </a>
              <button
                type="button"
                onClick={() => markReminded(currentQueueItem.allotment.id)}
                className="rounded-xl border border-slate-300 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Skip / Mark Done
              </button>
            </div>
          </div>
        ) : (
          <div className="py-6 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
            <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
              All reminders cleared!
            </p>
            <button
              type="button"
              onClick={() => {
                setRemindedIds([]);
                setQueueOpen(false);
              }}
              className="mt-4 rounded-xl bg-slate-950 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-600"
            >
              Done
            </button>
          </div>
        )}
      </Modal>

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
        student={receiptPayment ? studentById.get(receiptPayment.studentId) ?? null : null}
        seat={receiptAllotment ? seatById.get(receiptAllotment.seatId) ?? null : null}
        shift={receiptAllotment ? shiftById.get(receiptAllotment.shiftId) ?? null : null}
        libraryName={state.settings.libraryName}
        libraryAddress={state.settings.address}
        libraryPhone={state.settings.phone}
      />
    </div>
  );
}
