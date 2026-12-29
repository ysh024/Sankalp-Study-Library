"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, RotateCcw, Save } from "lucide-react";
import { useLibraryStore } from "@/lib/data/store";
import { OwnerOnlyNotice } from "@/components/ui/primitives";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { StaffAccessCard } from "@/components/settings/StaffAccessCard";
import { formatINR } from "@/lib/format";
import { en } from "@/i18n/en";

export default function SettingsPage() {
  const router = useRouter();
  const {
    state,
    updateSettings,
    updateShift,
    toggleSeatActive,
    updateSeatLabel,
    resetDemoData,
    dbMode,
  } = useLibraryStore();

  const [savedMsg, setSavedMsg] = useState("");
  const [seatMsg, setSeatMsg] = useState("");

  // Local draft state so typing doesn't spam Neon DB on every keystroke
  const [draftName, setDraftName] = useState(state.settings.libraryName);
  const [draftAddress, setDraftAddress] = useState(state.settings.address);
  const [draftPhone, setDraftPhone] = useState(state.settings.phone);
  const [draftLanguage, setDraftLanguage] = useState(state.settings.language);
  const [draftDueDays, setDraftDueDays] = useState(String(state.settings.dueWarningDays));
  const [draftAbsenceDays, setDraftAbsenceDays] = useState(String(state.settings.absenceAlertDays));
  const [draftReleaseDays, setDraftReleaseDays] = useState(
    String(state.settings.releaseSuggestOverdueDays)
  );
  const [draftShifts, setDraftShifts] = useState<
    Record<string, { name: string; startTime: string; endTime: string; monthlyFee: string }>
  >({});

  if (state.role !== "owner") {
    return <OwnerOnlyNotice onSwitchOwner={() => router.push("/")} />;
  }

  const flashSaved = (text = en.settings.saved) => {
    setSavedMsg(text);
    setTimeout(() => setSavedMsg(""), 2500);
  };

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      libraryName: draftName.trim() || state.settings.libraryName,
      address: draftAddress.trim(),
      phone: draftPhone.trim(),
      language: draftLanguage,
    });
    flashSaved("Library details saved");
  };

  const handleSaveThresholds = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      dueWarningDays: Math.max(1, Math.min(30, Number(draftDueDays) || 5)),
      absenceAlertDays: Math.max(2, Math.min(60, Number(draftAbsenceDays) || 7)),
      releaseSuggestOverdueDays: Math.max(3, Math.min(90, Number(draftReleaseDays) || 10)),
    });
    flashSaved("Alert rules saved");
  };

  const getShiftDraft = (shift: (typeof state.shifts)[number]) =>
    draftShifts[shift.id] ?? {
      name: shift.name,
      startTime: shift.startTime,
      endTime: shift.endTime,
      monthlyFee: String(shift.monthlyFee),
    };

  const inputClass =
    "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white";
  const labelClass = "mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            {en.settings.title}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{en.settings.subtitle}</p>
        </div>
        <div className="flex min-h-[34px] items-center gap-2">
          <span
            className={`inline-flex min-w-[148px] items-center justify-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 transition-opacity dark:bg-emerald-950 dark:text-emerald-300 ${
              savedMsg ? "opacity-100" : "pointer-events-none opacity-0"
            }`}
          >
            <Check className="h-3.5 w-3.5" />
            {savedMsg || en.settings.saved}
          </span>
          {dbMode !== "neon" && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm(en.settings.resetConfirm)) resetDemoData();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {en.settings.resetDemo}
            </button>
          )}
        </div>
      </div>

      {/* Access Control: 1 Admin + Max 1 Staff */}
      {dbMode === "neon" && <StaffAccessCard />}

      {/* General & Thresholds */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <form
          onSubmit={handleSaveGeneral}
          className="space-y-3.5 rounded-2xl border border-slate-300/80 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-900 dark:text-white">
              {en.settings.general}
            </h2>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              <Save className="h-3.5 w-3.5" /> Save Details
            </button>
          </div>
          <div>
            <label className={labelClass}>Library Name</label>
            <input
              type="text"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Address (printed on receipts)</label>
            <input
              type="text"
              value={draftAddress}
              onChange={(e) => setDraftAddress(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Owner Phone</label>
              <input
                type="tel"
                value={draftPhone}
                onChange={(e) => setDraftPhone(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{en.settings.language}</label>
              <CustomSelect
                value={draftLanguage}
                onChange={(v) => setDraftLanguage(v as "en" | "hi")}
                options={[
                  { value: "en", label: "English", description: "Default interface language" },
                  { value: "hi", label: "Hindi", description: "Coming soon", disabled: true },
                ]}
                ariaLabel="Language"
              />
            </div>
          </div>
        </form>

        <form
          onSubmit={handleSaveThresholds}
          className="space-y-3.5 rounded-2xl border border-slate-300/80 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-900 dark:text-white">
              {en.settings.thresholds}
            </h2>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              <Save className="h-3.5 w-3.5" /> Save Rules
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className={labelClass}>Due Soon (days)</label>
              <input
                type="number"
                min={1}
                max={30}
                value={draftDueDays}
                onChange={(e) => setDraftDueDays(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClass}>Absence Alert (d)</label>
              <input
                type="number"
                min={2}
                max={60}
                value={draftAbsenceDays}
                onChange={(e) => setDraftAbsenceDays(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClass}>Release Suggest (d)</label>
              <input
                type="number"
                min={3}
                max={90}
                value={draftReleaseDays}
                onChange={(e) => setDraftReleaseDays(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
          </div>
          <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            Currency: <strong>INR (₹)</strong> · Timezone: <strong>Asia/Kolkata (IST)</strong>. Changes update seat map colors and smart alerts immediately after saving.
          </p>
        </form>
      </div>

      {/* Library Timing & Fee */}
      <section className="rounded-2xl border border-slate-300/80 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-900 dark:text-white">
            {en.settings.shifts}
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Single hall timing (click Save to apply to Neon DB)
          </span>
        </div>
        <div className="space-y-3">
          {state.shifts.map((shift) => {
            const d = getShiftDraft(shift);
            return (
              <form
                key={shift.id}
                onSubmit={(e) => {
                  e.preventDefault();
                  updateShift(shift.id, {
                    name: d.name.trim() || shift.name,
                    startTime: d.startTime,
                    endTime: d.endTime,
                    monthlyFee: Math.max(0, Number(d.monthlyFee) || 0),
                  });
                  flashSaved("Timing & fee saved");
                }}
                className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-5 sm:items-end dark:border-slate-700 dark:bg-slate-800/60"
              >
                <div>
                  <label className={labelClass}>Schedule Name</label>
                  <input
                    type="text"
                    value={d.name}
                    onChange={(e) =>
                      setDraftShifts((prev) => ({
                        ...prev,
                        [shift.id]: { ...d, name: e.target.value },
                      }))
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Start Time</label>
                  <input
                    type="time"
                    value={d.startTime}
                    onChange={(e) =>
                      setDraftShifts((prev) => ({
                        ...prev,
                        [shift.id]: { ...d, startTime: e.target.value },
                      }))
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>End Time</label>
                  <input
                    type="time"
                    value={d.endTime}
                    onChange={(e) =>
                      setDraftShifts((prev) => ({
                        ...prev,
                        [shift.id]: { ...d, endTime: e.target.value },
                      }))
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Monthly Fee ({formatINR(Number(d.monthlyFee) || 0)})</label>
                  <input
                    type="number"
                    min={0}
                    value={d.monthlyFee}
                    onChange={(e) =>
                      setDraftShifts((prev) => ({
                        ...prev,
                        [shift.id]: { ...d, monthlyFee: e.target.value },
                      }))
                    }
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex h-[38px] items-center justify-center gap-1.5 rounded-xl bg-slate-950 px-3.5 text-xs font-bold text-white hover:bg-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                >
                  <Save className="h-3.5 w-3.5" /> Save
                </button>
              </form>
            );
          })}
        </div>
      </section>

      {/* Seat Labels & Active Status */}
      <section className="rounded-2xl border border-slate-300/80 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-900 dark:text-white">
              {en.settings.seatLabels}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Edit seat labels if your physical stickers differ (saves on blur). Toggle free seats off when under repair.
            </p>
          </div>
          <div className="min-h-[20px]">
            <span
              className={`text-xs font-medium text-amber-800 transition-opacity dark:text-amber-300 ${
                seatMsg ? "opacity-100" : "opacity-0"
              }`}
            >
              {seatMsg || " "}
            </span>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-9">
          {state.seats.map((seat) => (
            <div
              key={seat.id}
              className={`rounded-xl border p-2 text-center ${
                seat.isActive
                  ? "border-slate-200 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-800/70"
                  : "border-dashed border-slate-300 bg-slate-100 dark:border-slate-600 dark:bg-slate-800/30"
              }`}
            >
              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                Row {seat.row}
              </span>
              <input
                type="text"
                defaultValue={seat.displayLabel}
                onBlur={(e) => {
                  const val = e.target.value.trim();
                  if (val && val !== seat.displayLabel) {
                    updateSeatLabel(seat.id, val);
                    setSeatMsg(`Seat ${val} label saved.`);
                    setTimeout(() => setSeatMsg(""), 2500);
                  }
                }}
                className="mt-0.5 w-full rounded-md border border-slate-200 bg-white px-1 py-0.5 text-center text-xs font-semibold text-slate-900 focus:border-indigo-600 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={() => {
                  const res = toggleSeatActive(seat.id);
                  setSeatMsg(res.ok ? `Seat ${seat.displayLabel} updated.` : res.error || "");
                  setTimeout(() => setSeatMsg(""), 3000);
                }}
                className={`mt-1 w-full rounded-md py-0.5 text-[10px] font-semibold ${
                  seat.isActive
                    ? "text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/60"
                    : "text-slate-600 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-slate-700"
                }`}
              >
                {seat.isActive ? "Active" : "Off"}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
