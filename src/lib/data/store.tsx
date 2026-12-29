"use client";

import React, { createContext, useCallback, useContext, useEffect, useSyncExternalStore } from "react";
import type {
  AssignSeatInput,
  LibrarySettings,
  LibraryState,
  Payment,
  RecordPaymentInput,
  Shift,
  Student,
  UserRole,
} from "@/types";
import { createSeedState } from "./seed";
import {
  computePaymentSettlement,
  containsFullAadhaar,
  findSeatOverlap,
  findStudentOverlap,
  getPlanDurationDays,
} from "../domain/rules";
import { addDaysISO, getTodayISO } from "../format";

const STORAGE_KEY = "sankalp-library-state-v1";
const SERVER_SNAPSHOT_DATE = "2026-12-28";

export type DbMode = "loading" | "neon" | "mock";
export type AuthStatus = "loading" | "needsSetup" | "unauthenticated" | "authenticated";

export interface AuthUser {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
}

interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

interface LibraryContextValue {
  state: LibraryState;
  hydrated: boolean;
  dbMode: DbMode;
  authStatus: AuthStatus;
  currentUser: AuthUser | null;
  isSyncing: boolean;
  syncError: string | null;
  todayISO: string;
  setRole: (role: UserRole) => void;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<void>;
  updateSettings: (patch: Partial<LibrarySettings>) => void;
  updateShift: (shiftId: string, patch: Partial<Omit<Shift, "id">>) => ActionResult;
  addShift: (input: Omit<Shift, "id">) => ActionResult;
  toggleSeatActive: (seatId: string) => ActionResult;
  updateSeatLabel: (seatId: string, label: string) => ActionResult;
  addStudent: (
    input: Omit<Student, "id" | "status" | "joinedOn"> & { status?: Student["status"] }
  ) => ActionResult<Student>;
  updateStudent: (studentId: string, patch: Partial<Omit<Student, "id">>) => ActionResult;
  assignSeat: (input: AssignSeatInput) => ActionResult<{ allotmentId: string; receipt?: Payment }>;
  changeSeat: (allotmentId: string, newSeatId: string) => ActionResult;
  releaseSeat: (allotmentId: string) => ActionResult;
  recordPayment: (
    input: RecordPaymentInput
  ) => ActionResult<{ payment: Payment; advancesPaidUntil: boolean; remainingAfter: number }>;
  addToWaitingList: (studentId: string, shiftId: string, notes?: string) => ActionResult;
  removeFromWaitingList: (entryId: string, status?: "cancelled" | "assigned") => void;
  toggleAttendance: (studentId: string, source?: "qr" | "manual") => ActionResult<{ checkedIn: boolean }>;
  resetDemoData: () => void;
  refreshFromServer: () => Promise<void>;
}

const baseEmptySeed = createSeedState(SERVER_SNAPSHOT_DATE);
const serverSnapshot: LibraryState = {
  ...baseEmptySeed,
  students: [],
  allotments: [],
  payments: [],
  attendance: [],
  waitingList: [],
  seats: baseEmptySeed.seats.map((s) => ({ ...s, isActive: true })),
};
let clientSnapshot: LibraryState | null = null;
let clientTodayISO: string | null = null;
let currentDbMode: DbMode = "loading";
let currentAuthStatus: AuthStatus = "loading";
let currentUserRef: AuthUser | null = null;
let currentSyncError: string | null = null;
let pendingActions = 0;
let actionQueue: Promise<void> = Promise.resolve();
let loadStarted = false;
const listeners = new Set<() => void>();

function ensureClientSnapshot(): LibraryState {
  if (clientSnapshot) return clientSnapshot;
  clientTodayISO = getTodayISO();
  // Start with clean empty 72-seat shell when loading from server; fallback to seed only if mock mode
  const empty = createSeedState(clientTodayISO);
  clientSnapshot = {
    ...empty,
    students: [],
    allotments: [],
    payments: [],
    attendance: [],
    waitingList: [],
    seats: empty.seats.map((s) => ({ ...s, isActive: true })),
  };
  return clientSnapshot;
}

function getClientSnapshot(): LibraryState {
  return ensureClientSnapshot();
}

function getServerSnapshot(): LibraryState {
  return serverSnapshot;
}

function getHydratedClient(): boolean {
  return true;
}

function getHydratedServer(): boolean {
  return false;
}

function getTodayClient(): string {
  if (!clientTodayISO) clientTodayISO = getTodayISO();
  return clientTodayISO;
}

function getTodayServer(): string {
  return SERVER_SNAPSHOT_DATE;
}

function getDbModeSnapshot(): DbMode {
  return currentDbMode;
}

function getAuthStatusSnapshot(): AuthStatus {
  return currentAuthStatus;
}

function getCurrentUserSnapshot(): AuthUser | null {
  return currentUserRef;
}

function getSyncErrorSnapshot(): string | null {
  return currentSyncError;
}

function getIsSyncingSnapshot(): boolean {
  return pendingActions > 0;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emit(): void {
  for (const listener of listeners) listener();
}

function commitState(updater: (prev: LibraryState) => LibraryState): void {
  const prev = ensureClientSnapshot();
  const next = updater(prev);
  if (next === prev) return;
  clientSnapshot = next;
  if (currentDbMode === "mock") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
  emit();
}

async function fetchServerState(): Promise<void> {
  try {
    const authRes = await fetch("/api/auth/me", { cache: "no-store" });
    const authJson = (await authRes.json()) as {
      mode: "neon" | "mock";
      authenticated: boolean;
      needsSetup: boolean;
      user: AuthUser | null;
    };

    if (authJson.mode === "mock") {
      currentDbMode = "mock";
      currentAuthStatus = "authenticated";
      currentUserRef = authJson.user;
      currentSyncError = null;
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as LibraryState;
          if (parsed && Array.isArray(parsed.seats) && parsed.seats.length === 72) {
            clientSnapshot = parsed;
            emit();
            return;
          }
        }
      } catch {
        // ignore
      }
      clientSnapshot = createSeedState(getTodayISO());
      emit();
      return;
    }

    currentDbMode = "neon";
    if (!authJson.authenticated || !authJson.user) {
      currentUserRef = null;
      currentAuthStatus = authJson.needsSetup ? "needsSetup" : "unauthenticated";
      currentSyncError = null;
      emit();
      return;
    }

    currentUserRef = authJson.user;
    currentAuthStatus = "authenticated";

    const res = await fetch("/api/state", { cache: "no-store" });
    if (res.status === 401) {
      currentUserRef = null;
      currentAuthStatus = "unauthenticated";
      emit();
      return;
    }
    if (!res.ok) throw new Error("Failed to load database state.");
    const json = (await res.json()) as { mode: "neon" | "mock"; state: LibraryState | null };
    if (json.mode === "neon" && json.state) {
      currentSyncError = null;
      clientSnapshot = { ...json.state, role: authJson.user.role };
      emit();
    }
  } catch (err) {
    currentSyncError = err instanceof Error ? err.message : "Database connection failed.";
    currentDbMode = "neon";
    emit();
  }
}

function sendAction(payload: Record<string, unknown>, fallbackSnapshot?: LibraryState): Promise<void> {
  if (currentDbMode !== "neon") return Promise.resolve();
  pendingActions++;
  emit();

  // Strictly serialize writes in FIFO order so rapid clicks never race or overwrite newer state
  actionQueue = actionQueue.then(async () => {
    try {
      const res = await fetch("/api/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string; state?: LibraryState };
      if (!res.ok || !json.ok) {
        currentSyncError = json.error || "Database rejected this change.";
        if (fallbackSnapshot) clientSnapshot = fallbackSnapshot;
        emit();
        return;
      }
      if (json.state) {
        const currentRole = currentUserRef?.role ?? clientSnapshot?.role ?? "owner";
        clientSnapshot = { ...json.state, role: currentRole };
        currentSyncError = null;
        emit();
      }
    } catch (err) {
      currentSyncError = err instanceof Error ? err.message : "Network error saving to Neon.";
      if (fallbackSnapshot) clientSnapshot = fallbackSnapshot;
      emit();
    } finally {
      pendingActions = Math.max(0, pendingActions - 1);
      emit();
    }
  });
  return actionQueue;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function LibraryStoreProvider({ children }: { children: React.ReactNode }) {
  const state = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
  const hydrated = useSyncExternalStore(subscribe, getHydratedClient, getHydratedServer);
  const todayISO = useSyncExternalStore(subscribe, getTodayClient, getTodayServer);
  const dbMode = useSyncExternalStore(subscribe, getDbModeSnapshot, () => "loading" as DbMode);
  const authStatus = useSyncExternalStore(subscribe, getAuthStatusSnapshot, () => "loading" as AuthStatus);
  const currentUser = useSyncExternalStore(subscribe, getCurrentUserSnapshot, () => null);
  const isSyncing = useSyncExternalStore(subscribe, getIsSyncingSnapshot, () => false);
  const syncError = useSyncExternalStore(subscribe, getSyncErrorSnapshot, () => null);

  useEffect(() => {
    if (!loadStarted) {
      loadStarted = true;
      void fetchServerState();
    }
  }, []);

  // Auto-sync live Neon DB when tab regains focus (keeps Admin & Staff screens in sync!)
  useEffect(() => {
    const onFocus = () => {
      if (currentDbMode === "neon" && currentAuthStatus === "authenticated" && pendingActions === 0) {
        void fetchServerState();
      }
    };
    window.addEventListener("focus", onFocus);
    const onVis = () => {
      if (document.visibilityState === "visible") onFocus();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  const refreshFromServer = useCallback(async () => {
    await fetchServerState();
  }, []);

  const refreshAuth = useCallback(async () => {
    await fetchServerState();
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    currentUserRef = null;
    currentAuthStatus = "unauthenticated";
    clientSnapshot = null;
    emit();
  }, []);

  const setRole = useCallback((role: UserRole) => {
    commitState((prev) => ({ ...prev, role }));
  }, []);

  const updateSettings = useCallback((patch: Partial<LibrarySettings>) => {
    const prevSnap = ensureClientSnapshot();
    commitState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
    void sendAction({ type: "updateSettings", patch }, prevSnap);
  }, []);

  const updateShift = useCallback((shiftId: string, patch: Partial<Omit<Shift, "id">>): ActionResult => {
    if (patch.monthlyFee !== undefined && patch.monthlyFee < 0) {
      return { ok: false, error: "Fee cannot be negative." };
    }
    const prevSnap = ensureClientSnapshot();
    commitState((prev) => ({
      ...prev,
      shifts: prev.shifts.map((s) => (s.id === shiftId ? { ...s, ...patch } : s)),
    }));
    void sendAction({ type: "updateShift", shiftId, patch }, prevSnap);
    return { ok: true };
  }, []);

  const addShift = useCallback((input: Omit<Shift, "id">): ActionResult => {
    if (!input.name.trim()) return { ok: false, error: "Shift name is required." };
    const prevSnap = ensureClientSnapshot();
    commitState((prev) => ({
      ...prev,
      shifts: [...prev.shifts, { ...input, id: makeId("shift"), name: input.name.trim() }],
    }));
    void sendAction({ type: "addShift", input }, prevSnap);
    return { ok: true };
  }, []);

  const toggleSeatActive = useCallback((seatId: string): ActionResult => {
    const prevSnap = ensureClientSnapshot();
    let error: string | undefined;
    commitState((prev) => {
      const seat = prev.seats.find((s) => s.id === seatId);
      if (!seat) {
        error = "Seat not found.";
        return prev;
      }
      if (seat.isActive) {
        const hasActive = prev.allotments.some((a) => a.seatId === seatId && a.endDate === null);
        if (hasActive) {
          error = "Release active allotment(s) on this seat before disabling it.";
          return prev;
        }
      }
      return {
        ...prev,
        seats: prev.seats.map((s) => (s.id === seatId ? { ...s, isActive: !s.isActive } : s)),
      };
    });
    if (error) return { ok: false, error };
    void sendAction({ type: "toggleSeatActive", seatId }, prevSnap);
    return { ok: true };
  }, []);

  const updateSeatLabel = useCallback((seatId: string, label: string): ActionResult => {
    const trimmed = label.trim();
    if (!trimmed) return { ok: false, error: "Seat label cannot be empty." };
    const prevSnap = ensureClientSnapshot();
    commitState((prev) => ({
      ...prev,
      seats: prev.seats.map((s) => (s.id === seatId ? { ...s, displayLabel: trimmed } : s)),
    }));
    void sendAction({ type: "updateSeatLabel", seatId, label: trimmed }, prevSnap);
    return { ok: true };
  }, []);

  const addStudent = useCallback(
    (
      input: Omit<Student, "id" | "status" | "joinedOn"> & { status?: Student["status"] }
    ): ActionResult<Student> => {
      if (!input.name.trim()) return { ok: false, error: "Student name is required." };
      if (!input.mobile.trim()) return { ok: false, error: "Mobile number is required." };
      if (containsFullAadhaar(input.idProofLast4 || "") || containsFullAadhaar(input.notes || "")) {
        return {
          ok: false,
          error: "Full 12-digit Aadhaar numbers are not allowed. Store only the last 4 digits.",
        };
      }
      const prevSnap = ensureClientSnapshot();
      const cleanLast4 = input.idProofLast4 ? input.idProofLast4.replace(/\D/g, "").slice(-4) : undefined;
      const newStudent: Student = {
        ...input,
        id: makeId("stu"),
        name: input.name.trim(),
        mobile: input.mobile.trim(),
        guardianMobile: input.guardianMobile.trim(),
        address: input.address.trim(),
        exam: input.exam.trim() || "General Study",
        joinedOn: getTodayISO(),
        status: input.status ?? "active",
        idProofLast4: cleanLast4 || undefined,
      };
      commitState((prev) => ({ ...prev, students: [newStudent, ...prev.students] }));
      void sendAction({ type: "addStudent", id: newStudent.id, input }, prevSnap);
      return { ok: true, data: newStudent };
    },
    []
  );

  const updateStudent = useCallback(
    (studentId: string, patch: Partial<Omit<Student, "id">>): ActionResult => {
      if (containsFullAadhaar(patch.idProofLast4 || "") || containsFullAadhaar(patch.notes || "")) {
        return {
          ok: false,
          error: "Full 12-digit Aadhaar numbers are not allowed. Store only the last 4 digits.",
        };
      }
      const prevSnap = ensureClientSnapshot();
      commitState((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.id === studentId
            ? {
                ...s,
                ...patch,
                idProofLast4:
                  patch.idProofLast4 !== undefined
                    ? patch.idProofLast4.replace(/\D/g, "").slice(-4) || undefined
                    : s.idProofLast4,
              }
            : s
        ),
      }));
      void sendAction({ type: "updateStudent", studentId, patch }, prevSnap);
      return { ok: true };
    },
    []
  );

  const assignSeat = useCallback(
    (input: AssignSeatInput): ActionResult<{ allotmentId: string; receipt?: Payment }> => {
      const prevSnap = ensureClientSnapshot();
      let result: ActionResult<{ allotmentId: string; receipt?: Payment }> = { ok: true };
      let createdStudentId: string | undefined;

      if (input.newStudent) {
        if (!input.newStudent.name.trim() || !input.newStudent.mobile.trim()) {
          return { ok: false, error: "Student name and mobile number are required." };
        }
        if (containsFullAadhaar(input.newStudent.idProofLast4 || "")) {
          return { ok: false, error: "Never store a full 12-digit Aadhaar number." };
        }
      }

      commitState((prev) => {
        const seat = prev.seats.find((s) => s.id === input.seatId);
        const shift = prev.shifts.find((s) => s.id === input.shiftId);
        if (!seat || !shift) {
          result = { ok: false, error: "Invalid seat or shift." };
          return prev;
        }
        if (!seat.isActive) {
          result = { ok: false, error: "This seat is disabled." };
          return prev;
        }

        const seatConflict = findSeatOverlap(seat.id, shift.id, prev.allotments, prev.shifts);
        if (seatConflict) {
          const otherStudent = prev.students.find((s) => s.id === seatConflict.studentId);
          result = {
            ok: false,
            error: `Seat ${seat.displayLabel} overlaps with ${otherStudent?.name ?? "another student"}.`,
          };
          return prev;
        }

        let studentId = input.studentId;
        let nextStudents = prev.students;
        if (!studentId && input.newStudent) {
          const newStu: Student = {
            ...input.newStudent,
            id: makeId("stu"),
            name: input.newStudent.name.trim(),
            mobile: input.newStudent.mobile.trim(),
            exam: input.newStudent.exam.trim() || "General Study",
            idProofLast4: input.newStudent.idProofLast4
              ? input.newStudent.idProofLast4.replace(/\D/g, "").slice(-4) || undefined
              : undefined,
            joinedOn: input.startDate || getTodayISO(),
            status: "active",
          };
          studentId = newStu.id;
          createdStudentId = newStu.id;
          nextStudents = [newStu, ...prev.students];
        } else if (studentId) {
          const stuConflict = findStudentOverlap(studentId, shift.id, prev.allotments, prev.shifts);
          if (stuConflict) {
            const otherSeat = prev.seats.find((s) => s.id === stuConflict.seatId);
            result = {
              ok: false,
              error: `Student already holds overlapping Seat ${otherSeat?.displayLabel ?? ""}.`,
            };
            return prev;
          }
          nextStudents = prev.students.map((s) =>
            s.id === studentId ? { ...s, status: "active" as const } : s
          );
        }

        if (!studentId) {
          result = { ok: false, error: "Select or create a student." };
          return prev;
        }

        const periodDays = getPlanDurationDays(input.planType, input.customDays);
        const periodMonths =
          input.planType === "quarterly"
            ? 3
            : input.planType === "monthly"
              ? 1
              : Math.max(1, Math.round(periodDays / 30));
        const feeAmount =
          input.planType === "quarterly"
            ? shift.monthlyFee * 3
            : input.planType === "custom"
              ? Math.round((shift.monthlyFee / 30) * periodDays)
              : shift.monthlyFee;
        const discount = Math.max(0, Math.min(feeAmount, input.discount || 0));
        const netFee = Math.max(0, feeAmount - discount);
        const startDate = input.startDate || getTodayISO();
        const periodEnd = addDaysISO(startDate, periodDays);
        const paidNow = Math.max(0, input.initialPayment || 0);
        const settled = paidNow >= netFee;

        const allotmentId = makeId("alot");
        const newAllotment = {
          id: allotmentId,
          studentId,
          seatId: seat.id,
          shiftId: shift.id,
          startDate,
          endDate: null,
          planType: input.planType,
          periodMonths,
          periodDays,
          feeAmount,
          discount,
          paidUntil: settled ? periodEnd : startDate,
          pendingPeriodStart: settled ? undefined : startDate,
          pendingPeriodEnd: settled ? undefined : periodEnd,
        };

        let nextPayments = prev.payments;
        let nextCounter = prev.receiptCounter;
        let receipt: Payment | undefined;
        if (paidNow > 0) {
          receipt = {
            id: makeId("pay"),
            allotmentId,
            studentId,
            amount: paidNow,
            mode: input.paymentMode,
            periodStart: startDate,
            periodEnd,
            paidAt: new Date().toISOString(),
            receiptNo: `SSL-${nextCounter}`,
            recordedBy: prev.role === "owner" ? "Owner" : "Staff",
            notes: settled ? "Seat allotment payment" : "Partial allotment payment",
            isPartial: !settled,
          };
          nextPayments = [receipt, ...prev.payments];
          nextCounter++;
        }

        const nextWaiting = prev.waitingList.map((w) =>
          w.studentId === studentId && w.status === "waiting"
            ? { ...w, status: "assigned" as const }
            : w
        );

        result = { ok: true, data: { allotmentId, receipt } };
        return {
          ...prev,
          students: nextStudents,
          allotments: [...prev.allotments, newAllotment],
          payments: nextPayments,
          waitingList: nextWaiting,
          receiptCounter: nextCounter,
        };
      });

      if (result.ok && result.data) {
        void sendAction(
          {
            type: "assignSeat",
            id: result.data.allotmentId,
            newStudentId: createdStudentId,
            input,
            role: prevSnap.role,
          },
          prevSnap
        );
      }
      return result;
    },
    []
  );

  const changeSeat = useCallback((allotmentId: string, newSeatId: string): ActionResult => {
    const prevSnap = ensureClientSnapshot();
    let error: string | undefined;
    commitState((prev) => {
      const allotment = prev.allotments.find((a) => a.id === allotmentId && a.endDate === null);
      const targetSeat = prev.seats.find((s) => s.id === newSeatId);
      if (!allotment || !targetSeat) {
        error = "Allotment or target seat not found.";
        return prev;
      }
      if (!targetSeat.isActive) {
        error = "Target seat is disabled.";
        return prev;
      }
      const conflict = findSeatOverlap(newSeatId, allotment.shiftId, prev.allotments, prev.shifts, allotmentId);
      if (conflict) {
        error = `Seat ${targetSeat.displayLabel} is already occupied.`;
        return prev;
      }
      return {
        ...prev,
        allotments: prev.allotments.map((a) =>
          a.id === allotmentId ? { ...a, seatId: newSeatId } : a
        ),
      };
    });
    if (error) return { ok: false, error };
    void sendAction({ type: "changeSeat", allotmentId, newSeatId }, prevSnap);
    return { ok: true };
  }, []);

  const releaseSeat = useCallback((allotmentId: string): ActionResult => {
    const prevSnap = ensureClientSnapshot();
    commitState((prev) => {
      const target = prev.allotments.find((a) => a.id === allotmentId);
      if (!target) return prev;
      const nextAllotments = prev.allotments.map((a) =>
        a.id === allotmentId ? { ...a, endDate: getTodayISO() } : a
      );
      const stillHasSeat = nextAllotments.some(
        (a) => a.studentId === target.studentId && a.endDate === null
      );
      const nextStudents = stillHasSeat
        ? prev.students
        : prev.students.map((s) =>
            s.id === target.studentId ? { ...s, status: "inactive" as const } : s
          );
      return { ...prev, allotments: nextAllotments, students: nextStudents };
    });
    void sendAction({ type: "releaseSeat", allotmentId }, prevSnap);
    return { ok: true };
  }, []);

  const recordPayment = useCallback(
    (
      input: RecordPaymentInput
    ): ActionResult<{ payment: Payment; advancesPaidUntil: boolean; remainingAfter: number }> => {
      if (input.amount <= 0) {
        return { ok: false, error: "Payment amount must be greater than ₹0." };
      }
      const prevSnap = ensureClientSnapshot();
      let result: ActionResult<{
        payment: Payment;
        advancesPaidUntil: boolean;
        remainingAfter: number;
      }> = { ok: false, error: "Allotment not found." };

      commitState((prev) => {
        const allotment = prev.allotments.find((a) => a.id === input.allotmentId);
        if (!allotment) {
          result = { ok: false, error: "Allotment not found." };
          return prev;
        }
        const settlement = computePaymentSettlement({
          allotment,
          existingPayments: prev.payments,
          newAmount: input.amount,
          discountOverride: input.discount,
          periodStart: input.periodStart,
          periodEnd: input.periodEnd,
        });

        const payment: Payment = {
          id: makeId("pay"),
          allotmentId: allotment.id,
          studentId: allotment.studentId,
          amount: Math.round(input.amount),
          mode: input.mode,
          periodStart: settlement.periodStart,
          periodEnd: settlement.periodEnd,
          paidAt: new Date().toISOString(),
          receiptNo: `SSL-${prev.receiptCounter}`,
          recordedBy: prev.role === "owner" ? "Owner" : "Staff",
          notes:
            input.notes?.trim() || (settlement.advancesPaidUntil ? "Fee settled" : "Partial payment"),
          isPartial: !settlement.advancesPaidUntil,
        };

        const nextAllotments = prev.allotments.map((a) => {
          if (a.id !== allotment.id) return a;
          return {
            ...a,
            discount: input.discount !== undefined ? Math.max(0, input.discount) : a.discount,
            paidUntil: settlement.nextPaidUntil,
            pendingPeriodStart: settlement.advancesPaidUntil ? undefined : settlement.periodStart,
            pendingPeriodEnd: settlement.advancesPaidUntil ? undefined : settlement.periodEnd,
          };
        });

        result = {
          ok: true,
          data: {
            payment,
            advancesPaidUntil: settlement.advancesPaidUntil,
            remainingAfter: settlement.remainingAfter,
          },
        };
        return {
          ...prev,
          allotments: nextAllotments,
          payments: [payment, ...prev.payments],
          receiptCounter: prev.receiptCounter + 1,
        };
      });

      if (result.ok) {
        void sendAction({ type: "recordPayment", input, role: prevSnap.role }, prevSnap);
      }
      return result;
    },
    []
  );

  const addToWaitingList = useCallback((studentId: string, shiftId: string, notes?: string): ActionResult => {
    const prevSnap = ensureClientSnapshot();
    const waitId = makeId("wait");
    commitState((prev) => {
      const exists = prev.waitingList.some(
        (w) => w.studentId === studentId && w.shiftId === shiftId && w.status === "waiting"
      );
      if (exists) return prev;
      return {
        ...prev,
        students: prev.students.map((s) =>
          s.id === studentId && s.status !== "active" ? { ...s, status: "waiting" as const } : s
        ),
        waitingList: [
          ...prev.waitingList,
          {
            id: waitId,
            studentId,
            shiftId,
            notes: notes?.trim(),
            addedAt: new Date().toISOString(),
            status: "waiting",
          },
        ],
      };
    });
    void sendAction({ type: "addToWaitingList", id: waitId, studentId, shiftId, notes }, prevSnap);
    return { ok: true };
  }, []);

  const removeFromWaitingList = useCallback(
    (entryId: string, status: "cancelled" | "assigned" = "cancelled") => {
      const prevSnap = ensureClientSnapshot();
      commitState((prev) => ({
        ...prev,
        waitingList: prev.waitingList.map((w) => (w.id === entryId ? { ...w, status } : w)),
      }));
      void sendAction({ type: "removeFromWaitingList", entryId, status }, prevSnap);
    },
    []
  );

  const toggleAttendance = useCallback(
    (studentId: string, source: "qr" | "manual" = "manual"): ActionResult<{ checkedIn: boolean }> => {
      const prevSnap = ensureClientSnapshot();
      let checkedIn = true;
      const attId = makeId("att");
      commitState((prev) => {
        const openRecord = prev.attendance.find(
          (r) => r.studentId === studentId && r.checkOut === null
        );
        if (openRecord) {
          checkedIn = false;
          return {
            ...prev,
            attendance: prev.attendance.map((r) =>
              r.id === openRecord.id ? { ...r, checkOut: new Date().toISOString() } : r
            ),
          };
        }
        checkedIn = true;
        return {
          ...prev,
          attendance: [
            {
              id: attId,
              studentId,
              checkIn: new Date().toISOString(),
              checkOut: null,
              source,
              markedBy: source === "qr" ? "QR Gate" : prev.role === "owner" ? "Owner" : "Staff",
              verified: true,
            },
            ...prev.attendance,
          ],
        };
      });
      void sendAction({ type: "toggleAttendance", id: attId, studentId, source, role: prevSnap.role }, prevSnap);
      return { ok: true, data: { checkedIn } };
    },
    []
  );

  const resetDemoData = useCallback(() => {
    if (currentDbMode === "neon") return;
    const today = getTodayISO();
    clientTodayISO = today;
    const fresh = createSeedState(today);
    clientSnapshot = fresh;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
    emit();
  }, []);

  return (
    <LibraryContext.Provider
      value={{
        state,
        hydrated,
        dbMode,
        authStatus,
        currentUser,
        isSyncing,
        syncError,
        todayISO,
        setRole,
        logout,
        refreshAuth,
        updateSettings,
        updateShift,
        addShift,
        toggleSeatActive,
        updateSeatLabel,
        addStudent,
        updateStudent,
        assignSeat,
        changeSeat,
        releaseSeat,
        recordPayment,
        addToWaitingList,
        removeFromWaitingList,
        toggleAttendance,
        resetDemoData,
        refreshFromServer,
      }}
    >
      {children}
    </LibraryContext.Provider>
  );
}

export function useLibraryStore(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error("useLibraryStore must be used inside LibraryStoreProvider");
  return ctx;
}
