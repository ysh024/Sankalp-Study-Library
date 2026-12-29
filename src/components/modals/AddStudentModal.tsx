"use client";

import React, { useState } from "react";
import { ShieldCheck } from "lucide-react";
import type { IdProofType, Student } from "@/types";
import { Modal } from "@/components/ui/primitives";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { useToast } from "@/components/ui/ToastProvider";
import { useLibraryStore } from "@/lib/data/store";
import { containsFullAadhaar } from "@/lib/domain/rules";
import { isValidIndianMobile, normalizePhoneDigits } from "@/lib/format";
import { en } from "@/i18n/en";

export function AddStudentModal({
  open,
  onClose,
  defaultStatus = "active",
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  defaultStatus?: Student["status"];
  onCreated?: (student: Student) => void;
}) {
  const { state, addStudent, addToWaitingList } = useLibraryStore();
  const toast = useToast();
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [guardianMobile, setGuardianMobile] = useState("");
  const [exam, setExam] = useState("");
  const [address, setAddress] = useState("");
  const [idProofType, setIdProofType] = useState<IdProofType>("none");
  const [idProofLast4, setIdProofLast4] = useState("");
  const [notes, setNotes] = useState("");
  const [waitShiftId, setWaitShiftId] = useState(state.shifts[0]?.id ?? "");
  const [error, setError] = useState("");

  const reset = () => {
    setName("");
    setMobile("");
    setGuardianMobile("");
    setExam("");
    setAddress("");
    setIdProofType("none");
    setIdProofLast4("");
    setNotes("");
    setError("");
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Please enter the student's full name.");
      return;
    }
    if (!isValidIndianMobile(mobile)) {
      setError("Enter a valid 10-digit Indian mobile number (starting with 6–9).");
      return;
    }
    if (guardianMobile.trim() && !isValidIndianMobile(guardianMobile)) {
      setError("Guardian mobile must be a valid 10-digit number (or leave blank).");
      return;
    }
    if (containsFullAadhaar(idProofLast4) || containsFullAadhaar(notes)) {
      setError(en.students.aadhaarGuard);
      return;
    }
    if (idProofType !== "none" && idProofLast4.trim()) {
      const digits = idProofLast4.replace(/\D/g, "");
      if (digits.length !== 4) {
        setError("Enter exactly the last 4 digits of the ID proof (or choose Not needed).");
        return;
      }
    }

    const res = addStudent({
      name: name.trim(),
      mobile: normalizePhoneDigits(mobile).slice(-10),
      guardianMobile: guardianMobile.trim() ? normalizePhoneDigits(guardianMobile).slice(-10) : "",
      exam: exam.trim(),
      address: address.trim(),
      idProofType,
      idProofLast4: idProofType === "none" ? undefined : idProofLast4.replace(/\D/g, "").slice(-4),
      notes: notes.trim(),
      status: defaultStatus,
    });
    if (!res.ok || !res.data) {
      setError(res.error || "Failed to add student.");
      return;
    }
    if (defaultStatus === "waiting" && waitShiftId) {
      addToWaitingList(res.data.id, waitShiftId, notes);
    }
    onCreated?.(res.data);
    toast.success("Student added", `${res.data.name} saved cleanly`);
    handleClose();
  };

  const inputClass =
    "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white";
  const labelClass = "mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300";

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={defaultStatus === "waiting" ? "Add to Waiting List" : "Add New Student"}
      subtitle="Enter student contact details. Full Aadhaar numbers are never stored."
    >
      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Full Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError("");
              }}
              placeholder="e.g. Rohan Verma"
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
              value={mobile}
              onChange={(e) => {
                setMobile(e.target.value.replace(/\D/g, "").slice(0, 10));
                setError("");
              }}
              placeholder="98XXXXXXXX"
              className={`${inputClass} tabular-nums`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Guardian Mobile (optional)</label>
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={guardianMobile}
              onChange={(e) => {
                setGuardianMobile(e.target.value.replace(/\D/g, "").slice(0, 10));
                setError("");
              }}
              placeholder="Parent / guardian"
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass}>Preparing For</label>
            <input
              type="text"
              value={exam}
              onChange={(e) => setExam(e.target.value)}
              placeholder="SSC, UPSC, NEET, Banking..."
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label className={labelClass}>Address / Area</label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Locality / city"
            className={inputClass}
          />
        </div>

        {defaultStatus === "waiting" && (
          <div>
            <label className={labelClass}>Hall Timing</label>
            <CustomSelect
              value={waitShiftId}
              onChange={setWaitShiftId}
              options={state.shifts
                .filter((s) => s.isActive)
                .map((s) => ({
                  value: s.id,
                  label: s.name,
                  description: `${s.startTime}–${s.endTime}`,
                }))}
              ariaLabel="Hall Timing"
            />
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Optional ID Proof (Privacy Safe)
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Document Type
              </label>
              <CustomSelect
                value={idProofType}
                onChange={(v) => {
                  setIdProofType(v as IdProofType);
                  setError("");
                }}
                options={[
                  { value: "none", label: "Not needed" },
                  { value: "aadhaar_last4", label: "Aadhaar (last 4 digits only)" },
                  { value: "student_id", label: "College / Student ID" },
                  { value: "voter_id", label: "Voter ID" },
                  { value: "driving_license", label: "Driving License" },
                  { value: "pan", label: "PAN Card" },
                ]}
                ariaLabel="Document Type"
              />
            </div>
            {idProofType !== "none" && (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Last 4 Digits Only
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  value={idProofLast4}
                  onChange={(e) => {
                    setIdProofLast4(e.target.value);
                    setError("");
                  }}
                  placeholder="e.g. 4829"
                  className={`${inputClass} tabular-nums`}
                />
              </div>
            )}
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">{en.students.aadhaarGuard}</p>
        </div>

        <div>
          <label className={labelClass}>Notes (optional)</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              setError("");
            }}
            placeholder="Seat preference or remarks"
            className={inputClass}
          />
        </div>

        {error && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {en.actions.cancel}
          </button>
          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            {defaultStatus === "waiting" ? "Add to Waiting List" : "Save Student"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
