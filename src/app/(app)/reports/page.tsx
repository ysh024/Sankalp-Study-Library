"use client";

import React, { useMemo } from "react";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download, IndianRupee, TrendingUp, Users } from "lucide-react";
import { useLibraryStore } from "@/lib/data/store";
import { getAllotmentBalanceDue } from "@/lib/domain/rules";
import { formatINR, formatShortDate } from "@/lib/format";
import { EmptyState, OwnerOnlyNotice, StatCard } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

export default function ReportsPage() {
  const router = useRouter();
  const { state, todayISO } = useLibraryStore();

  const summary = useMemo(() => {
    const monthPrefix = todayISO.slice(0, 7);
    const monthPayments = state.payments.filter((p) => p.paidAt.slice(0, 7) === monthPrefix);
    const upiTotal = monthPayments.filter((p) => p.mode === "upi").reduce((s, p) => s + p.amount, 0);
    const cashTotal = monthPayments.filter((p) => p.mode === "cash").reduce((s, p) => s + p.amount, 0);
    const totalCollected = upiTotal + cashTotal;

    const activeAllotments = state.allotments.filter((a) => a.endDate === null);
    const pendingTotal = activeAllotments.reduce(
      (s, a) => s + getAllotmentBalanceDue(a, state.payments, todayISO, state.settings.dueWarningDays),
      0
    );

    const occupiedIds = new Set(activeAllotments.map((a) => a.seatId));
    const rowData = (["A", "B", "C", "D"] as const).map((row) => {
      const rowSeats = state.seats.filter((s) => s.row === row && s.isActive);
      const filled = rowSeats.filter((s) => occupiedIds.has(s.id)).length;
      const total = rowSeats.length;
      return {
        name: `Row ${row}`,
        filled,
        free: Math.max(0, total - filled),
        pct: total > 0 ? Math.round((filled / total) * 100) : 0,
      };
    });

    const examMap = new Map<string, number>();
    for (const stu of state.students.filter((s) => s.status === "active")) {
      examMap.set(stu.exam, (examMap.get(stu.exam) ?? 0) + 1);
    }
    const examMix = Array.from(examMap.entries())
      .map(([exam, count]) => ({ exam, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const topPending = activeAllotments
      .map((a) => ({
        allotment: a,
        student: state.students.find((s) => s.id === a.studentId),
        seat: state.seats.find((s) => s.id === a.seatId),
        balance: getAllotmentBalanceDue(a, state.payments, todayISO, state.settings.dueWarningDays),
      }))
      .filter((x) => x.balance > 0 && x.student && x.seat)
      .sort((a, b) => b.balance - a.balance)
      .slice(0, 8);

    const modeData = [
      { name: "UPI", value: upiTotal, color: "#4f46e5" },
      { name: "Cash", value: cashTotal, color: "#10b981" },
    ].filter((d) => d.value > 0);

    return { upiTotal, cashTotal, totalCollected, pendingTotal, rowData, examMix, topPending, modeData };
  }, [state, todayISO]);

  if (state.role !== "owner") {
    return <OwnerOnlyNotice onSwitchOwner={() => router.push("/")} />;
  }

  const exportExcel = () => {
    const paymentRows = state.payments.map((p) => ({
      ReceiptNo: p.receiptNo,
      Student: state.students.find((s) => s.id === p.studentId)?.name ?? "",
      Date: p.paidAt.slice(0, 10),
      Mode: p.mode.toUpperCase(),
      AmountINR: p.amount,
      PeriodStart: p.periodStart,
      PeriodEnd: p.periodEnd,
      Partial: p.isPartial ? "Yes" : "No",
      RecordedBy: p.recordedBy,
    }));
    const studentRows = state.students.map((s) => ({
      Name: s.name,
      Mobile: s.mobile,
      GuardianMobile: s.guardianMobile,
      Exam: s.exam,
      Status: s.status,
      JoinedOn: s.joinedOn,
      Address: s.address,
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(paymentRows), "Payments");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(studentRows), "Students");
    XLSX.writeFile(wb, `sankalp-library-report-${todayISO}.xlsx`);
  };

  const maxExam = summary.examMix[0]?.count ?? 1;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            {en.reports.title}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{en.reports.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={exportExcel}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-emerald-700"
        >
          <Download className="h-4 w-4" />
          Export Excel (.xlsx)
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <StatCard
          label="Month Collection"
          value={formatINR(summary.totalCollected)}
          subtext={`UPI ${formatINR(summary.upiTotal)} · Cash ${formatINR(summary.cashTotal)}`}
          icon={IndianRupee}
          tone="emerald"
        />
        <StatCard
          label="Pending Balance"
          value={formatINR(summary.pendingTotal)}
          subtext={`${summary.topPending.length} accounts shown below`}
          icon={TrendingUp}
          tone="rose"
        />
        <StatCard
          label="Active Students"
          value={state.students.filter((s) => s.status === "active").length}
          subtext={`${state.allotments.filter((a) => a.endDate === null).length} active seat allotments`}
          icon={Users}
          tone="blue"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Cash vs UPI Donut Chart */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-slate-900 dark:text-white">
            {en.reports.monthlyRevenue}
          </h2>
          {summary.modeData.length === 0 ? (
            <EmptyState title="No payments this month yet" description="Collected Cash and UPI payments will appear here." />
          ) : (
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <div className="h-48 w-48 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.modeData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={4}
                    >
                      {summary.modeData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => formatINR(Number(v))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full space-y-2.5 text-sm">
                {[
                  { label: "UPI", amount: summary.upiTotal, dot: "bg-indigo-600" },
                  { label: "Cash", amount: summary.cashTotal, dot: "bg-emerald-500" },
                ].map((r) => (
                  <div
                    key={r.label}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <span className="inline-flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200">
                      <span className={`h-2.5 w-2.5 rounded-full ${r.dot}`} />
                      {r.label}
                    </span>
                    <span className="font-extrabold tabular-nums text-slate-950 dark:text-white">
                      {formatINR(r.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Interactive Row Occupancy Bar Chart */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-slate-900 dark:text-white">
            {en.reports.shiftBreakdown}
          </h2>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.rowData} barSize={32}>
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="filled" stackId="a" fill="#4f46e5" name="Occupied" radius={[0, 0, 6, 6]} />
                <Bar dataKey="free" stackId="a" fill="#cbd5e1" name="Free" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Exam Mix */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-slate-900 dark:text-white">
            {en.reports.examBreakdown}
          </h2>
          {summary.examMix.length === 0 ? (
            <EmptyState title="No active students yet" />
          ) : (
            <div className="space-y-2.5">
              {summary.examMix.map(({ exam, count }) => (
                <div key={exam} className="flex items-center gap-3 text-xs">
                  <span className="w-28 truncate font-medium text-slate-700 dark:text-slate-300">{exam}</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-indigo-600"
                      style={{ width: `${Math.round((count / maxExam) * 100)}%` }}
                    />
                  </div>
                  <span className="w-6 text-right font-bold tabular-nums text-slate-900 dark:text-white">
                    {count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Top Pending */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-slate-900 dark:text-white">
            {en.reports.pendingSummary}
          </h2>
          {summary.topPending.length === 0 ? (
            <EmptyState title="All clear — no pending balances" />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {summary.topPending.map(({ allotment, student, seat, balance }) => (
                <div key={allotment.id} className="flex items-center justify-between py-2 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{student?.name}</p>
                    <p className="text-slate-500 dark:text-slate-400">
                      Seat {seat?.displayLabel} · Paid until {formatShortDate(allotment.paidUntil)}
                    </p>
                  </div>
                  <span className="font-bold tabular-nums text-rose-600 dark:text-rose-400">
                    {formatINR(balance)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
