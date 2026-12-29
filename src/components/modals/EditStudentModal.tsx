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

const ID_PROOF_OPTIONS = [
  { value: "none", label: "Not needed" },
  { value: "aadhaar_last4", label: "Aadhaar (last 4 digits only)" },
  { value: "student_id", label: "College / Student ID" },
  { value: "voter_id", label: "Voter ID" },
  { value: "driving_license", label: "Driving License" },
  { value: "pan", label: "PAN Card" },
];

export function EditStudentModal({
  open,
  onClose,
  student,
}: {
  open: boolean;
  onClose: () => void;
  student: Student | null;
}) {
  const { updateStudent } = useLibraryStore();
  const toast = useToast();

  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [guardianMobile, setGuardianMobile] = useState("");
  const [exam, setExam] = useState("");
  const [address, setAddress] = useState("");
  const [idProofType, setIdProofType] = useState<IdProofType>("none");
  const [idProofLast4, setIdProofLast4] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [initId, setInitId] = useState<string | null>(null);

  if (open && student && initId !== student.id) {
    setInitId(student.id);
    setName(student.name);
    setMobile(student.mobile);
    setGuardianMobile(student.guardianMobile || "");
    setExam(student.exam || "");
    setAddress(student.address || "");
    setIdProofType(student.idProofType || "none");
    setIdProofLast4(student.idProofLast4 || "");
    setNotes(student.notes || "");
    setError("");
  }
  if (!open && initId !== null) {
    setInitId(null);
  }

  if (!student) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Student name is required.");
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
    if (idProofType !== "none" && idProofLast4.trim() && idProofLast4.replace(/\D/g, "").length !== 4) {
      setError("Enter exactly the last 4 digits of the ID proof.");
      return;
    }

    const res = updateStudent(student.id, {
      name: name.trim(),
      mobile: normalizePhoneDigits(mobile).slice(-10),
      guardianMobile: guardianMobile.trim() ? normalizePhoneDigits(guardianMobile).slice(-10) : "",
      exam: exam.trim() || "General Study",
      address: address.trim(),
      idProofType,
      idProofLast4: idProofType === "none" ? "" : idProofLast4.replace(/\D/g, "").slice(-4),
      notes: notes.trim(),
    });
    if (!res.ok) {
      setError(res.error || "Could not update student.");
      return;
    }
    toast.success("Student updated", `${name.trim()} saved to database`);
    onClose();
  };

  const inputClass =
    "h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-950 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white";
  const labelClass = "mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300";

  return (
    <Modal open={open} onClose={onClose} title="Edit Student Profile" subtitle={`ID: ${student.id}`} maxWidth="max-w-xl">
      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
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
            <label className={labelClass}>Guardian Mobile</label>
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={guardianMobile}
              onChange={(e) => {
                setGuardianMobile(e.target.value.replace(/\D/g, "").slice(0, 10));
                setError("");
              }}
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass}>Preparing For</label>
            <input
              type="text"
              value={exam}
              onChange={(e) => setExam(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Address / Area</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Optional ID Proof
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <CustomSelect
              value={idProofType}
              onChange={(v) => setIdProofType(v as IdProofType)}
              options={ID_PROOF_OPTIONS}
              ariaLabel="ID Proof Type"
            />
            {idProofType !== "none" && (
              <input
                type="text"
                inputMode="numeric"
                maxLength={12}
                value={idProofLast4}
                onChange={(e) => {
                  setIdProofLast4(e.target.value);
                  setError("");
                }}
                placeholder="Last 4 digits"
                className={`${inputClass} tabular-nums`}
              />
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
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Save Changes
          </button>
        </div>
      </form>
    </Modal>
  );
}
