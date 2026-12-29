"use client";

import React, { useMemo, useState } from "react";
import { ShieldCheck, Users } from "lucide-react";
import type { IdProofType, Payment, PaymentMode, PlanType, Seat, Shift } from "@/types";
import { Modal } from "@/components/ui/primitives";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { useToast } from "@/components/ui/ToastProvider";
import { useLibraryStore } from "@/lib/data/store";
import { containsFullAadhaar, findStudentOverlap, getPlanDurationDays } from "@/lib/domain/rules";
import {
  addDaysISO,
  formatINR,
  formatShortDate,
  isValidIndianMobile,
  normalizePhoneDigits,
} from "@/lib/format";
import { en } from "@/i18n/en";

export function AssignSeatModal({
  open,
  onClose,
  seat,
  shift,
  onAssigned,
}: {
  open: boolean;
  onClose: () => void;
  seat: Seat | null;
  shift: Shift | null;
  onAssigned?: (receipt?: Payment) => void;
}) {
  const { state, todayISO, assignSeat } = useLibraryStore();
  const toast = useToast();
  const [mode, setMode] = useState<"existing" | "new">("new");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [studentSearch, setStudentSearch] = useState("");

  const [newName, setNewName] = useState("");
  const [newMobile, setNewMobile] = useState("");
  const [newGuardian, setNewGuardian] = useState("");
  const [newExam, setNewExam] = useState("");
  const [newAddress, setNewAddress] = useState("");
  const [idProofType, setIdProofType] = useState<IdProofType>("none");
  const [idProofLast4, setIdProofLast4] = useState("");

  const [planType, setPlanType] = useState<PlanType>("monthly");
  const [customDays, setCustomDays] = useState("15");
  const [discount, setDiscount] = useState("0");
  const [initialPayment, setInitialPayment] = useState("");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("upi");
  const [startDate, setStartDate] = useState(todayISO);
  const [error, setError] = useState("");
  const [initKey, setInitKey] = useState<string | null>(null);

  const eligibleStudents = useMemo(() => {
    if (!shift) return [];
    const q = studentSearch.trim().toLowerCase();
    return state.students.filter((stu) => {
      const hasConflict = Boolean(findStudentOverlap(stu.id, shift.id, state.allotments, state.shifts));
      if (hasConflict) return false;
      if (!q) return true;
      return (
        stu.name.toLowerCase().includes(q) ||
        stu.mobile.includes(q) ||
        stu.exam.toLowerCase().includes(q)
      );
    });
  }, [state.students, state.allotments, state.shifts, shift, studentSearch]);

  const key = open && seat && shift ? `${seat.id}-${shift.id}` : null;
  if (key && initKey !== key && shift) {
    setInitKey(key);
    // Default to "+ New Student" when no unassigned students exist yet (e.g. fresh Neon DB!)
    setMode(eligibleStudents.length > 0 ? "existing" : "new");
    setSelectedStudentId("");
    setStudentSearch("");
    setNewName("");
    setNewMobile("");
    setNewGuardian("");
    setNewExam("");
    setNewAddress("");
    setIdProofType("none");
    setIdProofLast4("");
    setPlanType("monthly");
    setCustomDays("15");
    setDiscount("0");
    setInitialPayment(String(shift.monthlyFee));
    setPaymentMode("upi");
    setStartDate(todayISO);
    setError("");
  }
  if (!open && initKey !== null) {
    setInitKey(null);
  }

  const waitingMatches = useMemo(() => {
    if (!shift) return [];
    return state.waitingList
      .filter((w) => w.status === "waiting" && w.shiftId === shift.id)
      .map((w) => ({
        entry: w,
        student: state.students.find((s) => s.id === w.studentId),
      }))
      .filter((x) => Boolean(x.student));
  }, [state.waitingList, state.students, shift]);

  if (!seat || !shift) return null;

  const periodDays = getPlanDurationDays(planType, Number(customDays) || 30);
  const grossFee =
    planType === "quarterly"
      ? shift.monthlyFee * 3
      : planType === "custom"
        ? Math.round((shift.monthlyFee / 30) * periodDays)
        : shift.monthlyFee;
  const discountVal = Math.max(0, Math.min(grossFee, Number(discount) || 0));
  const netFee = Math.max(0, grossFee - discountVal);
  const paidNowVal = Math.max(0, Number(initialPayment) || 0);
  const remainingAfter = Math.max(0, netFee - paidNowVal);
  const paidUntilPreview = paidNowVal >= netFee ? addDaysISO(startDate, periodDays) : startDate;

  const recalculateDefaultPayment = (nextPlan: PlanType, nextDays: string, nextDiscount: string) => {
    const days = getPlanDurationDays(nextPlan, Number(nextDays) || 30);
    const gross =
      nextPlan === "quarterly"
        ? shift.monthlyFee * 3
        : nextPlan === "custom"
          ? Math.round((shift.monthlyFee / 30) * days)
          : shift.monthlyFee;
    const disc = Math.max(0, Math.min(gross, Number(nextDiscount) || 0));
    setInitialPayment(String(Math.max(0, gross - disc)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (mode === "existing") {
      if (!selectedStudentId) {
        setError("Please select a student from the list (or switch to + New Student).");
        return;
      }
    } else {
      if (!newName.trim()) {
        setError("Please enter the student's full name.");
        return;
      }
      if (!isValidIndianMobile(newMobile)) {
        setError("Enter a valid 10-digit Indian mobile number (starting with 6–9).");
        return;
      }
      if (newGuardian.trim() && !isValidIndianMobile(newGuardian)) {
        setError("Guardian mobile must be a valid 10-digit number (or leave blank).");
        return;
      }
      if (containsFullAadhaar(idProofLast4)) {
        setError(en.students.aadhaarGuard);
        return;
      }
      if (idProofType !== "none" && idProofLast4.trim()) {
        if (idProofLast4.replace(/\D/g, "").length !== 4) {
          setError("Enter exactly the last 4 digits of the ID proof.");
          return;
        }
      }
    }

    const res = assignSeat({
      seatId: seat.id,
      shiftId: shift.id,
      studentId: mode === "existing" ? selectedStudentId : undefined,
      newStudent:
        mode === "new"
          ? {
              name: newName.trim(),
              mobile: normalizePhoneDigits(newMobile).slice(-10),
              guardianMobile: newGuardian.trim() ? normalizePhoneDigits(newGuardian).slice(-10) : "",
              exam: newExam.trim(),
              address: newAddress.trim(),
              idProofType,
              idProofLast4: idProofType === "none" ? undefined : idProofLast4.replace(/\D/g, "").slice(-4),
            }
          : undefined,
      planType,
      customDays: Number(customDays) || 30,
      discount: discountVal,
      initialPayment: paidNowVal,
      paymentMode,
      startDate,
    });
    if (!res.ok) {
      setError(res.error || "Could not assign seat.");
      return;
    }
    onAssigned?.(res.data?.receipt);
    toast.success(
      `Seat ${seat.displayLabel} assigned`,
      res.data?.receipt ? `Receipt ${res.data.receipt.receiptNo} recorded` : "Saved to database"
    );
    onClose();
  };

  const inputClass =
    "h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-950 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white";
  const labelClass = "mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Assign Seat ${seat.displayLabel}`}
      subtitle={`Row ${seat.row} · ${shift.name} · Base ${formatINR(shift.monthlyFee)}/mo`}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {waitingMatches.length > 0 && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/80 p-3 dark:border-blue-800 dark:bg-blue-950/50">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-900 dark:text-blue-200">
              <Users className="h-3.5 w-3.5" />
              Waiting list match
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {waitingMatches.map(({ student }) =>
                student ? (
                  <button
                    key={student.id}
                    type="button"
                    onClick={() => {
                      setMode("existing");
                      setSelectedStudentId(student.id);
                      setError("");
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                      selectedStudentId === student.id && mode === "existing"
                        ? "border-blue-700 bg-blue-700 text-white"
                        : "border-blue-200 bg-white text-blue-800 hover:bg-blue-100 dark:border-blue-700 dark:bg-slate-900 dark:text-blue-300 dark:hover:bg-blue-950/70"
                    }`}
                  >
                    Assign {student.name}
                  </button>
                ) : null
              )}
            </div>
          </div>
        )}

        {/* Mode Toggle */}
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => {
              setMode("existing");
              setError("");
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === "existing"
                ? "bg-white text-slate-900 shadow-xs dark:bg-indigo-600 dark:text-white"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            Existing Student ({eligibleStudents.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("new");
              setError("");
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === "new"
                ? "bg-white text-slate-900 shadow-xs dark:bg-indigo-600 dark:text-white"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            + New Student
          </button>
        </div>

        {mode === "existing" ? (
          <div className="space-y-2">
            <input
              type="text"
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              placeholder="Search student by name, mobile, or exam..."
              className={inputClass}
            />
            <div className="slim-scroll max-h-40 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
              {eligibleStudents.length === 0 ? (
                <p className="p-3 text-center text-xs text-slate-500 dark:text-slate-400">
                  No unassigned students yet — switch to &ldquo;+ New Student&rdquo; above.
                </p>
              ) : (
                eligibleStudents.slice(0, 20).map((stu) => (
                  <button
                    key={stu.id}
                    type="button"
                    onClick={() => {
                      setSelectedStudentId(stu.id);
                      setError("");
                    }}
                    className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm transition ${
                      selectedStudentId === stu.id
                        ? "bg-indigo-600 text-white"
                        : "text-slate-900 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    <div>
                      <p className="font-semibold">{stu.name}</p>
                      <p
                        className={`text-xs ${
                          selectedStudentId === stu.id ? "text-indigo-100" : "text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        {stu.mobile} · {stu.exam}
                      </p>
                    </div>
                    {stu.status === "waiting" && (
                      <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-medium text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                        Waiting
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Amit Kumar"
                  value={newName}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    setError("");
                  }}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Mobile Number (10 digits) *</label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  required
                  placeholder="98XXXXXXXX"
                  value={newMobile}
                  onChange={(e) => {
                    setNewMobile(e.target.value.replace(/\D/g, "").slice(0, 10));
                    setError("");
                  }}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div>
                <label className={labelClass}>Guardian Mobile (optional)</label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="Parent / guardian"
                  value={newGuardian}
                  onChange={(e) => {
                    setNewGuardian(e.target.value.replace(/\D/g, "").slice(0, 10));
                    setError("");
                  }}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div>
                <label className={labelClass}>Preparing For</label>
                <input
                  type="text"
                  placeholder="SSC, UPSC, NEET..."
                  value={newExam}
                  onChange={(e) => setNewExam(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
            <div>
              <label className={labelClass}>Address / Area (optional)</label>
              <input
                type="text"
                placeholder="Locality / city"
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Optional ID Proof</label>
                <CustomSelect
                  value={idProofType}
                  onChange={(v) => {
                    setIdProofType(v as IdProofType);
                    setError("");
                  }}
                  options={[
                    { value: "none", label: "Not needed" },
                    { value: "aadhaar_last4", label: "Aadhaar (last 4 only)" },
                    { value: "student_id", label: "Student ID" },
                    { value: "voter_id", label: "Voter ID" },
                  ]}
                  ariaLabel="Optional ID Proof"
                />
              </div>
              {idProofType !== "none" && (
                <div>
                  <label className={labelClass}>Last 4 Digits</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={12}
                    placeholder="e.g. 4829"
                    value={idProofLast4}
                    onChange={(e) => {
                      setIdProofLast4(e.target.value);
                      setError("");
                    }}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
              )}
            </div>
            <p className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              {en.students.aadhaarGuard}
            </p>
          </div>
        )}

        {/* Plan & Fee */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className={labelClass}>Plan</label>
            <CustomSelect
              value={planType}
              onChange={(v) => {
                const next = v as PlanType;
                setPlanType(next);
                recalculateDefaultPayment(next, customDays, discount);
              }}
              options={[
                { value: "monthly", label: "Monthly (30d)", description: formatINR(shift.monthlyFee) },
                { value: "quarterly", label: "Quarterly (90d)", description: formatINR(shift.monthlyFee * 3) },
                { value: "custom", label: "Custom Days", description: "Flexible duration" },
              ]}
              ariaLabel="Plan"
            />
          </div>
          {planType === "custom" ? (
            <div>
              <label className={labelClass}>Duration (Days)</label>
              <input
                type="number"
                min={1}
                max={365}
                value={customDays}
                onChange={(e) => {
                  setCustomDays(e.target.value);
                  recalculateDefaultPayment(planType, e.target.value, discount);
                }}
                className={`${inputClass} tabular-nums`}
              />
            </div>
          ) : (
            <div>
              <label className={labelClass}>Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={inputClass}
              />
            </div>
          )}
          <div>
            <label className={labelClass}>Discount (₹)</label>
            <input
              type="number"
              min={0}
              max={grossFee}
              value={discount}
              onChange={(e) => {
                setDiscount(e.target.value);
                recalculateDefaultPayment(planType, customDays, e.target.value);
              }}
              className={`${inputClass} tabular-nums`}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>
              Collect Now (₹)
            </label>
            <input
              type="number"
              min={0}
              value={initialPayment}
              onChange={(e) => setInitialPayment(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass}>Payment Mode</label>
            <CustomSelect
              value={paymentMode}
              onChange={(v) => setPaymentMode(v as PaymentMode)}
              options={[
                { value: "upi", label: "UPI", description: "GPay / PhonePe / Paytm" },
                { value: "cash", label: "Cash", description: "Received at desk" },
              ]}
              ariaLabel="Payment Mode"
            />
          </div>
        </div>

        {/* Live Fee Summary */}
        <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-center text-xs dark:border-slate-700 dark:bg-slate-800/80">
          <div>
            <p className="text-slate-500 dark:text-slate-400">Net Fee</p>
            <p className="mt-0.5 font-extrabold tabular-nums text-slate-950 dark:text-white">
              {formatINR(netFee)}
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">Balance Due</p>
            <p
              className={`mt-0.5 font-extrabold tabular-nums ${
                remainingAfter > 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-emerald-700 dark:text-emerald-400"
              }`}
            >
              {formatINR(remainingAfter)}
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">Paid Until</p>
            <p className="mt-0.5 font-bold text-slate-900 dark:text-white">
              {formatShortDate(paidUntilPreview)}
            </p>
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
            className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            {en.actions.assignSeat}
          </button>
        </div>
      </form>
    </Modal>
  );
}
