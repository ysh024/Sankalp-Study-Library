"use client";

import React from "react";
import { createPortal } from "react-dom";
import { MessageCircle, Printer } from "lucide-react";
import type { Payment, Seat, Shift, Student } from "@/types";
import { Modal } from "@/components/ui/primitives";
import { BrandLogo } from "@/components/ui/BrandLogo";
import {
  formatINR,
  formatShortDate,
  formatTimestampIST,
  normalizePhoneDigits,
} from "@/lib/format";
import { en } from "@/i18n/en";

function ReceiptBody({
  payment,
  student,
  seat,
  shift,
  libraryName,
  libraryAddress,
  libraryPhone,
}: {
  payment: Payment;
  student: Student | null;
  seat: Seat | null;
  shift: Shift | null;
  libraryName: string;
  libraryAddress: string;
  libraryPhone: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 dark:border-slate-700 dark:bg-slate-800/70">
      <div className="border-b border-dashed border-slate-300 pb-4 text-center dark:border-slate-600">
        <div className="mb-2 flex justify-center">
          <BrandLogo size={36} mono />
        </div>
        <p className="text-lg font-extrabold tracking-tight text-slate-950 dark:text-white">
          {libraryName}
        </p>
        {libraryAddress && (
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{libraryAddress}</p>
        )}
        {libraryPhone && (
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Ph: {libraryPhone}
          </p>
        )}
        <p className="mt-2 inline-block rounded border border-slate-300 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-slate-700 dark:border-slate-600 dark:text-slate-300">
          Fee Payment Receipt
        </p>
      </div>

      <dl className="mt-4 space-y-2 text-sm">
        <div className="flex justify-between gap-2">
          <dt className="text-slate-500 dark:text-slate-400">Receipt No.</dt>
          <dd className="font-mono font-bold text-slate-950 dark:text-white">
            {payment.receiptNo}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-slate-500 dark:text-slate-400">Date &amp; Time</dt>
          <dd className="text-right text-slate-900 dark:text-slate-100">
            {formatTimestampIST(payment.paidAt)}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-slate-500 dark:text-slate-400">Student</dt>
          <dd className="text-right font-semibold text-slate-950 dark:text-white">
            {student?.name ?? "—"}
          </dd>
        </div>
        {student?.mobile && (
          <div className="flex justify-between gap-2">
            <dt className="text-slate-500 dark:text-slate-400">Mobile</dt>
            <dd className="tabular-nums text-slate-900 dark:text-slate-100">{student.mobile}</dd>
          </div>
        )}
        <div className="flex justify-between gap-2">
          <dt className="text-slate-500 dark:text-slate-400">Seat / Timing</dt>
          <dd className="text-right text-slate-900 dark:text-slate-100">
            {seat ? `Seat ${seat.displayLabel}` : "—"}
            {shift ? ` · ${shift.name}` : ""}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-slate-500 dark:text-slate-400">Period Covered</dt>
          <dd className="text-right text-slate-900 dark:text-slate-100">
            {formatShortDate(payment.periodStart)} – {formatShortDate(payment.periodEnd)}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-slate-500 dark:text-slate-400">Payment Mode</dt>
          <dd className="font-bold uppercase text-slate-900 dark:text-slate-100">
            {payment.mode}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-slate-500 dark:text-slate-400">Received By</dt>
          <dd className="text-slate-900 dark:text-slate-100">{payment.recordedBy}</dd>
        </div>
      </dl>

      <div className="mt-4 flex items-center justify-between border-t border-dashed border-slate-300 pt-4 dark:border-slate-600">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Amount Paid
          </p>
          <p
            className={`mt-0.5 text-[11px] font-bold ${
              payment.isPartial
                ? "text-amber-700 dark:text-amber-400"
                : "text-emerald-700 dark:text-emerald-400"
            }`}
          >
            {payment.isPartial ? "Partial Payment (Balance Pending)" : "Paid in Full"}
          </p>
        </div>
        <p className="text-2xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
          {formatINR(payment.amount)}
        </p>
      </div>

      {payment.notes && (
        <p className="mt-3 rounded-lg bg-white px-3 py-2 text-xs text-slate-600 dark:bg-slate-900 dark:text-slate-300">
          Note: {payment.notes}
        </p>
      )}

      {/* Signature line visible on print */}
      <div className="mt-6 flex items-end justify-between border-t border-slate-200 pt-4 text-[10px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
        <span>Thank you for studying with us!</span>
        <span className="border-t border-slate-400 px-3 pt-1 font-semibold">
          Authorized Signature
        </span>
      </div>
    </div>
  );
}

export function ReceiptModal({
  open,
  onClose,
  payment,
  student,
  seat,
  shift,
  libraryName,
  libraryAddress,
  libraryPhone,
}: {
  open: boolean;
  onClose: () => void;
  payment: Payment | null;
  student: Student | null;
  seat: Seat | null;
  shift: Shift | null;
  libraryName: string;
  libraryAddress: string;
  libraryPhone: string;
}) {
  if (!payment || !open) return null;

  const digits = normalizePhoneDigits(student?.mobile ?? "");
  const fullPhone = digits.length === 10 ? `91${digits}` : digits;
  const waText = `Fee Receipt (${payment.receiptNo}) — ${libraryName}\nStudent: ${student?.name ?? "—"}\nSeat: ${seat?.displayLabel ?? "—"}\nAmount Paid: ${formatINR(payment.amount)} (${payment.mode.toUpperCase()})\nPeriod: ${formatShortDate(payment.periodStart)} to ${formatShortDate(payment.periodEnd)}\nStatus: ${payment.isPartial ? "Partial payment" : "Paid in full"}\nThank you!`;
  const waUrl = fullPhone ? `https://wa.me/${fullPhone}?text=${encodeURIComponent(waText)}` : null;

  return (
    <>
      {/* Portal directly to document.body so @media print hides the entire app shell & hall map */}
      {typeof document !== "undefined" &&
        createPortal(
          <div className="print-receipt-root hidden p-4">
            <ReceiptBody
              payment={payment}
              student={student}
              seat={seat}
              shift={shift}
              libraryName={libraryName}
              libraryAddress={libraryAddress}
              libraryPhone={libraryPhone}
            />
          </div>,
          document.body
        )}

      <Modal open={open} onClose={onClose} title={`Receipt ${payment.receiptNo}`} maxWidth="max-w-md">
        <ReceiptBody
          payment={payment}
          student={student}
          seat={seat}
          shift={shift}
          libraryName={libraryName}
          libraryAddress={libraryAddress}
          libraryPhone={libraryPhone}
        />

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {en.actions.close}
          </button>
          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/70"
            >
              <MessageCircle className="h-4 w-4" />
              Share
            </a>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            <Printer className="h-4 w-4" />
            {en.actions.print}
          </button>
        </div>
      </Modal>
    </>
  );
}
