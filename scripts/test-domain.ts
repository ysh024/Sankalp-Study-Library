import assert from "node:assert/strict";
import {
  buildWhatsAppReminderUrl,
  computePaymentSettlement,
  computeSeatVisualState,
  containsFullAadhaar,
  findSeatOverlap,
  findStudentOverlap,
  shiftsOverlap,
} from "../src/lib/domain/rules";
import type { Allotment, Payment, Seat, Shift } from "../src/types";

const morning: Shift = { id: "m", name: "Morning", startTime: "06:00", endTime: "13:00", monthlyFee: 600, isActive: true };
const evening: Shift = { id: "e", name: "Evening", startTime: "14:00", endTime: "21:00", monthlyFee: 600, isActive: true };
const fullDay: Shift = { id: "fd", name: "Full Day", startTime: "06:00", endTime: "21:00", monthlyFee: 1000, isActive: true };
const night: Shift = { id: "n", name: "Night", startTime: "22:00", endTime: "05:00", monthlyFee: 700, isActive: true };
const lateOverlap: Shift = { id: "lo", name: "Late", startTime: "20:00", endTime: "23:00", monthlyFee: 500, isActive: true };
const shifts = [morning, evening, fullDay, night, lateOverlap];

// 1. Shift overlap rules
assert.equal(shiftsOverlap(morning, evening), false, "Morning and Evening must not overlap");
assert.equal(shiftsOverlap(fullDay, morning), true, "Full Day must block Morning");
assert.equal(shiftsOverlap(fullDay, evening), true, "Full Day must block Evening");
assert.equal(shiftsOverlap(night, lateOverlap), true, "Cross-midnight shift must overlap late shift");
assert.equal(shiftsOverlap(night, morning), false, "Night 22:00-05:00 must not overlap Morning 06:00-13:00");

// 2. Seat & student double-booking checks
const allotments: Allotment[] = [
  {
    id: "a1",
    studentId: "s1",
    seatId: "seat-1",
    shiftId: "fd",
    startDate: "2026-12-01",
    endDate: null,
    planType: "monthly",
    periodMonths: 1,
    periodDays: 30,
    feeAmount: 1000,
    discount: 0,
    paidUntil: "2026-12-31",
  },
  {
    id: "a2",
    studentId: "s2",
    seatId: "seat-2",
    shiftId: "m",
    startDate: "2026-12-01",
    endDate: null,
    planType: "monthly",
    periodMonths: 1,
    periodDays: 30,
    feeAmount: 600,
    discount: 0,
    paidUntil: "2026-12-31",
  },
  {
    id: "a-released",
    studentId: "s3",
    seatId: "seat-3",
    shiftId: "fd",
    startDate: "2026-10-01",
    endDate: "2026-11-01",
    planType: "monthly",
    periodMonths: 1,
    periodDays: 30,
    feeAmount: 1000,
    discount: 0,
    paidUntil: "2026-11-01",
  },
];

assert.ok(findSeatOverlap("seat-1", "m", allotments, shifts), "Full Day seat must block Morning");
assert.ok(findSeatOverlap("seat-1", "e", allotments, shifts), "Full Day seat must block Evening");
assert.equal(findSeatOverlap("seat-2", "e", allotments, shifts), null, "Morning seat must allow Evening");
assert.equal(findSeatOverlap("seat-3", "m", allotments, shifts), null, "Released seat must be free");
assert.ok(findStudentOverlap("s1", "m", allotments, shifts), "Student on Full Day cannot book Morning");
assert.equal(findStudentOverlap("s2", "e", allotments, shifts), null, "Student on Morning can book Evening");

// 3. Partial vs full payment paid_until rules
const pendingAllotment: Allotment = {
  id: "a-pay",
  studentId: "s9",
  seatId: "seat-9",
  shiftId: "m",
  startDate: "2026-11-01",
  endDate: null,
  planType: "monthly",
  periodMonths: 1,
  periodDays: 30,
  feeAmount: 800,
  discount: 0,
  paidUntil: "2026-12-01",
};

const partial = computePaymentSettlement({
  allotment: pendingAllotment,
  existingPayments: [],
  newAmount: 500,
});
assert.equal(partial.advancesPaidUntil, false, "Partial payment must NOT advance paid_until");
assert.equal(partial.nextPaidUntil, "2026-12-01", "paid_until must stay unchanged on partial");
assert.equal(partial.remainingAfter, 300, "Remaining balance must be ₹300");

const existingPartial: Payment[] = [
  {
    id: "p1",
    allotmentId: "a-pay",
    studentId: "s9",
    amount: 500,
    mode: "cash",
    periodStart: partial.periodStart,
    periodEnd: partial.periodEnd,
    paidAt: "2026-12-02T10:00:00Z",
    receiptNo: "SSL-1",
    recordedBy: "Owner",
    isPartial: true,
  },
];

const finalPay = computePaymentSettlement({
  allotment: {
    ...pendingAllotment,
    pendingPeriodStart: partial.periodStart,
    pendingPeriodEnd: partial.periodEnd,
  },
  existingPayments: existingPartial,
  newAmount: 300,
});
assert.equal(finalPay.advancesPaidUntil, true, "Final balance must advance paid_until");
assert.equal(finalPay.nextPaidUntil, "2026-12-31", "paid_until must advance by 30 days");
assert.equal(finalPay.remainingAfter, 0);

// 4. Seat visual state boundaries
const activeSeat: Seat = { id: "seat-1", number: 1, displayLabel: "1", row: "A", position: 1, isActive: true };
const disabledSeat: Seat = { ...activeSeat, isActive: false };
assert.equal(computeSeatVisualState(disabledSeat, null, "2026-12-28", 5).state, "disabled");
assert.equal(computeSeatVisualState(activeSeat, null, "2026-12-28", 5).state, "available");
assert.equal(computeSeatVisualState(activeSeat, { ...pendingAllotment, paidUntil: "2026-12-27" }, "2026-12-28", 5).state, "overdue");
assert.equal(computeSeatVisualState(activeSeat, { ...pendingAllotment, paidUntil: "2026-12-28" }, "2026-12-28", 5).state, "due");
assert.equal(computeSeatVisualState(activeSeat, { ...pendingAllotment, paidUntil: "2027-01-02" }, "2026-12-28", 5).state, "due");
assert.equal(computeSeatVisualState(activeSeat, { ...pendingAllotment, paidUntil: "2027-01-03" }, "2026-12-28", 5).state, "paid");

// 5. Full Aadhaar rejection
assert.equal(containsFullAadhaar("123456789012"), true);
assert.equal(containsFullAadhaar("1234 5678 9012"), true);
assert.equal(containsFullAadhaar("1234-5678-9012"), true);
assert.equal(containsFullAadhaar("9012"), false);

// 6. WhatsApp link format
const wa = buildWhatsAppReminderUrl({
  studentName: "Aarav Sharma",
  mobile: "9810012345",
  libraryName: "Sankalp Study Library",
  seatLabel: "1",
  shiftName: "Morning",
  amount: 600,
  paidUntil: "2026-12-20",
  isOverdue: true,
});
assert.ok(wa.startsWith("https://wa.me/919810012345?text="));

console.log("ALL_DOMAIN_TESTS_PASSED");
