"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  Ban,
  CalendarCheck,
  CheckCircle2,
  ExternalLink,
  IndianRupee,
  LogOut,
  MessageCircle,
  Phone,
  Users,
} from "lucide-react";
import type { ComputedSeatInfo, Shift } from "@/types";
import { Drawer, SeatStatePill } from "@/components/ui/primitives";
import { useLibraryStore } from "@/lib/data/store";
import { buildWhatsAppReminderUrl, findSeatOverlap } from "@/lib/domain/rules";
import { formatINR, formatShortDate, formatTime12h } from "@/lib/format";
import { en } from "@/i18n/en";

export function SeatActionDrawer({
  open,
  onClose,
  info,
  selectedShift,
  onCollectFee,
}: {
  open: boolean;
  onClose: () => void;
  info: ComputedSeatInfo | null;
  selectedShift: Shift | null;
  onCollectFee: (allotmentId: string) => void;
}) {
  const { state, changeSeat, releaseSeat, toggleAttendance, toggleSeatActive } = useLibraryStore();
  const [showMovePicker, setShowMovePicker] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [waitingBanner, setWaitingBanner] = useState<string | null>(null);

  const availableTargetSeats = useMemo(() => {
    if (!info?.allotment) return [];
    return state.seats.filter(
      (s) =>
        s.isActive &&
        s.id !== info.seat.id &&
        !findSeatOverlap(s.id, info.allotment!.shiftId, state.allotments, state.shifts, info.allotment!.id)
    );
  }, [info, state.seats, state.allotments, state.shifts]);

  if (!info) return null;

  const isOwner = state.role === "owner";
  const { seat, allotment, student, shift } = info;

  const handleRelease = () => {
    if (!allotment || !student) return;
    if (!window.confirm(`Release Seat ${seat.displayLabel} from ${student.name}? Records will remain saved.`)) {
      return;
    }
    const matchingWaiter = state.waitingList.find(
      (w) => w.status === "waiting" && w.shiftId === allotment.shiftId
    );
    const waiterStudent = matchingWaiter
      ? state.students.find((s) => s.id === matchingWaiter.studentId)
      : null;

    releaseSeat(allotment.id);
    if (waiterStudent) {
      setWaitingBanner(
        `Seat released. ${waiterStudent.name} is next on the waiting list for ${shift?.name ?? "this shift"}.`
      );
    } else {
      onClose();
    }
  };

  const handleChangeSeat = (newSeatId: string) => {
    if (!allotment) return;
    const res = changeSeat(allotment.id, newSeatId);
    if (!res.ok) {
      setFeedback(res.error || "Could not change seat.");
      return;
    }
    setShowMovePicker(false);
    setFeedback("Seat updated successfully.");
  };

  const handleToggleSeat = () => {
    const res = toggleSeatActive(seat.id);
    if (!res.ok) {
      setFeedback(res.error || "Could not update seat status.");
      return;
    }
    onClose();
  };

  if (waitingBanner) {
    return (
      <Drawer open={open} onClose={() => { setWaitingBanner(null); onClose(); }} title={`Seat ${seat.displayLabel} Released`}>
        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            <div className="flex items-center gap-2 font-semibold">
              <Users className="h-4 w-4" />
              Waiting List Suggestion
            </div>
            <p className="mt-1 text-xs">{waitingBanner}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setWaitingBanner(null);
              onClose();
            }}
            className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
          >
            Done
          </button>
        </div>
      </Drawer>
    );
  }

  return (
    <Drawer
      open={open}
      onClose={() => {
        setShowMovePicker(false);
        setFeedback("");
        onClose();
      }}
      title={`Seat ${seat.displayLabel} · Row ${seat.row}`}
      subtitle={
        shift
          ? `${shift.name} (${formatTime12h(shift.startTime)}–${formatTime12h(shift.endTime)})`
          : selectedShift
            ? `Viewing ${selectedShift.name}`
            : undefined
      }
    >
      {info.state === "disabled" ? (
        <div className="space-y-4">
          <SeatStatePill state="disabled" />
          <p className="text-sm text-slate-600 dark:text-slate-300">
            This seat is currently marked closed/out of service and cannot be allotted.
          </p>
          {isOwner && (
            <button
              type="button"
              onClick={handleToggleSeat}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-2.5 text-sm font-medium text-white hover:bg-emerald-800"
            >
              <CheckCircle2 className="h-4 w-4" />
              {en.actions.enableSeat}
            </button>
          )}
          {feedback && <p className="text-xs font-medium text-rose-600">{feedback}</p>}
        </div>
      ) : allotment && student && shift ? (
        <div className="space-y-5">
          {/* Student Header */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">{student.name}</h3>
                <SeatStatePill state={info.state} />
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {student.exam} · Joined {formatShortDate(student.joinedOn)}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
                <Phone className="h-3.5 w-3.5 text-slate-400" />
                {student.mobile}
              </p>
            </div>
            {info.isPresentNow && (
              <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                Inside now
              </span>
            )}
          </div>

          {info.isOverlapFromOtherShift && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs text-indigo-900">
              This seat is occupied by a <strong>{shift.name}</strong> allotment, which overlaps with{" "}
              <strong>{selectedShift?.name}</strong>.
            </div>
          )}

          {/* Fee Card */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/80">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Paid Until</p>
                <p className="mt-0.5 font-semibold text-slate-900 dark:text-white">{formatShortDate(allotment.paidUntil)}</p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Balance Due</p>
                <p
                  className={`mt-0.5 font-semibold tabular-nums ${
                    info.balanceDue > 0 ? "text-rose-700 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400"
                  }`}
                >
                  {formatINR(info.balanceDue)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Period Fee</p>
                <p className="mt-0.5 tabular-nums text-slate-900 dark:text-white">
                  {formatINR(allotment.feeAmount)}
                  {allotment.discount > 0 && (
                    <span className="ml-1 text-xs text-emerald-700 dark:text-emerald-400">(-{formatINR(allotment.discount)})</span>
                  )}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Plan</p>
                <p className="mt-0.5 capitalize text-slate-900 dark:text-white">{allotment.planType}</p>
              </div>
            </div>
            {allotment.pendingPeriodStart && (
              <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                Partial payment recorded for current cycle — paid-until advances once balance hits ₹0.
              </p>
            )}
          </div>

          {/* Primary Actions */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onCollectFee(allotment.id)}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
            >
              <IndianRupee className="h-4 w-4" />
              Collect Fee
            </button>
            <button
              type="button"
              onClick={() => toggleAttendance(student.id, "manual")}
              className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                info.isPresentNow
                  ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-900/70"
                  : "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/70"
              }`}
            >
              <CalendarCheck className="h-4 w-4" />
              {info.isPresentNow ? "Check Out" : "Check In"}
            </button>
          </div>

          <div className="space-y-2">
            <a
              href={buildWhatsAppReminderUrl({
                studentName: student.name,
                mobile: student.mobile,
                libraryName: state.settings.libraryName,
                seatLabel: seat.displayLabel,
                shiftName: shift.name,
                amount: info.balanceDue > 0 ? info.balanceDue : allotment.feeAmount - allotment.discount,
                paidUntil: allotment.paidUntil,
                isOverdue: info.state === "overdue",
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 py-2.5 text-sm font-medium text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/70"
            >
              <MessageCircle className="h-4 w-4" />
              {en.fees.whatsappRemind}
            </a>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShowMovePicker((v) => !v)}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                {en.actions.changeSeat}
              </button>
              <Link
                href={`/students/${student.id}`}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {en.actions.viewProfile}
              </Link>
            </div>
          </div>

          {showMovePicker && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
              <p className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                Move to free seat
              </p>
              <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
                {availableTargetSeats.map((target) => (
                  <button
                    key={target.id}
                    type="button"
                    onClick={() => handleChangeSeat(target.id)}
                    className="rounded-lg border border-emerald-400 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 dark:border-emerald-600 dark:bg-slate-900 dark:text-emerald-300 dark:hover:bg-emerald-950/70"
                  >
                    {target.displayLabel}
                  </button>
                ))}
              </div>
            </div>
          )}

          {feedback && (
            <p className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">{feedback}</p>
          )}

          <div className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-700">
            <button
              type="button"
              onClick={handleRelease}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 py-2.5 text-sm font-medium text-rose-800 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300 dark:hover:bg-rose-900/70"
            >
              <LogOut className="h-4 w-4" />
              {en.actions.releaseSeat}
            </button>
            {isOwner && (
              <button
                type="button"
                disabled
                title="Release the allotment first to disable this seat"
                className="flex w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-medium text-slate-400 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-500"
              >
                <Ban className="h-3.5 w-3.5" />
                Release allotment to disable seat
              </button>
            )}
          </div>
        </div>
      ) : null}
    </Drawer>
  );
}
