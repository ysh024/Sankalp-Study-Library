"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, KeyRound, Pause, Play, Shield, Trash2, UserCheck, UserPlus } from "lucide-react";

interface AccountRow {
  id: string;
  name: string;
  email: string;
  role: "owner" | "staff";
  is_active: boolean;
}

export function StaffAccessCard() {
  const [owner, setOwner] = useState<AccountRow | null>(null);
  const [staff, setStaff] = useState<AccountRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [ownerNewPass, setOwnerNewPass] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/staff", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { owner: AccountRow | null; staff: AccountRow | null } | null) => {
        if (cancelled || !json) return;
        setOwner(json.owner);
        setStaff(json.staff);
        if (json.staff) {
          setStaffName(json.staff.name);
          setStaffEmail(json.staff.email);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const flash = (okText: string) => {
    setErr("");
    setMsg(okText);
    setTimeout(() => setMsg(""), 3000);
  };

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    const res = await fetch("/api/auth/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "upsertStaff",
        name: staffName,
        email: staffEmail,
        password: staffPassword || undefined,
      }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string; staff?: AccountRow | null };
    if (!res.ok || !json.ok) {
      setErr(json.error || "Could not save staff account.");
      return;
    }
    setStaff(json.staff ?? null);
    setStaffPassword("");
    flash(staff ? "Staff account updated." : "Staff account assigned.");
  };

  const handleToggleStaff = async () => {
    if (!staff) return;
    const res = await fetch("/api/auth/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggleStaff", isActive: !staff.is_active }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string; staff?: AccountRow | null };
    if (!res.ok || !json.ok) {
      setErr(json.error || "Could not update status.");
      return;
    }
    setStaff(json.staff ?? null);
    flash(json.staff?.is_active ? "Staff access resumed." : "Staff access paused.");
  };

  const handleRemoveStaff = async () => {
    if (!staff) return;
    if (!window.confirm(`Remove staff access for ${staff.name}? They will be signed out immediately.`)) {
      return;
    }
    const res = await fetch("/api/auth/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "removeStaff" }),
    });
    if (res.ok) {
      setStaff(null);
      setStaffName("");
      setStaffEmail("");
      setStaffPassword("");
      flash("Staff account removed. Slot is now open.");
    }
  };

  const handleOwnerPass = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    if (ownerNewPass.length < 8) {
      setErr("New password must be at least 8 characters.");
      return;
    }
    const res = await fetch("/api/auth/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "changeOwnerPassword", newPassword: ownerNewPass }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !json.ok) {
      setErr(json.error || "Could not change password.");
      return;
    }
    setOwnerNewPass("");
    flash("Admin password updated.");
  };

  return (
    <section className="rounded-2xl border border-slate-300/80 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-900 dark:text-white">
            Access Control · Admin + 1 Staff
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Strictly limited to 1 Admin and up to 1 Staff account. Staff cannot view revenue reports or settings.
          </p>
        </div>
        <div className="min-h-[24px]">
          {msg && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5" /> {msg}
            </span>
          )}
        </div>
      </div>

      {err && (
        <p className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
          {err}
        </p>
      )}

      {loading ? (
        <div className="h-28 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Admin Card */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
                <Shield className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-950 dark:text-white">
                  {owner?.name ?? "Admin"} <span className="ml-1 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-800">Admin</span>
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">{owner?.email ?? "—"}</p>
              </div>
            </div>

            <form onSubmit={handleOwnerPass} className="mt-4 space-y-2.5 border-t border-slate-200 pt-3 dark:border-slate-700">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <KeyRound className="h-3.5 w-3.5" /> Change Admin Password
              </label>
              <div className="flex gap-2">
                <input
                  type="password"
                  minLength={8}
                  value={ownerNewPass}
                  onChange={(e) => setOwnerNewPass(e.target.value)}
                  placeholder="New password (min 8 chars)"
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-600 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-600"
                >
                  Update
                </button>
              </div>
            </form>
          </div>

          {/* 1 Staff Slot */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-slate-700">
                  {staff ? <UserCheck className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-950 dark:text-white">
                    Staff Slot <span className="text-xs font-normal text-slate-500">({staff ? "1/1 assigned" : "0/1 open"})</span>
                  </p>
                  {staff && (
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        staff.is_active ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {staff.is_active ? "Active" : "Paused"}
                    </span>
                  )}
                </div>
              </div>

              {staff && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleToggleStaff}
                    title={staff.is_active ? "Pause staff login" : "Resume staff login"}
                    className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    {staff.is_active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveStaff}
                    title="Remove staff account"
                    className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300 dark:hover:bg-rose-900/70"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            <form onSubmit={handleSaveStaff} className="space-y-2.5">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="Staff name"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-600 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                />
                <input
                  type="email"
                  required
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  placeholder="Staff email"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-600 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="password"
                  required={!staff}
                  minLength={staff ? 0 : 8}
                  value={staffPassword}
                  onChange={(e) => setStaffPassword(e.target.value)}
                  placeholder={staff ? "New password (leave blank to keep)" : "Set password (min 8 chars)"}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-600 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-500"
                >
                  {staff ? "Save" : "Assign Staff"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
