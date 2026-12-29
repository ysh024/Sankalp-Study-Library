export type UserRole = "owner" | "staff";

export type RowLetter = "A" | "B" | "C" | "D";

export type PlanType = "monthly" | "quarterly" | "custom";

export type PaymentMode = "cash" | "upi";

export type StudentStatus = "active" | "inactive" | "waiting";

export type SeatVisualState = "available" | "paid" | "due" | "overdue" | "disabled";

export type IdProofType = "none" | "aadhaar_last4" | "pan" | "voter_id" | "driving_license" | "student_id";

export interface LibrarySettings {
  libraryName: string;
  address: string;
  phone: string;
  dueWarningDays: number;
  absenceAlertDays: number;
  releaseSuggestOverdueDays: number;
  currency: "INR";
  timezone: "Asia/Kolkata";
  staffEnabled: boolean;
  language: "en" | "hi";
}

export interface Seat {
  id: string;
  number: number; // 1–72
  displayLabel: string; // e.g. "1" or custom sticker like "A-01"
  row: RowLetter;
  position: number; // 1–18
  isActive: boolean;
}

export interface Shift {
  id: string;
  name: string;
  startTime: string; // "HH:MM" 24h
  endTime: string; // "HH:MM" 24h
  monthlyFee: number;
  isActive: boolean;
}

export interface Student {
  id: string;
  name: string;
  mobile: string;
  photoUrl?: string;
  address: string;
  guardianMobile: string;
  exam: string;
  joinedOn: string; // ISO date YYYY-MM-DD
  status: StudentStatus;
  idProofType?: IdProofType;
  idProofLast4?: string;
  notes?: string;
}

export interface Allotment {
  id: string;
  studentId: string;
  seatId: string;
  shiftId: string;
  startDate: string; // ISO date YYYY-MM-DD
  endDate: string | null; // null while active
  planType: PlanType;
  periodMonths: number; // 1 for monthly, 3 for quarterly, custom months/days mapped cleanly
  periodDays: number; // explicit duration for advancing paid_until
  feeAmount: number; // gross fee for current billing period
  discount: number;
  paidUntil: string; // ISO date YYYY-MM-DD; advances only when period is fully paid
  pendingPeriodStart?: string; // current billing cycle waiting full settlement
  pendingPeriodEnd?: string;
}

export interface Payment {
  id: string;
  allotmentId: string;
  studentId: string;
  amount: number;
  mode: PaymentMode;
  periodStart: string;
  periodEnd: string;
  paidAt: string; // ISO timestamp
  receiptNo: string;
  recordedBy: string;
  notes?: string;
  isPartial?: boolean;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  checkIn: string; // ISO timestamp
  checkOut: string | null;
  source: "qr" | "manual";
  markedBy: string;
  verified: boolean;
}

export interface WaitingListEntry {
  id: string;
  studentId: string;
  shiftId: string;
  notes?: string;
  addedAt: string; // ISO timestamp
  status: "waiting" | "assigned" | "cancelled";
}

export interface LibraryState {
  role: UserRole;
  settings: LibrarySettings;
  seats: Seat[];
  shifts: Shift[];
  students: Student[];
  allotments: Allotment[];
  payments: Payment[];
  attendance: AttendanceRecord[];
  waitingList: WaitingListEntry[];
  receiptCounter: number;
}

export interface ComputedSeatInfo {
  seat: Seat;
  state: SeatVisualState;
  allotment: Allotment | null;
  student: Student | null;
  shift: Shift | null; // the shift owning the allotment (may differ from selectedShiftId if overlapping, e.g. Full Day)
  isOverlapFromOtherShift: boolean;
  daysUntilDue: number | null;
  balanceDue: number;
  isPresentNow: boolean;
}

export interface SmartAlert {
  id: string;
  kind: "release_suggestion" | "long_absence" | "waiting_match";
  severity: "high" | "medium" | "info";
  title: string;
  description: string;
  studentId?: string;
  seatId?: string;
  allotmentId?: string;
  shiftId?: string;
  daysAbsent?: number;
  daysOverdue?: number;
}

export interface RecordPaymentInput {
  allotmentId: string;
  amount: number;
  mode: PaymentMode;
  discount?: number;
  notes?: string;
  periodStart?: string;
  periodEnd?: string;
  planType?: PlanType;
}

export interface AssignSeatInput {
  seatId: string;
  shiftId: string;
  studentId?: string;
  newStudent?: Omit<Student, "id" | "status" | "joinedOn">;
  planType: PlanType;
  customDays?: number;
  discount: number;
  initialPayment: number;
  paymentMode: PaymentMode;
  startDate: string;
}
