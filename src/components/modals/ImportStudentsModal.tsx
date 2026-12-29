"use client";

import React, { useState } from "react";
import * as XLSX from "xlsx";
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Upload } from "lucide-react";
import { Modal } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/ToastProvider";
import { useLibraryStore } from "@/lib/data/store";
import { containsFullAadhaar } from "@/lib/domain/rules";
import { isValidIndianMobile, normalizePhoneDigits } from "@/lib/format";

interface ParsedRow {
  rowNo: number;
  name: string;
  mobile: string;
  guardianMobile: string;
  exam: string;
  address: string;
  idLast4: string;
  error?: string;
}

export function ImportStudentsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { addStudent } = useLibraryStore();
  const toast = useToast();
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [importing, setImporting] = useState(false);

  const downloadSample = () => {
    const ws = XLSX.utils.json_to_sheet([
      {
        Name: "Aarav Sharma",
        Mobile: "9810012345",
        GuardianMobile: "9810099999",
        Exam: "UPSC CSE",
        Address: "Model Town",
        IDLast4: "4829",
      },
      {
        Name: "Priya Verma",
        Mobile: "9820054321",
        GuardianMobile: "",
        Exam: "SSC CGL",
        Address: "Civil Lines",
        IDLast4: "",
      },
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Students");
    XLSX.writeFile(wb, "sankalp-students-template.xlsx");
  };

  const handleFile = async (file: File) => {
    setFileName(file.name);
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: "array" });
    const firstSheet = wb.Sheets[wb.SheetNames[0]];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: "" });

    const parsed: ParsedRow[] = rawRows.map((r, idx) => {
      const getVal = (keys: string[]) => {
        for (const k of keys) {
          const found = Object.keys(r).find((rk) => rk.trim().toLowerCase() === k.toLowerCase());
          if (found !== undefined) return String(r[found]).trim();
        }
        return "";
      };

      const name = getVal(["name", "full name", "student name", "naam"]);
      const rawMobile = getVal(["mobile", "phone", "mobile number"]);
      const mobile = normalizePhoneDigits(rawMobile).slice(-10);
      const rawGuardian = getVal(["guardianmobile", "guardian mobile", "guardian", "parent mobile"]);
      const guardianMobile = rawGuardian ? normalizePhoneDigits(rawGuardian).slice(-10) : "";
      const exam = getVal(["exam", "preparing for", "course"]) || "General Study";
      const address = getVal(["address", "area", "city"]);
      const idLast4 = getVal(["idlast4", "id last 4", "aadhaar last 4", "id"]);

      let error: string | undefined;
      if (!name) error = "Missing name";
      else if (!isValidIndianMobile(mobile)) error = "Invalid 10-digit mobile";
      else if (guardianMobile && !isValidIndianMobile(guardianMobile)) error = "Invalid guardian mobile";
      else if (containsFullAadhaar(idLast4)) error = "Full 12-digit Aadhaar blocked";
      else if (idLast4 && idLast4.replace(/\D/g, "").length !== 4) error = "ID must be last 4 digits";

      return { rowNo: idx + 2, name, mobile, guardianMobile, exam, address, idLast4, error };
    });

    setRows(parsed);
  };

  const validRows = rows.filter((r) => !r.error);
  const invalidCount = rows.length - validRows.length;

  const handleImport = async () => {
    if (validRows.length === 0) return;
    setImporting(true);
    let okCount = 0;
    for (const r of validRows) {
      const res = addStudent({
        name: r.name,
        mobile: r.mobile,
        guardianMobile: r.guardianMobile,
        exam: r.exam,
        address: r.address,
        idProofType: r.idLast4 ? "aadhaar_last4" : "none",
        idProofLast4: r.idLast4 ? r.idLast4.replace(/\D/g, "").slice(-4) : undefined,
        status: "inactive",
      });
      if (res.ok) okCount++;
    }
    setImporting(false);
    toast.success(`Imported ${okCount} student${okCount === 1 ? "" : "s"}`, "Synced to Neon DB");
    setRows([]);
    setFileName("");
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Import Register (Excel / CSV)"
      subtitle="Upload .xlsx or .csv to preview, validate, and bulk-add students into Neon DB"
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            <span>Columns: <strong>Name</strong>, <strong>Mobile</strong>, GuardianMobile, Exam, Address, IDLast4</span>
          </div>
          <button
            type="button"
            onClick={downloadSample}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Download className="h-3.5 w-3.5" /> Template
          </button>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 text-center transition hover:border-indigo-500 hover:bg-indigo-50/40 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-indigo-500 dark:hover:bg-indigo-950/30">
          <Upload className="h-7 w-7 text-indigo-600 dark:text-indigo-400" />
          <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
            {fileName || "Click to choose Excel (.xlsx) or CSV file"}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Full 12-digit Aadhaar numbers and invalid mobiles are automatically flagged
          </p>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
            }}
          />
        </label>

        {rows.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center gap-3 text-xs font-semibold">
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" /> {validRows.length} valid
              </span>
              {invalidCount > 0 && (
                <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400">
                  <AlertCircle className="h-3.5 w-3.5" /> {invalidCount} skipped (errors)
                </span>
              )}
            </div>

            <div className="slim-scroll max-h-56 overflow-auto rounded-xl border border-slate-200 dark:border-slate-700">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <tr>
                    <th className="px-3 py-2">Row</th>
                    <th className="px-3 py-2">Name</th>
                    <th className="px-3 py-2">Mobile</th>
                    <th className="px-3 py-2">Exam</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.slice(0, 50).map((r) => (
                    <tr key={r.rowNo} className={r.error ? "bg-rose-50/70 dark:bg-rose-950/30" : ""}>
                      <td className="px-3 py-1.5 text-slate-500">{r.rowNo}</td>
                      <td className="px-3 py-1.5 font-medium text-slate-900 dark:text-white">{r.name || "—"}</td>
                      <td className="px-3 py-1.5 tabular-nums text-slate-700 dark:text-slate-300">{r.mobile || "—"}</td>
                      <td className="px-3 py-1.5 text-slate-600 dark:text-slate-400">{r.exam}</td>
                      <td className="px-3 py-1.5 font-semibold">
                        {r.error ? (
                          <span className="text-rose-700 dark:text-rose-400">{r.error}</span>
                        ) : (
                          <span className="text-emerald-700 dark:text-emerald-400">Ready</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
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
            type="button"
            disabled={validRows.length === 0 || importing}
            onClick={() => void handleImport()}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {importing ? "Importing..." : `Import ${validRows.length} Students`}
          </button>
        </div>
      </div>
    </Modal>
  );
}
