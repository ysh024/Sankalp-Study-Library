import type {
  Allotment,
  AttendanceRecord,
  ComputedSeatInfo,
  LibrarySettings,
  Payment,
  PlanType,
  Seat,
  SeatVisualState,
  Shift,
  SmartAlert,
  Student,
  WaitingListEntry,
} from "../../types";
import { addDaysISO, diffDaysISO, formatINR, formatShortDate, normalizePhoneDigits } from "../format";

/** Convert "HH:MM" to minutes since midnight. */
export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Splits a shift window into one or two [start, end) intervals within [0, 1440)
 * so cross-midnight shifts (e.g. 22:00–06:00) overlap accurately.
 */
function shiftIntervals(shift: Pick<Shift, "startTime" | "endTime">): Array<[number, number]> {
  const start = timeToMinutes(shift.startTime);
  const end = timeToMinutes(shift.endTime);
  if (start === end) return [[0, 1440]];
  if (end > start) return [[start, end]];
  return [
    [start, 1440],
    [0, end],
  ];
}

/** Returns true if two shift time windows overlap (Full Day blocks Morning & Evening). */
export function shiftsOverlap(
  a: Pick<Shift, "startTime" | "endTime">,
  b: Pick<Shift, "startTime" | "endTime">
): boolean {
  const ia = shiftIntervals(a);
  const ib = shiftIntervals(b);
  for (const [aStart, aEnd] of ia) {
    for (const [bStart, bEnd] of ib) {
      if (aStart < bEnd && bStart < aEnd) {
        return true;
      }
    }
  }
  return false;
}

/** Check if assigning `seatId` for `targetShiftId` collides with any active allotment. */
export function findSeatOverlap(
  seatId: string,
  targetShiftId: string,
  allotments: Allotment[],
  shifts: Shift[],
  ignoreAllotmentId?: string
): Allotment | null {
  const targetShift = shifts.find((s) => s.id === targetShiftId);
  if (!targetShift) return null;
  for (const allotment of allotments) {
    if (allotment.endDate !== null) continue;
    if (allotment.id === ignoreAllotmentId) continue;
    if (allotment.seatId !== seatId) continue;
    const otherShift = shifts.find((s) => s.id === allotment.shiftId);
    if (otherShift && shiftsOverlap(targetShift, otherShift)) {
      return allotment;
    }
  }
  return null;
}

/** Check if assigning `studentId` for `targetShiftId` collides with another active allotment. */
export function findStudentOverlap(
  studentId: string,
  targetShiftId: string,
  allotments: Allotment[],
  shifts: Shift[],
  ignoreAllotmentId?: string
): Allotment | null {
  const targetShift = shifts.find((s) => s.id === targetShiftId);
  if (!targetShift) return null;
  for (const allotment of allotments) {
    if (allotment.endDate !== null) continue;
    if (allotment.id === ignoreAllotmentId) continue;
    if (allotment.studentId !== studentId) continue;
    const otherShift = shifts.find((s) => s.id === allotment.shiftId);
    if (otherShift && shiftsOverlap(targetShift, otherShift)) {
      return allotment;
    }
  }
  return null;
}

/** Reject full 12-digit Aadhaar numbers (even with spaces/dashes). */
export function containsFullAadhaar(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 12) return true;
  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(value)) return true;
  return false;
}

export function getPlanDurationDays(planType: PlanType, customDays?: number): number {
  if (planType === "quarterly") return 90;
  if (planType === "custom") return Math.max(1, Math.min(365, Math.round(customDays || 30)));
  return 30;
}

export function getNetFee(allotment: Pick<Allotment, "feeAmount" | "discount">): number {
  return Math.max(0, allotment.feeAmount - allotment.discount);
}

/**
 * Total amount paid toward the allotment's current unsettled billing cycle
 * (matching pendingPeriodStart..pendingPeriodEnd, or payments covering the next period after paidUntil).
 */
export function getPaidForCurrentCycle(allotment: Allotment, payments: Payment[]): number {
  if (!allotment.pendingPeriodStart || !allotment.pendingPeriodEnd) return 0;
  return payments
    .filter(
      (p) =>
        p.allotmentId === allotment.id &&
        p.periodStart === allotment.pendingPeriodStart &&
        p.periodEnd === allotment.pendingPeriodEnd
    )
    .reduce((sum, p) => sum + p.amount, 0);
}

/**
 * Compute remaining balance due for an allotment:
 * - If there is an active partial/pending billing cycle, returns remaining balance for that cycle.
 * - If `paidUntil` is overdue or due within warning days, returns full net fee for the next cycle.
 * - Otherwise returns 0.
 */
export function getAllotmentBalanceDue(
  allotment: Allotment,
  payments: Payment[],
  todayISO: string,
  dueWarningDays: number
): number {
  const net = getNetFee(allotment);
  if (allotment.pendingPeriodStart && allotment.pendingPeriodEnd) {
    const paid = getPaidForCurrentCycle(allotment, payments);
    return Math.max(0, net - paid);
  }
  const daysLeft = diffDaysISO(todayISO, allotment.paidUntil);
  if (daysLeft <= dueWarningDays) {
    return net;
  }
  return 0;
}

export function computePaymentSettlement(params: {
  allotment: Allotment;
  existingPayments: Payment[];
  newAmount: number;
  discountOverride?: number;
  periodStart?: string;
  periodEnd?: string;
}): {
  periodStart: string;
  periodEnd: string;
  totalPaidForPeriod: number;
  netFee: number;
  remainingAfter: number;
  advancesPaidUntil: boolean;
  nextPaidUntil: string;
} {
  const { allotment, existingPayments, newAmount, discountOverride } = params;
  const effectiveDiscount = discountOverride !== undefined ? discountOverride : allotment.discount;
  const netFee = Math.max(0, allotment.feeAmount - effectiveDiscount);

  const periodStart =
    params.periodStart || allotment.pendingPeriodStart || allotment.paidUntil;
  const periodEnd =
    params.periodEnd ||
    allotment.pendingPeriodEnd ||
    addDaysISO(periodStart, allotment.periodDays || 30);

  const alreadyPaid = existingPayments
    .filter(
      (p) =>
        p.allotmentId === allotment.id &&
        p.periodStart === periodStart &&
        p.periodEnd === periodEnd
    )
    .reduce((sum, p) => sum + p.amount, 0);

  const totalPaidForPeriod = alreadyPaid + Math.max(0, newAmount);
  const remainingAfter = Math.max(0, netFee - totalPaidForPeriod);
  const advancesPaidUntil = totalPaidForPeriod >= netFee;
  const nextPaidUntil = advancesPaidUntil ? periodEnd : allotment.paidUntil;

  return {
    periodStart,
    periodEnd,
    totalPaidForPeriod,
    netFee,
    remainingAfter,
    advancesPaidUntil,
    nextPaidUntil,
  };
}

export function computeSeatVisualState(
  seat: Seat,
  allotment: Allotment | null,
  todayISO: string,
  dueWarningDays: number
): { state: SeatVisualState; daysUntilDue: number | null } {
  if (!seat.isActive) {
    return { state: "disabled", daysUntilDue: null };
  }
  if (!allotment) {
    return { state: "available", daysUntilDue: null };
  }
  const daysLeft = diffDaysISO(todayISO, allotment.paidUntil);
  if (daysLeft < 0) {
    return { state: "overdue", daysUntilDue: daysLeft };
  }
  if (daysLeft <= dueWarningDays) {
    return { state: "due", daysUntilDue: daysLeft };
  }
  return { state: "paid", daysUntilDue: daysLeft };
}

export function getPresentStudentIds(attendance: AttendanceRecord[]): Set<string> {
  const set = new Set<string>();
  for (const r of attendance) {
    if (r.checkOut === null) set.add(r.studentId);
  }
  return set;
}

export function getTodayVisitorIds(attendance: AttendanceRecord[], todayISO: string): Set<string> {
  const set = new Set<string>();
  for (const r of attendance) {
    const recordDate = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(r.checkIn));
    if (recordDate === todayISO) {
      set.add(r.studentId);
    }
  }
  return set;
}

export function getLastAttendanceDate(studentId: string, attendance: AttendanceRecord[]): string | null {
  let latest: string | null = null;
  for (const r of attendance) {
    if (r.studentId !== studentId) continue;
    if (!latest || r.checkIn > latest) latest = r.checkIn;
  }
  return latest;
}

export function computeSeatMap(params: {
  seats: Seat[];
  shifts: Shift[];
  allotments: Allotment[];
  students: Student[];
  payments: Payment[];
  attendance: AttendanceRecord[];
  selectedShiftId: string;
  todayISO: string;
  dueWarningDays: number;
}): ComputedSeatInfo[] {
  const { seats, shifts, allotments, students, payments, attendance, selectedShiftId, todayISO, dueWarningDays } =
    params;
  const studentById = new Map(students.map((s) => [s.id, s]));
  const shiftById = new Map(shifts.map((s) => [s.id, s]));
  const presentIds = getPresentStudentIds(attendance);

  return seats
    .slice()
    .sort((a, b) => a.number - b.number)
    .map((seat) => {
      const blocking = findSeatOverlap(seat.id, selectedShiftId, allotments, shifts);
      const { state, daysUntilDue } = computeSeatVisualState(seat, blocking, todayISO, dueWarningDays);
      const student = blocking ? studentById.get(blocking.studentId) ?? null : null;
      const shift = blocking ? shiftById.get(blocking.shiftId) ?? null : null;
      const balanceDue = blocking
        ? getAllotmentBalanceDue(blocking, payments, todayISO, dueWarningDays)
        : 0;
      return {
        seat,
        state,
        allotment: blocking,
        student,
        shift,
        isOverlapFromOtherShift: Boolean(blocking && blocking.shiftId !== selectedShiftId),
        daysUntilDue,
        balanceDue,
        isPresentNow: Boolean(student && presentIds.has(student.id)),
      };
    });
}

export function buildWhatsAppReminderUrl(params: {
  studentName: string;
  mobile: string;
  libraryName: string;
  seatLabel: string;
  shiftName: string;
  amount: number;
  paidUntil: string;
  isOverdue: boolean;
}): string {
  const digits = normalizePhoneDigits(params.mobile);
  const fullPhone = digits.length === 10 ? `91${digits}` : digits;
  const message = params.isOverdue
    ? `Namaste ${params.studentName}, this is a gentle reminder from ${params.libraryName}. Your library fee of ${formatINR(params.amount)} for Seat ${params.seatLabel} (${params.shiftName}) was due on ${formatShortDate(params.paidUntil)}. Please pay at your earliest convenience. Thank you!`
    : `Namaste ${params.studentName}, reminder from ${params.libraryName}: your library fee of ${formatINR(params.amount)} for Seat ${params.seatLabel} (${params.shiftName}) is due on ${formatShortDate(params.paidUntil)}. Please renew on time to keep your seat reserved. Thank you!`;
  return `https://wa.me/${fullPhone}?text=${encodeURIComponent(message)}`;
}

export function computeSmartAlerts(params: {
  settings: LibrarySettings;
  seats: Seat[];
  shifts: Shift[];
  students: Student[];
  allotments: Allotment[];
  attendance: AttendanceRecord[];
  waitingList: WaitingListEntry[];
  todayISO: string;
}): SmartAlert[] {
  const { settings, seats, shifts, students, allotments, attendance, waitingList, todayISO } = params;
  const seatById = new Map(seats.map((s) => [s.id, s]));
  const shiftById = new Map(shifts.map((s) => [s.id, s]));
  const studentById = new Map(students.map((s) => [s.id, s]));

  const alerts: SmartAlert[] = [];

  for (const allotment of allotments) {
    if (allotment.endDate !== null) continue;
    const student = studentById.get(allotment.studentId);
    const seat = seatById.get(allotment.seatId);
    if (!student || !seat) continue;

    const lastVisitISO = getLastAttendanceDate(student.id, attendance);
    const lastVisitDate = lastVisitISO ? lastVisitISO.slice(0, 10) : allotment.startDate;
    const daysAbsent = Math.max(0, diffDaysISO(lastVisitDate, todayISO));
    const daysOverdue = Math.max(0, diffDaysISO(allotment.paidUntil, todayISO));

    if (daysOverdue >= settings.releaseSuggestOverdueDays && daysAbsent >= settings.absenceAlertDays) {
      alerts.push({
        id: `rel-${allotment.id}`,
        kind: "release_suggestion",
        severity: "high",
        title: `Consider releasing Seat ${seat.displayLabel}`,
        description: `${student.name} is overdue by ${daysOverdue}d and absent for ${daysAbsent}d. Owner confirmation required.`,
        studentId: student.id,
        seatId: seat.id,
        allotmentId: allotment.id,
        shiftId: allotment.shiftId,
        daysAbsent,
        daysOverdue,
      });
    } else if (daysAbsent >= settings.absenceAlertDays) {
      alerts.push({
        id: `abs-${allotment.id}`,
        kind: "long_absence",
        severity: "medium",
        title: `${student.name} absent for ${daysAbsent} days`,
        description: `Seat ${seat.displayLabel} · ${shiftById.get(allotment.shiftId)?.name ?? "Shift"}`,
        studentId: student.id,
        seatId: seat.id,
        allotmentId: allotment.id,
        shiftId: allotment.shiftId,
        daysAbsent,
      });
    }
  }

  const activeWaiting = waitingList.filter((w) => w.status === "waiting");
  for (const shift of shifts.filter((s) => s.isActive)) {
    const waitingForShift = activeWaiting.filter((w) => w.shiftId === shift.id);
    if (waitingForShift.length === 0) continue;
    const freeSeat = seats.find(
      (seat) => seat.isActive && !findSeatOverlap(seat.id, shift.id, allotments, shifts)
    );
    if (freeSeat) {
      const top = waitingForShift[0];
      const student = studentById.get(top.studentId);
      if (student) {
        alerts.push({
          id: `wait-${shift.id}-${top.id}`,
          kind: "waiting_match",
          severity: "info",
          title: `Seat ${freeSeat.displayLabel} free for waiting list`,
          description: `${student.name} is waiting for ${shift.name} (${waitingForShift.length} waiting).`,
          studentId: student.id,
          seatId: freeSeat.id,
          shiftId: shift.id,
        });
      }
    }
  }

  const order = { high: 0, medium: 1, info: 2 };
  return alerts.sort((a, b) => order[a.severity] - order[b.severity]);
}
