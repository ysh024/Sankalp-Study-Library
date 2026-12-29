"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Clock, MessageCircle, Search, Trash2, Upload, UserPlus } from "lucide-react";
import { useLibraryStore } from "@/lib/data/store";
import { buildWhatsAppReminderUrl, getAllotmentBalanceDue } from "@/lib/domain/rules";
import { diffDaysISO, formatINR, formatShortDate } from "@/lib/format";
import { EmptyState } from "@/components/ui/primitives";
import { Pagination } from "@/components/ui/Pagination";
import { AddStudentModal } from "@/components/modals/AddStudentModal";
import { ImportStudentsModal } from "@/components/modals/ImportStudentsModal";
import type { Allotment } from "@/types";
import { en } from "@/i18n/en";

export default function StudentsPage() {
  const { state, todayISO, removeFromWaitingList } = useLibraryStore();
  const [tab, setTab] = useState<"active" | "waiting" | "inactive">("active");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const seatById = useMemo(() => new Map(state.seats.map((s) => [s.id, s])), [state.seats]);
  const shiftById = useMemo(() => new Map(state.shifts.map((s) => [s.id, s])), [state.shifts]);

  const activeAllotmentsByStudent = useMemo(() => {
    const map = new Map<string, Allotment[]>();
    for (const a of state.allotments) {
      if (a.endDate !== null) continue;
      const list = map.get(a.studentId) ?? [];
      list.push(a);
      map.set(a.studentId, list);
    }
    return map;
  }, [state.allotments]);

  const q = search.trim().toLowerCase();

  const filteredStudents = useMemo(() => {
    return state.students.filter((stu) => {
      if (tab === "active" && stu.status !== "active") return false;
      if (tab === "inactive" && stu.status !== "inactive") return false;
      if (tab === "waiting") return false;
      if (!q) return true;
      const alots = activeAllotmentsByStudent.get(stu.id) ?? [];
      const seatMatches = alots.some((a) => {
        const seat = seatById.get(a.seatId);
        return seat && (seat.displayLabel.toLowerCase().includes(q) || String(seat.number) === q);
      });
      return (
        stu.name.toLowerCase().includes(q) ||
        stu.mobile.includes(q) ||
        stu.exam.toLowerCase().includes(q) ||
        seatMatches
      );
    });
  }, [state.students, tab, q, activeAllotmentsByStudent, seatById]);

  const waitingEntries = useMemo(() => {
    return state.waitingList
      .filter((w) => w.status === "waiting")
      .map((w) => ({
        entry: w,
        student: state.students.find((s) => s.id === w.studentId),
        shift: shiftById.get(w.shiftId),
      }))
      .filter((x) => {
        if (!x.student) return false;
        if (!q) return true;
        return (
          x.student.name.toLowerCase().includes(q) ||
          x.student.mobile.includes(q) ||
          x.student.exam.toLowerCase().includes(q)
        );
      });
  }, [state.waitingList, state.students, shiftById, q]);

  const counts = {
    active: state.students.filter((s) => s.status === "active").length,
    waiting: state.waitingList.filter((w) => w.status === "waiting").length,
    inactive: state.students.filter((s) => s.status === "inactive").length,
  };

  const PAGE_SIZE = 20;
  const totalStudentPages = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));
  const safePage = Math.min(page, totalStudentPages);
  const pagedStudents = filteredStudents.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{en.students.title}</h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{en.students.subtitle}</p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Upload className="h-4 w-4" />
            Import Excel
          </button>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            <UserPlus className="h-4 w-4" />
            {tab === "waiting" ? en.students.addToWaitingList : en.students.addStudent}
          </button>
        </div>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid w-full grid-cols-3 rounded-xl border-2 border-slate-300 bg-white p-1 sm:inline-flex sm:w-auto dark:border-slate-700 dark:bg-slate-900">
          {(
            [
              ["active", en.students.tabs.active, counts.active],
              ["waiting", en.students.tabs.waiting, counts.waiting],
              ["inactive", en.students.tabs.inactive, counts.inactive],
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
              {key === "inactive" ? "Past" : key === "waiting" ? "Waiting" : label}{" "}
              <span className="ml-0.5 opacity-75 tabular-nums">{count}</span>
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
            placeholder={en.students.searchPlaceholder}
            className="w-full rounded-xl border-2 border-slate-300 bg-white py-2 pl-9 pr-3 text-sm font-medium text-slate-950 placeholder:text-slate-500 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-400"
          />
        </div>
      </div>

      {tab === "waiting" ? (
        waitingEntries.length === 0 ? (
          <EmptyState title="Waiting list is empty" description="Add interested students to match them automatically when a seat frees up." />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {waitingEntries.map(({ entry, student, shift }) =>
              student ? (
                <div
                  key={entry.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/students/${student.id}`}
                          className="text-sm font-semibold text-slate-900 hover:text-indigo-700 dark:text-white dark:hover:text-indigo-400"
                        >
                          {student.name}
                        </Link>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {student.mobile} · {student.exam}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-medium text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                        <Clock className="h-3 w-3" />
                        {shift?.name ?? "Timing"}
                      </span>
                    </div>
                    {entry.notes && (
                      <p className="mt-2 rounded-lg bg-slate-50 px-3 py-1.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {entry.notes}
                      </p>
                    )}
                    <p className="mt-2 text-[11px] text-slate-400">
                      Added {formatShortDate(entry.addedAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 border-t border-slate-100 pt-3">
                    <Link
                      href={`/map?shift=${entry.shiftId}`}
                      className="flex-1 rounded-lg bg-slate-900 py-1.5 text-center text-xs font-medium text-white hover:bg-slate-800"
                    >
                      Find Free Seat
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeFromWaitingList(entry.id, "cancelled")}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                      aria-label="Remove from waiting list"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ) : null
            )}
          </div>
        )
      ) : filteredStudents.length === 0 ? (
        <EmptyState title={en.students.noStudents} />
      ) : (
        <>
          {/* Mobile Student Cards (< md) — zero horizontal scroll! */}
          <div className="space-y-2.5 md:hidden">
            {pagedStudents.map((stu) => {
              const alots = activeAllotmentsByStudent.get(stu.id) ?? [];
              const primary = alots[0];
              const primarySeat = primary ? seatById.get(primary.seatId) : null;
              const primaryShift = primary ? shiftById.get(primary.shiftId) : null;
              const daysLeft = primary ? diffDaysISO(todayISO, primary.paidUntil) : null;
              const balance = primary
                ? getAllotmentBalanceDue(primary, state.payments, todayISO, state.settings.dueWarningDays)
                : 0;
              return (
                <div
                  key={stu.id}
                  className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/students/${stu.id}`}
                        className="block truncate text-sm font-bold text-slate-950 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400"
                      >
                        {stu.name}
                      </Link>
                      <p className="mt-0.5 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {stu.mobile} · {stu.exam}
                      </p>
                    </div>
                    {primarySeat && (
                      <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                        Seat {primarySeat.displayLabel}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                    {primary && daysLeft !== null ? (
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          daysLeft < 0
                            ? "bg-rose-600 text-white"
                            : daysLeft <= state.settings.dueWarningDays
                              ? "bg-amber-400 text-slate-950"
                              : "bg-emerald-600 text-white"
                        }`}
                      >
                        {daysLeft < 0
                          ? `Overdue (${formatINR(balance)})`
                          : daysLeft <= state.settings.dueWarningDays
                            ? `Due in ${daysLeft}d`
                            : `Paid · ${formatShortDate(primary.paidUntil)}`}
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">No active seat</span>
                    )}
                    <div className="inline-flex items-center gap-1.5">
                      {primary && primarySeat && primaryShift && daysLeft !== null && daysLeft <= state.settings.dueWarningDays && (
                        <a
                          href={buildWhatsAppReminderUrl({
                            studentName: stu.name,
                            mobile: stu.mobile,
                            libraryName: state.settings.libraryName,
                            seatLabel: primarySeat.displayLabel,
                            shiftName: primaryShift.name,
                            amount: balance,
                            paidUntil: primary.paidUntil,
                            isOverdue: daysLeft < 0,
                          })}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          title="Send WhatsApp reminder"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                        </a>
                      )}
                      <Link
                        href={`/students/${stu.id}`}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        Profile
                      </Link>
                    </div>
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
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Mobile</th>
                    <th className="px-4 py-3">Preparing For</th>
                    <th className="px-4 py-3">Seat</th>
                    <th className="px-4 py-3">Fee Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pagedStudents.map((stu) => {
                    const alots = activeAllotmentsByStudent.get(stu.id) ?? [];
                    const primary = alots[0];
                    const primarySeat = primary ? seatById.get(primary.seatId) : null;
                    const primaryShift = primary ? shiftById.get(primary.shiftId) : null;
                    const daysLeft = primary ? diffDaysISO(todayISO, primary.paidUntil) : null;
                    const balance = primary
                      ? getAllotmentBalanceDue(primary, state.payments, todayISO, state.settings.dueWarningDays)
                      : 0;
                    return (
                      <tr key={stu.id} className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/60">
                        <td className="px-4 py-3">
                          <Link
                            href={`/students/${stu.id}`}
                            className="font-semibold text-slate-900 hover:text-indigo-700 dark:text-white dark:hover:text-indigo-400"
                          >
                            {stu.name}
                          </Link>
                          <p className="text-xs text-slate-500 dark:text-slate-400">Joined {formatShortDate(stu.joinedOn)}</p>
                        </td>
                        <td className="px-4 py-3 tabular-nums text-slate-700 dark:text-slate-300">{stu.mobile}</td>
                        <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{stu.exam}</td>
                        <td className="px-4 py-3">
                          {alots.length === 0 ? (
                            <span className="text-xs text-slate-400">No active seat</span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {alots.map((a) => (
                                <span
                                  key={a.id}
                                  className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-800 dark:bg-slate-800 dark:text-slate-200"
                                >
                                  Seat {seatById.get(a.seatId)?.displayLabel}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {primary && daysLeft !== null ? (
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                daysLeft < 0
                                  ? "bg-rose-600 text-white"
                                  : daysLeft <= state.settings.dueWarningDays
                                    ? "bg-amber-400 text-slate-950"
                                    : "bg-emerald-600 text-white"
                              }`}
                            >
                              {daysLeft < 0
                                ? `Overdue (${formatINR(balance)})`
                                : daysLeft <= state.settings.dueWarningDays
                                  ? `Due in ${daysLeft}d`
                                  : `Paid · ${formatShortDate(primary.paidUntil)}`}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {primary && primarySeat && primaryShift && daysLeft !== null && daysLeft <= state.settings.dueWarningDays && (
                              <a
                                href={buildWhatsAppReminderUrl({
                                  studentName: stu.name,
                                  mobile: stu.mobile,
                                  libraryName: state.settings.libraryName,
                                  seatLabel: primarySeat.displayLabel,
                                  shiftName: primaryShift.name,
                                  amount: balance,
                                  paidUntil: primary.paidUntil,
                                  isOverdue: daysLeft < 0,
                                })}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-lg border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/70"
                                title="Send WhatsApp reminder"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                              </a>
                            )}
                            <Link
                              href={`/students/${stu.id}`}
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              Profile
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <Pagination
            page={safePage}
            totalItems={filteredStudents.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </>
      )}

      <AddStudentModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        defaultStatus={tab === "waiting" ? "waiting" : "active"}
      />

      <ImportStudentsModal open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  );
}
