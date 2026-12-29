"use client";

import React, { useMemo, useState } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import type { Allotment, Payment, PaymentMode } from "@/types";
import { Modal } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/ToastProvider";
import { useLibraryStore } from "@/lib/data/store";
import { computePaymentSettlement } from "@/lib/domain/rules";
import { formatINR, formatShortDate } from "@/lib/format";
import { en } from "@/i18n/en";

export function CollectFeeModal({
  open,
  onClose,
  allotment,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  allotment: Allotment | null;
  onSuccess?: (payment: Payment) => void;
}) {
  const { state, recordPayment } = useLibraryStore();
  const toast = useToast();
  const [discountInput, setDiscountInput] = useState<string>("");
  const [amountInput, setAmountInput] = useState<string>("");
  const [mode, setMode] = useState<PaymentMode>("upi");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [initializedFor, setInitializedFor] = useState<string | null>(null);

  if (open && allotment && initializedFor !== allotment.id) {
    setInitializedFor(allotment.id);
    const baseSettlement = computePaymentSettlement({
      allotment,
      existingPayments: state.payments,
      newAmount: 0,
    });
    setDiscountInput(String(allotment.discount || 0));
    setAmountInput(
      String(baseSettlement.remainingAfter || Math.max(0, allotment.feeAmount - allotment.discount))
    );
    setMode("upi");
    setNotes("");
    setError("");
  }
  if (!open && initializedFor !== null) {
    setInitializedFor(null);
  }

  const student = allotment ? state.students.find((s) => s.id === allotment.studentId) : null;
  const seat = allotment ? state.seats.find((s) => s.id === allotment.seatId) : null;
  const shift = allotment ? state.shifts.find((s) => s.id === allotment.shiftId) : null;

  const preview = useMemo(() => {
    if (!allotment) return null;
    const discount = Math.max(0, Math.min(allotment.feeAmount, Number(discountInput) || 0));
    const amount = Math.max(0, Number(amountInput) || 0);
    return computePaymentSettlement({
      allotment,
      existingPayments: state.payments,
      newAmount: amount,
      discountOverride: discount,
    });
  }, [allotment, discountInput, amountInput, state.payments]);

  if (!allotment || !preview) return null;

  const alreadyPaid = Math.max(0, preview.totalPaidForPeriod - (Number(amountInput) || 0));
  const fullRemaining = Math.max(0, preview.netFee - alreadyPaid);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(amountInput);
    const discount = Math.max(0, Math.min(allotment.feeAmount, Number(discountInput) || 0));
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid payment amount greater than ₹0.");
      return;
    }
    const res = recordPayment({
      allotmentId: allotment.id,
      amount,
      mode,
      discount,
      notes,
    });
    if (!res.ok || !res.data) {
      setError(res.error || "Could not record payment.");
      return;
    }
    toast.success(
      `Recorded ${formatINR(res.data.payment.amount)}`,
      `${student?.name ?? "Student"} · ${res.data.payment.receiptNo} (${mode.toUpperCase()})`
    );
    onSuccess?.(res.data.payment);
    onClose();
  };

  const inputClass =
    "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Collect Fee — ${student?.name ?? "Student"}`}
      subtitle={`Seat ${seat?.displayLabel ?? "—"} · ${shift?.name ?? "—"} · Paid until ${formatShortDate(allotment.paidUntil)}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm dark:border-slate-700 dark:bg-slate-800/80">
          <div className="flex justify-between">
            <span className="text-slate-500 dark:text-slate-400">Billing Cycle</span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {formatShortDate(preview.periodStart)} – {formatShortDate(preview.periodEnd)}
            </span>
          </div>
          <div className="mt-1.5 flex justify-between">
            <span className="text-slate-500 dark:text-slate-400">Gross Period Fee</span>
            <span className="tabular-nums text-slate-900 dark:text-white">
              {formatINR(allotment.feeAmount)}
            </span>
          </div>
          <div className="mt-1.5 flex justify-between">
            <span className="text-slate-500 dark:text-slate-400">Net After Discount</span>
            <span className="font-bold tabular-nums text-slate-900 dark:text-white">
              {formatINR(preview.netFee)}
            </span>
          </div>
          {alreadyPaid > 0 && (
            <div className="mt-1.5 flex justify-between text-emerald-700 dark:text-emerald-400">
              <span>Already Paid for Cycle</span>
              <span className="font-semibold tabular-nums">{formatINR(alreadyPaid)}</span>
            </div>
          )}
        </div>

        {/* Quick Amount Chips */}
        <div>
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Quick Fill Amount
          </span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setAmountInput(String(fullRemaining))}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Full ({formatINR(fullRemaining)})
            </button>
            {fullRemaining > 100 && (
              <button
                type="button"
                onClick={() => setAmountInput(String(Math.round(fullRemaining / 2)))}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Half ({formatINR(Math.round(fullRemaining / 2))})
              </button>
            )}
            <button
              type="button"
              onClick={() => setAmountInput("500")}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              ₹500
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Amount Received (₹) *
            </label>
            <input
              type="number"
              min={1}
              step="1"
              value={amountInput}
              onChange={(e) => {
                setAmountInput(e.target.value);
                setError("");
              }}
              className={`${inputClass} tabular-nums`}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Discount (₹)
            </label>
            <input
              type="number"
              min={0}
              max={allotment.feeAmount}
              step="1"
              value={discountInput}
              onChange={(e) => setDiscountInput(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Payment Mode
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(["upi", "cash"] as PaymentMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`rounded-xl border px-3 py-2.5 text-sm font-bold uppercase transition ${
                  mode === m
                    ? "border-indigo-600 bg-indigo-600 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Notes / Reference (optional)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. GPay / PhonePe ref last 4 digits"
            className={inputClass}
          />
        </div>

        <div
          className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs ${
            preview.advancesPaidUntil
              ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
              : "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
          }`}
        >
          {preview.advancesPaidUntil ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          )}
          <div>
            {preview.advancesPaidUntil ? (
              <p>
                Full period fee settled! <strong>Paid until</strong> will advance to{" "}
                <strong>{formatShortDate(preview.nextPaidUntil)}</strong>.
              </p>
            ) : (
              <p>
                <strong>Partial payment:</strong> {formatINR(preview.remainingAfter)} remains due for this cycle.{" "}
                Paid until stays at <strong>{formatShortDate(allotment.paidUntil)}</strong> until fully settled.
              </p>
            )}
          </div>
        </div>

        {error && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {en.actions.cancel}
          </button>
          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            Record {formatINR(Number(amountInput) || 0)}
          </button>
        </div>
      </form>
    </Modal>
  );
}
