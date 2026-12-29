import type {
  Allotment,
  AttendanceRecord,
  LibraryState,
  Payment,
  RowLetter,
  Seat,
  Shift,
  Student,
  WaitingListEntry,
} from "@/types";
import { addDaysISO, getTodayISO } from "../format";

const ROW_CONFIG: Array<{ row: RowLetter; start: number }> = [
  { row: "A", start: 1 },
  { row: "B", start: 19 },
  { row: "C", start: 37 },
  { row: "D", start: 55 },
];

const DISABLED_SEATS = new Set([18, 42]);

export function createInitialSeats(): Seat[] {
  const seats: Seat[] = [];
  for (const { row, start } of ROW_CONFIG) {
    for (let pos = 1; pos <= 18; pos++) {
      const number = start + pos - 1;
      seats.push({
        id: `seat-${number}`,
        number,
        displayLabel: String(number),
        row,
        position: pos,
        isActive: !DISABLED_SEATS.has(number),
      });
    }
  }
  return seats;
}

// Single hall timing: 8:00 AM – 9:00 PM (editable in Settings)
export const INITIAL_SHIFTS: Shift[] = [
  {
    id: "shift-regular",
    name: "Regular (8 AM – 9 PM)",
    startTime: "08:00",
    endTime: "21:00",
    monthlyFee: 800,
    isActive: true,
  },
];

const STUDENT_NAMES: Array<{ name: string; exam: string; area: string }> = [
  { name: "Aarav Sharma", exam: "UPSC CSE", area: "Model Town" },
  { name: "Priya Verma", exam: "SSC CGL", area: "Civil Lines" },
  { name: "Rohan Gupta", exam: "NEET UG", area: "Shastri Nagar" },
  { name: "Ananya Singh", exam: "Banking (IBPS)", area: "Raj Nagar" },
  { name: "Karan Patel", exam: "JEE Main", area: "Sector 14" },
  { name: "Sneha Mishra", exam: "UPSC CSE", area: "Gandhi Nagar" },
  { name: "Vikram Yadav", exam: "SSC CHSL", area: "Indira Nagar" },
  { name: "Meera Joshi", exam: "CA Inter", area: "Patel Nagar" },
  { name: "Arjun Nair", exam: "GATE CS", area: "Vasant Kunj" },
  { name: "Kavita Tiwari", exam: "NEET PG", area: "Saket" },
  { name: "Siddharth Jain", exam: "CAT", area: "Nehru Nagar" },
  { name: "Pooja Chauhan", exam: "State PCS", area: "Malviya Nagar" },
  { name: "Aditya Kumar", exam: "SSC CGL", area: "Lajpat Nagar" },
  { name: "Neha Rawat", exam: "Banking (SBI)", area: "Mayur Vihar" },
  { name: "Rahul Mehta", exam: "CA Final", area: "Pitampura" },
  { name: "Divya Kapoor", exam: "UPSC CSE", area: "Janakpuri" },
  { name: "Harsh Agarwal", exam: "JEE Advanced", area: "Rohini" },
  { name: "Ritu Bansal", exam: "CUET", area: "Dwarka" },
  { name: "Manish Dubey", exam: "Railways (RRB)", area: "Preet Vihar" },
  { name: "Sakshi Saxena", exam: "SSC CGL", area: "Kavi Nagar" },
  { name: "Nikhil Thakur", exam: "NDA", area: "Vaishali" },
  { name: "Tanvi Kulkarni", exam: "NEET UG", area: "Indirapuram" },
  { name: "Deepak Saini", exam: "State PCS", area: "Gomti Nagar" },
  { name: "Shreya Pandey", exam: "CLAT", area: "Ashok Vihar" },
  { name: "Abhishek Rana", exam: "UPSC CSE", area: "Karol Bagh" },
  { name: "Komal Chaudhary", exam: "Banking (IBPS)", area: "Punjabi Bagh" },
  { name: "Gaurav Bhatt", exam: "GATE ME", area: "Vikaspuri" },
  { name: "Isha Malhotra", exam: "CA Foundation", area: "Paschim Vihar" },
  { name: "Saurabh Shukla", exam: "SSC CGL", area: "Tilak Nagar" },
  { name: "Nandini Iyer", exam: "NEET UG", area: "Green Park" },
  { name: "Mohit Rajput", exam: "CDS", area: "Shalimar Bagh" },
  { name: "Payal Mittal", exam: "CTET", area: "Mukherjee Nagar" },
  { name: "Vivek Sinha", exam: "UPSC CSE", area: "Old Rajinder Nagar" },
  { name: "Bhavna Tomar", exam: "SSC CPO", area: "Laxmi Nagar" },
  { name: "Akash Goel", exam: "JEE Main", area: "Kalkaji" },
  { name: "Rashi Garg", exam: "CS Executive", area: "Greater Kailash" },
  { name: "Tushar Negi", exam: "Banking (RRB)", area: "Alaknanda" },
  { name: "Swati Deshmukh", exam: "State PCS", area: "East of Kailash" },
  { name: "Yashvardhan Singh", exam: "UPSC CSE", area: "Patparganj" },
  { name: "Kritika Arora", exam: "NEET UG", area: "Safdarjung" },
  { name: "Pranav Kulkarni", exam: "GATE EE", area: "Hauz Khas" },
  { name: "Aarti Solanki", exam: "SSC MTS", area: "Uttam Nagar" },
  { name: "Devansh Tiwari", exam: "CA Inter", area: "Noida Sec 18" },
  { name: "Muskan Khan", exam: "CUET PG", area: "Okhla" },
  { name: "Kunal Sharma", exam: "SSC CGL", area: "Dilshad Garden" },
  { name: "Juhi Verma", exam: "Banking (SBI)", area: "Shahdara" },
];

export function createSeedState(todayOverride?: string): LibraryState {
  const today = todayOverride || getTodayISO();
  const seats = createInitialSeats();
  const shifts = INITIAL_SHIFTS.map((s) => ({ ...s }));
  const regularShift = shifts[0];

  const students: Student[] = STUDENT_NAMES.map((info, idx) => {
    const idNum = idx + 1;
    const isPast = idNum === 45;
    const isWait = idNum >= 43 && idNum <= 44;
    return {
      id: `stu-${idNum}`,
      name: info.name,
      mobile: `98${String(10000000 + idNum * 13791).slice(0, 8)}`,
      address: `${info.area}, New Delhi`,
      guardianMobile: `97${String(20000000 + idNum * 17321).slice(0, 8)}`,
      exam: info.exam,
      joinedOn: addDaysISO(today, -(15 + (idNum * 7) % 140)),
      status: isPast ? "inactive" : isWait ? "waiting" : "active",
      idProofType: idNum % 3 === 0 ? "aadhaar_last4" : idNum % 5 === 0 ? "student_id" : "none",
      idProofLast4:
        idNum % 3 === 0 ? String(1000 + ((idNum * 371) % 8999)) : idNum % 5 === 0 ? String(2000 + idNum) : undefined,
      notes: idNum === 1 ? "Prefers quiet corner near wall." : undefined,
    };
  });

  // One student per seat (single shift: 8:00 AM – 9:00 PM)
  const spec: Array<{
    seatNo: number;
    studentIdx: number;
    paidOffsetDays: number;
    discount?: number;
    partialPaid?: number;
    plan?: "monthly" | "quarterly";
    lastVisitOffsetDays?: number;
    presentNow?: boolean;
    visitedToday?: boolean;
  }> = [
    // Row A (Entry Wall — Main Door beside Seat 1)
    { seatNo: 1, studentIdx: 1, paidOffsetDays: 22, presentNow: true, visitedToday: true },
    { seatNo: 2, studentIdx: 2, paidOffsetDays: 3, presentNow: true, visitedToday: true },
    { seatNo: 3, studentIdx: 3, paidOffsetDays: 18, presentNow: true, visitedToday: true },
    { seatNo: 4, studentIdx: 4, paidOffsetDays: 26, plan: "quarterly", discount: 200, presentNow: true, visitedToday: true },
    { seatNo: 5, studentIdx: 5, paidOffsetDays: 4, presentNow: true, visitedToday: true },
    { seatNo: 6, studentIdx: 6, paidOffsetDays: -12, lastVisitOffsetDays: -11 }, // release suggestion
    { seatNo: 7, studentIdx: 7, paidOffsetDays: 19, visitedToday: true },
    { seatNo: 8, studentIdx: 8, paidOffsetDays: -2, partialPaid: 400, presentNow: true, visitedToday: true },
    { seatNo: 10, studentIdx: 9, paidOffsetDays: 21 },
    { seatNo: 11, studentIdx: 10, paidOffsetDays: 12, lastVisitOffsetDays: -9 }, // long absence
    { seatNo: 12, studentIdx: 11, paidOffsetDays: 1, presentNow: true, visitedToday: true },
    { seatNo: 13, studentIdx: 12, paidOffsetDays: 24, presentNow: true, visitedToday: true },
    { seatNo: 15, studentIdx: 13, paidOffsetDays: -6 },
    { seatNo: 16, studentIdx: 14, paidOffsetDays: 16, visitedToday: true },

    // Row B (Middle Shared Study Table)
    { seatNo: 19, studentIdx: 15, paidOffsetDays: 20, presentNow: true, visitedToday: true },
    { seatNo: 20, studentIdx: 16, paidOffsetDays: 5, visitedToday: true },
    { seatNo: 21, studentIdx: 17, paidOffsetDays: -3, lastVisitOffsetDays: -8 },
    { seatNo: 22, studentIdx: 18, paidOffsetDays: 15, presentNow: true, visitedToday: true },
    { seatNo: 23, studentIdx: 19, paidOffsetDays: 25, visitedToday: true },
    { seatNo: 25, studentIdx: 20, paidOffsetDays: -14, lastVisitOffsetDays: -13 }, // release suggestion
    { seatNo: 26, studentIdx: 21, paidOffsetDays: 2, presentNow: true, visitedToday: true },
    { seatNo: 27, studentIdx: 22, paidOffsetDays: 13 },
    { seatNo: 29, studentIdx: 23, paidOffsetDays: 11, presentNow: true, visitedToday: true },
    { seatNo: 31, studentIdx: 24, paidOffsetDays: 18, visitedToday: true },
    { seatNo: 33, studentIdx: 25, paidOffsetDays: 0 }, // due today

    // Row C (Middle Shared Study Table)
    { seatNo: 37, studentIdx: 26, paidOffsetDays: 27, presentNow: true, visitedToday: true },
    { seatNo: 38, studentIdx: 27, paidOffsetDays: 9, visitedToday: true },
    { seatNo: 39, studentIdx: 28, paidOffsetDays: 20, presentNow: true, visitedToday: true },
    { seatNo: 40, studentIdx: 29, paidOffsetDays: 3, lastVisitOffsetDays: -8 }, // long absence
    { seatNo: 44, studentIdx: 30, paidOffsetDays: 23 },
    { seatNo: 45, studentIdx: 31, paidOffsetDays: 12, presentNow: true, visitedToday: true },
    { seatNo: 47, studentIdx: 32, paidOffsetDays: 21, visitedToday: true },
    { seatNo: 50, studentIdx: 33, paidOffsetDays: -5 },
    { seatNo: 52, studentIdx: 34, paidOffsetDays: 14, presentNow: true, visitedToday: true },

    // Row D (Back Wall)
    { seatNo: 55, studentIdx: 35, paidOffsetDays: 19, presentNow: true, visitedToday: true },
    { seatNo: 56, studentIdx: 36, paidOffsetDays: -1 },
    { seatNo: 57, studentIdx: 37, paidOffsetDays: 14, visitedToday: true },
    { seatNo: 60, studentIdx: 38, paidOffsetDays: 24, presentNow: true, visitedToday: true },
    { seatNo: 62, studentIdx: 39, paidOffsetDays: 17 },
    { seatNo: 64, studentIdx: 40, paidOffsetDays: 2, visitedToday: true },
    { seatNo: 66, studentIdx: 41, paidOffsetDays: 22, presentNow: true, visitedToday: true },
    { seatNo: 68, studentIdx: 42, paidOffsetDays: 15 },
    { seatNo: 70, studentIdx: 46, paidOffsetDays: 28, discount: 100 },
  ];

  const allotments: Allotment[] = [];
  const payments: Payment[] = [];
  const attendance: AttendanceRecord[] = [];
  let receiptCounter = 1001;

  spec.forEach((item, idx) => {
    const planType = item.plan ?? "monthly";
    const periodMonths = planType === "quarterly" ? 3 : 1;
    const periodDays = planType === "quarterly" ? 90 : 30;
    const feeAmount = regularShift.monthlyFee * periodMonths;
    const discount = item.discount ?? 0;
    const paidUntil = addDaysISO(today, item.paidOffsetDays);
    const startDate = addDaysISO(paidUntil, -(periodDays * 2));
    const allotmentId = `alot-${idx + 1}`;
    const studentId = `stu-${item.studentIdx}`;

    const hasPartial = Boolean(item.partialPaid && item.partialPaid > 0);
    const pendingPeriodStart = hasPartial ? paidUntil : undefined;
    const pendingPeriodEnd = hasPartial ? addDaysISO(paidUntil, periodDays) : undefined;

    allotments.push({
      id: allotmentId,
      studentId,
      seatId: `seat-${item.seatNo}`,
      shiftId: regularShift.id,
      startDate,
      endDate: null,
      planType,
      periodMonths,
      periodDays,
      feeAmount,
      discount,
      paidUntil,
      pendingPeriodStart,
      pendingPeriodEnd,
    });

    const prevEnd = paidUntil;
    const prevStart = addDaysISO(prevEnd, -periodDays);
    const paidAtDay =
      item.paidOffsetDays > 10 ? addDaysISO(today, -(idx % 12)) : addDaysISO(today, -(15 + (idx % 10)));
    payments.push({
      id: `pay-${receiptCounter}`,
      allotmentId,
      studentId,
      amount: Math.max(0, feeAmount - discount),
      mode: idx % 2 === 0 ? "upi" : "cash",
      periodStart: prevStart,
      periodEnd: prevEnd,
      paidAt: `${paidAtDay}T10:${String(10 + (idx % 45)).padStart(2, "0")}:00+05:30`,
      receiptNo: `SSL-${receiptCounter}`,
      recordedBy: idx % 4 === 0 ? "Staff" : "Owner",
      notes: planType === "quarterly" ? "Quarterly renewal" : undefined,
    });
    receiptCounter++;

    if (hasPartial && pendingPeriodStart && pendingPeriodEnd) {
      payments.push({
        id: `pay-${receiptCounter}`,
        allotmentId,
        studentId,
        amount: item.partialPaid!,
        mode: "cash",
        periodStart: pendingPeriodStart,
        periodEnd: pendingPeriodEnd,
        paidAt: `${today}T09:20:00+05:30`,
        receiptNo: `SSL-${receiptCounter}`,
        recordedBy: "Owner",
        notes: "Partial payment — balance pending",
        isPartial: true,
      });
      receiptCounter++;
    }

    const lastOffset = item.lastVisitOffsetDays ?? (item.visitedToday ? 0 : -1);
    if (item.presentNow) {
      attendance.push({
        id: `att-${idx}-now`,
        studentId,
        checkIn: `${today}T0${8 + (idx % 2)}:${String(10 + (idx % 40)).padStart(2, "0")}:00+05:30`,
        checkOut: null,
        source: idx % 2 === 0 ? "qr" : "manual",
        markedBy: idx % 2 === 0 ? "QR Gate" : "Owner",
        verified: true,
      });
    } else if (item.visitedToday) {
      attendance.push({
        id: `att-${idx}-today`,
        studentId,
        checkIn: `${today}T08:30:00+05:30`,
        checkOut: `${today}T13:45:00+05:30`,
        source: "qr",
        markedBy: "QR Gate",
        verified: true,
      });
    } else {
      const visitDate = addDaysISO(today, lastOffset);
      attendance.push({
        id: `att-${idx}-last`,
        studentId,
        checkIn: `${visitDate}T09:15:00+05:30`,
        checkOut: `${visitDate}T16:00:00+05:30`,
        source: "manual",
        markedBy: "Staff",
        verified: true,
      });
    }
  });

  // One past released allotment for history demo
  allotments.push({
    id: "alot-past-1",
    studentId: "stu-45",
    seatId: "seat-9",
    shiftId: regularShift.id,
    startDate: addDaysISO(today, -120),
    endDate: addDaysISO(today, -20),
    planType: "monthly",
    periodMonths: 1,
    periodDays: 30,
    feeAmount: regularShift.monthlyFee,
    discount: 0,
    paidUntil: addDaysISO(today, -20),
  });

  const waitingList: WaitingListEntry[] = [
    {
      id: "wait-1",
      studentId: "stu-43",
      shiftId: regularShift.id,
      notes: "Prefers Row A or B near wall",
      addedAt: `${addDaysISO(today, -4)}T11:30:00+05:30`,
      status: "waiting",
    },
    {
      id: "wait-2",
      studentId: "stu-44",
      shiftId: regularShift.id,
      notes: "Preparing for CUET PG, ready to join immediately",
      addedAt: `${addDaysISO(today, -2)}T15:10:00+05:30`,
      status: "waiting",
    },
  ];

  return {
    role: "owner",
    settings: {
      libraryName: "Sankalp Study Library",
      address: "2nd Floor, Main Market Road, New Delhi",
      phone: "9810012345",
      dueWarningDays: 5,
      absenceAlertDays: 7,
      releaseSuggestOverdueDays: 10,
      currency: "INR",
      timezone: "Asia/Kolkata",
      staffEnabled: true,
      language: "en",
    },
    seats,
    shifts,
    students,
    allotments,
    payments,
    attendance,
    waitingList,
    receiptCounter,
  };
}
