import type {
  Allotment,
  AttendanceRecord,
  LibrarySettings,
  LibraryState,
  Payment,
  Seat,
  Shift,
  Student,
  WaitingListEntry,
} from "@/types";
import { getSql } from "./neon";

function toDateStr(val: unknown): string {
  if (!val) return "";
  if (val instanceof Date) {
    // PostgreSQL DATE arrives as a local-midnight Date object; format in local calendar parts (NEVER toISOString/UTC!)
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, "0");
    const d = String(val.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return String(val).slice(0, 10);
}

function toIsoStr(val: unknown): string {
  if (!val) return "";
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

export async function fetchFullLibraryState(role: "owner" | "staff" = "owner"): Promise<LibraryState> {
  const sql = getSql();

  const [
    settingsRows,
    seatRows,
    shiftRows,
    studentRows,
    allotmentRows,
    paymentRows,
    attendanceRows,
    waitingRows,
    seqRows,
  ] = await Promise.all([
    sql`SELECT * FROM settings WHERE id = 1`,
    sql`SELECT * FROM seats ORDER BY number ASC`,
    sql`SELECT * FROM shifts ORDER BY start_time ASC, id ASC`,
    sql`SELECT * FROM students ORDER BY joined_on DESC, created_at DESC`,
    sql`SELECT * FROM allotments ORDER BY created_at ASC`,
    sql`SELECT * FROM payments ORDER BY paid_at DESC`,
    sql`SELECT * FROM attendance ORDER BY check_in DESC`,
    sql`SELECT * FROM waiting_list ORDER BY added_at ASC`,
    sql`SELECT last_value FROM receipt_no_seq`,
  ]);

  const sr = settingsRows[0];
  const settings: LibrarySettings = sr
    ? {
        libraryName: String(sr.library_name),
        address: String(sr.address),
        phone: String(sr.phone),
        dueWarningDays: Number(sr.due_warning_days),
        absenceAlertDays: Number(sr.absence_alert_days),
        releaseSuggestOverdueDays: Number(sr.release_suggest_overdue_days),
        currency: "INR",
        timezone: "Asia/Kolkata",
        staffEnabled: Boolean(sr.staff_enabled),
        language: sr.language === "hi" ? "hi" : "en",
      }
    : {
        libraryName: "Sankalp Study Library",
        address: "",
        phone: "",
        dueWarningDays: 5,
        absenceAlertDays: 7,
        releaseSuggestOverdueDays: 10,
        currency: "INR",
        timezone: "Asia/Kolkata",
        staffEnabled: true,
        language: "en",
      };

  const seats: Seat[] = seatRows.map((r) => ({
    id: String(r.id),
    number: Number(r.number),
    displayLabel: String(r.display_label),
    row: r.row as Seat["row"],
    position: Number(r.position),
    isActive: Boolean(r.is_active),
  }));

  const shifts: Shift[] = shiftRows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    startTime: String(r.start_time),
    endTime: String(r.end_time),
    monthlyFee: Number(r.monthly_fee),
    isActive: Boolean(r.is_active),
  }));

  const students: Student[] = studentRows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    mobile: String(r.mobile),
    photoUrl: r.photo_url ? String(r.photo_url) : undefined,
    address: String(r.address ?? ""),
    guardianMobile: String(r.guardian_mobile ?? ""),
    exam: String(r.exam ?? "General Study"),
    joinedOn: toDateStr(r.joined_on),
    status: r.status as Student["status"],
    idProofType: (r.id_proof_type as Student["idProofType"]) ?? "none",
    idProofLast4: r.id_proof_last4 ? String(r.id_proof_last4) : undefined,
    notes: r.notes ? String(r.notes) : undefined,
  }));

  const allotments: Allotment[] = allotmentRows.map((r) => ({
    id: String(r.id),
    studentId: String(r.student_id),
    seatId: String(r.seat_id),
    shiftId: String(r.shift_id),
    startDate: toDateStr(r.start_date),
    endDate: r.end_date ? toDateStr(r.end_date) : null,
    planType: r.plan_type as Allotment["planType"],
    periodMonths: Number(r.period_months),
    periodDays: Number(r.period_days),
    feeAmount: Number(r.fee_amount),
    discount: Number(r.discount),
    paidUntil: toDateStr(r.paid_until),
    pendingPeriodStart: r.pending_period_start ? toDateStr(r.pending_period_start) : undefined,
    pendingPeriodEnd: r.pending_period_end ? toDateStr(r.pending_period_end) : undefined,
  }));

  const payments: Payment[] = paymentRows.map((r) => ({
    id: String(r.id),
    allotmentId: String(r.allotment_id),
    studentId: String(r.student_id),
    amount: Number(r.amount),
    mode: r.mode as Payment["mode"],
    periodStart: toDateStr(r.period_start),
    periodEnd: toDateStr(r.period_end),
    paidAt: toIsoStr(r.paid_at),
    receiptNo: String(r.receipt_no),
    recordedBy: String(r.recorded_by),
    notes: r.notes ? String(r.notes) : undefined,
    isPartial: Boolean(r.is_partial),
  }));

  const attendance: AttendanceRecord[] = attendanceRows.map((r) => ({
    id: String(r.id),
    studentId: String(r.student_id),
    checkIn: toIsoStr(r.check_in),
    checkOut: r.check_out ? toIsoStr(r.check_out) : null,
    source: r.source as AttendanceRecord["source"],
    markedBy: String(r.marked_by),
    verified: Boolean(r.verified),
  }));

  const waitingList: WaitingListEntry[] = waitingRows.map((r) => ({
    id: String(r.id),
    studentId: String(r.student_id),
    shiftId: String(r.shift_id),
    notes: r.notes ? String(r.notes) : undefined,
    addedAt: toIsoStr(r.added_at),
    status: r.status as WaitingListEntry["status"],
  }));

  const lastSeq = seqRows[0] ? Number(seqRows[0].last_value) : 1000;

  return {
    role,
    settings,
    seats,
    shifts,
    students,
    allotments,
    payments,
    attendance,
    waitingList,
    receiptCounter: lastSeq + 1,
  };
}
