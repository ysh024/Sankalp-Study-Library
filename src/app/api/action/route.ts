import { NextResponse } from "next/server";
import { Pool } from "@neondatabase/serverless";
import { getSql, isDatabaseConfigured } from "@/lib/db/neon";
import { fetchFullLibraryState } from "@/lib/db/repository";
import { getSessionFromCookieHeader } from "@/lib/auth/session";
import {
  computePaymentSettlement,
  containsFullAadhaar,
  getPlanDurationDays,
} from "@/lib/domain/rules";
import { addDaysISO, getTodayISO } from "@/lib/format";
import type {
  AssignSeatInput,
  LibrarySettings,
  Payment,
  RecordPaymentInput,
  Shift,
  Student,
  UserRole,
} from "@/types";

function toLocalDateStr(val: unknown): string {
  if (!val) return "";
  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, "0");
    const d = String(val.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return String(val).slice(0, 10);
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function cleanLast4(val?: string): string | null {
  if (!val) return null;
  const digits = val.replace(/\D/g, "");
  return digits.length === 4 ? digits : null;
}

type ActionBody =
  | { type: "updateSettings"; patch: Partial<LibrarySettings> }
  | { type: "updateShift"; shiftId: string; patch: Partial<Omit<Shift, "id">> }
  | { type: "addShift"; input: Omit<Shift, "id"> }
  | { type: "toggleSeatActive"; seatId: string }
  | { type: "updateSeatLabel"; seatId: string; label: string }
  | {
      type: "addStudent";
      id?: string;
      input: Omit<Student, "id" | "status" | "joinedOn"> & { status?: Student["status"] };
    }
  | { type: "updateStudent"; studentId: string; patch: Partial<Omit<Student, "id">> }
  | { type: "assignSeat"; id?: string; newStudentId?: string; input: AssignSeatInput; role?: UserRole }
  | { type: "changeSeat"; allotmentId: string; newSeatId: string }
  | { type: "releaseSeat"; allotmentId: string }
  | { type: "recordPayment"; input: RecordPaymentInput; role?: UserRole }
  | { type: "addToWaitingList"; id?: string; studentId: string; shiftId: string; notes?: string }
  | { type: "removeFromWaitingList"; entryId: string; status?: "cancelled" | "assigned" }
  | { type: "toggleAttendance"; id?: string; studentId: string; source?: "qr" | "manual"; role?: UserRole };

const OWNER_ONLY_ACTIONS = new Set([
  "updateSettings",
  "updateShift",
  "addShift",
  "toggleSeatActive",
  "updateSeatLabel",
]);

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Neon DATABASE_URL not configured." }, { status: 503 });
  }

  const session = getSessionFromCookieHeader(request.headers.get("cookie"));
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  // Re-verify active role from DB (never trust client-sent role!)
  const authSql = getSql();
  const userRows = await authSql`SELECT name, role, is_active FROM app_users WHERE id = ${session.userId} LIMIT 1`;
  const activeUser = userRows[0];
  if (!activeUser || !activeUser.is_active) {
    return NextResponse.json({ error: "Account is inactive or removed." }, { status: 401 });
  }
  const verifiedRole = activeUser.role as UserRole;
  const recordedByName = `${String(activeUser.name)} (${verifiedRole === "owner" ? "Admin" : "Staff"})`;

  let body: ActionBody;
  try {
    body = (await request.json()) as ActionBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (OWNER_ONLY_ACTIONS.has(body.type) && verifiedRole !== "owner") {
    return NextResponse.json(
      { error: "Only the Admin can modify library settings, timings, or seat configuration." },
      { status: 403 }
    );
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    let extraData: unknown = undefined;

    switch (body.type) {
      case "updateSettings": {
        const p = body.patch;
        await client.query(
          `UPDATE settings SET
             library_name = COALESCE($1, library_name),
             address = COALESCE($2, address),
             phone = COALESCE($3, phone),
             due_warning_days = COALESCE($4, due_warning_days),
             absence_alert_days = COALESCE($5, absence_alert_days),
             release_suggest_overdue_days = COALESCE($6, release_suggest_overdue_days),
             staff_enabled = COALESCE($7, staff_enabled),
             language = COALESCE($8, language),
             updated_at = NOW()
           WHERE id = 1`,
          [
            p.libraryName ?? null,
            p.address ?? null,
            p.phone ?? null,
            p.dueWarningDays ?? null,
            p.absenceAlertDays ?? null,
            p.releaseSuggestOverdueDays ?? null,
            p.staffEnabled ?? null,
            p.language ?? null,
          ]
        );
        break;
      }

      case "updateShift": {
        const p = body.patch;
        if (p.monthlyFee !== undefined && p.monthlyFee < 0) {
          throw new Error("Monthly fee cannot be negative.");
        }
        await client.query(
          `UPDATE shifts SET
             name = COALESCE($2, name),
             start_time = COALESCE($3, start_time),
             end_time = COALESCE($4, end_time),
             monthly_fee = COALESCE($5, monthly_fee),
             is_active = COALESCE($6, is_active)
           WHERE id = $1`,
          [
            body.shiftId,
            p.name ?? null,
            p.startTime ?? null,
            p.endTime ?? null,
            p.monthlyFee ?? null,
            p.isActive ?? null,
          ]
        );
        break;
      }

      case "addShift": {
        const s = body.input;
        if (!s.name.trim()) throw new Error("Shift name is required.");
        await client.query(
          `INSERT INTO shifts (id, name, start_time, end_time, monthly_fee, is_active)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [makeId("shift"), s.name.trim(), s.startTime, s.endTime, s.monthlyFee, s.isActive]
        );
        break;
      }

      case "toggleSeatActive": {
        const seatRes = await client.query(`SELECT is_active FROM seats WHERE id = $1`, [body.seatId]);
        if (seatRes.rowCount === 0) throw new Error("Seat not found.");
        const currentlyActive = Boolean(seatRes.rows[0].is_active);
        if (currentlyActive) {
          const activeAlot = await client.query(
            `SELECT id FROM allotments WHERE seat_id = $1 AND end_date IS NULL LIMIT 1`,
            [body.seatId]
          );
          if (activeAlot.rowCount && activeAlot.rowCount > 0) {
            throw new Error("Release active allotment(s) on this seat before disabling it.");
          }
        }
        await client.query(`UPDATE seats SET is_active = $2 WHERE id = $1`, [
          body.seatId,
          !currentlyActive,
        ]);
        break;
      }

      case "updateSeatLabel": {
        const trimmed = body.label.trim();
        if (!trimmed) throw new Error("Seat label cannot be empty.");
        await client.query(`UPDATE seats SET display_label = $2 WHERE id = $1`, [
          body.seatId,
          trimmed,
        ]);
        break;
      }

      case "addStudent": {
        const inp = body.input;
        if (!inp.name.trim() || !inp.mobile.trim()) {
          throw new Error("Student name and mobile number are required.");
        }
        if (containsFullAadhaar(inp.idProofLast4 || "") || containsFullAadhaar(inp.notes || "")) {
          throw new Error("Full 12-digit Aadhaar numbers are not allowed. Store only the last 4 digits.");
        }
        const id = body.id?.trim() || makeId("stu");
        const joinedOn = getTodayISO();
        const last4 = cleanLast4(inp.idProofLast4);
        await client.query(
          `INSERT INTO students (id, name, mobile, address, guardian_mobile, exam, joined_on, status, id_proof_type, id_proof_last4, notes)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            id,
            inp.name.trim(),
            inp.mobile.trim(),
            inp.address?.trim() ?? "",
            inp.guardianMobile?.trim() ?? "",
            inp.exam?.trim() || "General Study",
            joinedOn,
            inp.status ?? "active",
            inp.idProofType ?? "none",
            last4,
            inp.notes?.trim() || null,
          ]
        );
        extraData = {
          id,
          name: inp.name.trim(),
          mobile: inp.mobile.trim(),
          address: inp.address?.trim() ?? "",
          guardianMobile: inp.guardianMobile?.trim() ?? "",
          exam: inp.exam?.trim() || "General Study",
          joinedOn,
          status: inp.status ?? "active",
          idProofType: inp.idProofType ?? "none",
          idProofLast4: last4 ?? undefined,
          notes: inp.notes?.trim() || undefined,
        };
        break;
      }

      case "updateStudent": {
        const p = body.patch;
        if (containsFullAadhaar(p.idProofLast4 || "") || containsFullAadhaar(p.notes || "")) {
          throw new Error("Full 12-digit Aadhaar numbers are not allowed. Store only the last 4 digits.");
        }
        await client.query(
          `UPDATE students SET
             name = COALESCE($2, name),
             mobile = COALESCE($3, mobile),
             address = COALESCE($4, address),
             guardian_mobile = COALESCE($5, guardian_mobile),
             exam = COALESCE($6, exam),
             status = COALESCE($7, status),
             id_proof_type = COALESCE($8, id_proof_type),
             id_proof_last4 = CASE WHEN $9::boolean THEN $10 ELSE id_proof_last4 END,
             notes = COALESCE($11, notes)
           WHERE id = $1`,
          [
            body.studentId,
            p.name ?? null,
            p.mobile ?? null,
            p.address ?? null,
            p.guardianMobile ?? null,
            p.exam ?? null,
            p.status ?? null,
            p.idProofType ?? null,
            p.idProofLast4 !== undefined,
            cleanLast4(p.idProofLast4),
            p.notes ?? null,
          ]
        );
        break;
      }

      case "assignSeat": {
        const inp = body.input;
        const recordedBy = recordedByName;

        const seatRes = await client.query(`SELECT is_active FROM seats WHERE id = $1`, [inp.seatId]);
        if (seatRes.rowCount === 0 || !seatRes.rows[0].is_active) {
          throw new Error("Seat is not available or disabled.");
        }

        const shiftRes = await client.query(`SELECT monthly_fee FROM shifts WHERE id = $1`, [inp.shiftId]);
        if (shiftRes.rowCount === 0) throw new Error("Invalid shift.");
        const monthlyFee = Number(shiftRes.rows[0].monthly_fee);

        let studentId = inp.studentId;
        if (!studentId && inp.newStudent) {
          const ns = inp.newStudent;
          if (!ns.name.trim() || !ns.mobile.trim()) {
            throw new Error("Student name and mobile number are required.");
          }
          if (containsFullAadhaar(ns.idProofLast4 || "") || containsFullAadhaar(ns.notes || "")) {
            throw new Error("Never store a full 12-digit Aadhaar number.");
          }
          studentId = body.newStudentId?.trim() || makeId("stu");
          await client.query(
            `INSERT INTO students (id, name, mobile, address, guardian_mobile, exam, joined_on, status, id_proof_type, id_proof_last4, notes)
             VALUES ($1, $2, $3, $4, $5, $6, $7, 'active', $8, $9, $10)`,
            [
              studentId,
              ns.name.trim(),
              ns.mobile.trim(),
              ns.address?.trim() ?? "",
              ns.guardianMobile?.trim() ?? "",
              ns.exam?.trim() || "General Study",
              inp.startDate || getTodayISO(),
              ns.idProofType ?? "none",
              cleanLast4(ns.idProofLast4),
              ns.notes?.trim() || null,
            ]
          );
        } else if (studentId) {
          await client.query(`UPDATE students SET status = 'active' WHERE id = $1`, [studentId]);
        } else {
          throw new Error("Select or create a student.");
        }

        const periodDays = getPlanDurationDays(inp.planType, inp.customDays);
        const periodMonths =
          inp.planType === "quarterly"
            ? 3
            : inp.planType === "monthly"
              ? 1
              : Math.max(1, Math.round(periodDays / 30));
        const feeAmount =
          inp.planType === "quarterly"
            ? monthlyFee * 3
            : inp.planType === "custom"
              ? Math.round((monthlyFee / 30) * periodDays)
              : monthlyFee;
        const discount = Math.max(0, Math.min(feeAmount, inp.discount || 0));
        const netFee = Math.max(0, feeAmount - discount);
        const startDate = inp.startDate || getTodayISO();
        const periodEnd = addDaysISO(startDate, periodDays);
        const paidNow = Math.max(0, Math.round(inp.initialPayment || 0));
        const settled = paidNow >= netFee;

        const allotmentId = body.id?.trim() || makeId("alot");
        // PostgreSQL trigger `trg_no_allotment_overlap` guarantees no overlapping seat/student allotment!
        await client.query(
          `INSERT INTO allotments (id, student_id, seat_id, shift_id, start_date, end_date, plan_type, period_months, period_days, fee_amount, discount, paid_until, pending_period_start, pending_period_end)
           VALUES ($1, $2, $3, $4, $5, NULL, $6, $7, $8, $9, $10, $11, $12, $13)`,
          [
            allotmentId,
            studentId,
            inp.seatId,
            inp.shiftId,
            startDate,
            inp.planType,
            periodMonths,
            periodDays,
            feeAmount,
            discount,
            settled ? periodEnd : startDate,
            settled ? null : startDate,
            settled ? null : periodEnd,
          ]
        );

        let receipt: Payment | undefined;
        if (paidNow > 0) {
          const seqRes = await client.query(`SELECT nextval('receipt_no_seq')::int AS num`);
          const receiptNo = `SSL-${seqRes.rows[0].num}`;
          const payId = makeId("pay");
          const paidAt = new Date().toISOString();
          await client.query(
            `INSERT INTO payments (id, allotment_id, student_id, amount, mode, period_start, period_end, paid_at, receipt_no, recorded_by, notes, is_partial)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
            [
              payId,
              allotmentId,
              studentId,
              paidNow,
              inp.paymentMode,
              startDate,
              periodEnd,
              paidAt,
              receiptNo,
              recordedBy,
              settled ? "Seat allotment payment" : "Partial allotment payment",
              !settled,
            ]
          );
          receipt = {
            id: payId,
            allotmentId,
            studentId,
            amount: paidNow,
            mode: inp.paymentMode,
            periodStart: startDate,
            periodEnd,
            paidAt,
            receiptNo,
            recordedBy,
            notes: settled ? "Seat allotment payment" : "Partial allotment payment",
            isPartial: !settled,
          };
        }

        await client.query(
          `UPDATE waiting_list SET status = 'assigned' WHERE student_id = $1 AND status = 'waiting'`,
          [studentId]
        );
        extraData = { allotmentId, receipt };
        break;
      }

      case "changeSeat": {
        const seatRes = await client.query(`SELECT is_active FROM seats WHERE id = $1`, [body.newSeatId]);
        if (seatRes.rowCount === 0 || !seatRes.rows[0].is_active) {
          throw new Error("Target seat is disabled or not found.");
        }
        // Overlap trigger protects against moving onto an occupied seat
        await client.query(`UPDATE allotments SET seat_id = $2 WHERE id = $1 AND end_date IS NULL`, [
          body.allotmentId,
          body.newSeatId,
        ]);
        break;
      }

      case "releaseSeat": {
        const res = await client.query(
          `UPDATE allotments SET end_date = $2 WHERE id = $1 RETURNING student_id`,
          [body.allotmentId, getTodayISO()]
        );
        if (res.rowCount && res.rowCount > 0) {
          const stuId = String(res.rows[0].student_id);
          const stillActive = await client.query(
            `SELECT id FROM allotments WHERE student_id = $1 AND end_date IS NULL LIMIT 1`,
            [stuId]
          );
          if (!stillActive.rowCount || stillActive.rowCount === 0) {
            await client.query(`UPDATE students SET status = 'inactive' WHERE id = $1`, [stuId]);
          }
        }
        break;
      }

      case "recordPayment": {
        const inp = body.input;
        if (inp.amount <= 0) throw new Error("Payment amount must be greater than ₹0.");
        const aRes = await client.query(`SELECT * FROM allotments WHERE id = $1 FOR UPDATE`, [
          inp.allotmentId,
        ]);
        if (aRes.rowCount === 0) throw new Error("Allotment not found.");
        const ar = aRes.rows[0];
        const allotment = {
          id: String(ar.id),
          studentId: String(ar.student_id),
          seatId: String(ar.seat_id),
          shiftId: String(ar.shift_id),
          startDate: toLocalDateStr(ar.start_date),
          endDate: null,
          planType: ar.plan_type,
          periodMonths: Number(ar.period_months),
          periodDays: Number(ar.period_days),
          feeAmount: Number(ar.fee_amount),
          discount: Number(ar.discount),
          paidUntil: toLocalDateStr(ar.paid_until),
          pendingPeriodStart: ar.pending_period_start
            ? toLocalDateStr(ar.pending_period_start)
            : undefined,
          pendingPeriodEnd: ar.pending_period_end
            ? toLocalDateStr(ar.pending_period_end)
            : undefined,
        };

        const existingRes = await client.query(
          `SELECT * FROM payments WHERE allotment_id = $1`,
          [inp.allotmentId]
        );
        const existingPayments: Payment[] = existingRes.rows.map((r) => ({
          id: String(r.id),
          allotmentId: String(r.allotment_id),
          studentId: String(r.student_id),
          amount: Number(r.amount),
          mode: r.mode,
          periodStart: toLocalDateStr(r.period_start),
          periodEnd: toLocalDateStr(r.period_end),
          paidAt: r.paid_at instanceof Date ? r.paid_at.toISOString() : String(r.paid_at),
          receiptNo: String(r.receipt_no),
          recordedBy: String(r.recorded_by),
          isPartial: Boolean(r.is_partial),
        }));

        const settlement = computePaymentSettlement({
          allotment,
          existingPayments,
          newAmount: inp.amount,
          discountOverride: inp.discount,
          periodStart: inp.periodStart,
          periodEnd: inp.periodEnd,
        });

        const seqRes = await client.query(`SELECT nextval('receipt_no_seq')::int AS num`);
        const receiptNo = `SSL-${seqRes.rows[0].num}`;
        const payId = makeId("pay");
        const paidAt = new Date().toISOString();
        const recordedBy = recordedByName;
        const notes =
          inp.notes?.trim() || (settlement.advancesPaidUntil ? "Fee settled" : "Partial payment");

        await client.query(
          `INSERT INTO payments (id, allotment_id, student_id, amount, mode, period_start, period_end, paid_at, receipt_no, recorded_by, notes, is_partial)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
          [
            payId,
            allotment.id,
            allotment.studentId,
            Math.round(inp.amount),
            inp.mode,
            settlement.periodStart,
            settlement.periodEnd,
            paidAt,
            receiptNo,
            recordedBy,
            notes,
            !settlement.advancesPaidUntil,
          ]
        );

        await client.query(
          `UPDATE allotments SET
             discount = $2,
             paid_until = $3,
             pending_period_start = $4,
             pending_period_end = $5
           WHERE id = $1`,
          [
            allotment.id,
            inp.discount !== undefined ? Math.max(0, inp.discount) : allotment.discount,
            settlement.nextPaidUntil,
            settlement.advancesPaidUntil ? null : settlement.periodStart,
            settlement.advancesPaidUntil ? null : settlement.periodEnd,
          ]
        );

        extraData = {
          payment: {
            id: payId,
            allotmentId: allotment.id,
            studentId: allotment.studentId,
            amount: Math.round(inp.amount),
            mode: inp.mode,
            periodStart: settlement.periodStart,
            periodEnd: settlement.periodEnd,
            paidAt,
            receiptNo,
            recordedBy,
            notes,
            isPartial: !settlement.advancesPaidUntil,
          },
          advancesPaidUntil: settlement.advancesPaidUntil,
          remainingAfter: settlement.remainingAfter,
        };
        break;
      }

      case "addToWaitingList": {
        const exists = await client.query(
          `SELECT id FROM waiting_list WHERE student_id = $1 AND shift_id = $2 AND status = 'waiting' LIMIT 1`,
          [body.studentId, body.shiftId]
        );
        if (!exists.rowCount || exists.rowCount === 0) {
          await client.query(
            `INSERT INTO waiting_list (id, student_id, shift_id, notes, status)
             VALUES ($1, $2, $3, $4, 'waiting')`,
            [body.id?.trim() || makeId("wait"), body.studentId, body.shiftId, body.notes?.trim() || null]
          );
          await client.query(
            `UPDATE students SET status = 'waiting' WHERE id = $1 AND status <> 'active'`,
            [body.studentId]
          );
        }
        break;
      }

      case "removeFromWaitingList": {
        await client.query(`UPDATE waiting_list SET status = $2 WHERE id = $1`, [
          body.entryId,
          body.status ?? "cancelled",
        ]);
        break;
      }

      case "toggleAttendance": {
        const openRes = await client.query(
          `SELECT id FROM attendance WHERE student_id = $1 AND check_out IS NULL LIMIT 1`,
          [body.studentId]
        );
        if (openRes.rowCount && openRes.rowCount > 0) {
          await client.query(`UPDATE attendance SET check_out = NOW() WHERE id = $1`, [
            openRes.rows[0].id,
          ]);
          extraData = { checkedIn: false };
        } else {
          const src = body.source ?? "manual";
          const markedBy = src === "qr" ? "QR Gate" : recordedByName;
          await client.query(
            `INSERT INTO attendance (id, student_id, source, marked_by, verified)
             VALUES ($1, $2, $3, $4, TRUE)`,
            [body.id?.trim() || makeId("att"), body.studentId, src, markedBy]
          );
          extraData = { checkedIn: true };
        }
        break;
      }

      default:
        throw new Error("Unsupported action type.");
    }

    await client.query("COMMIT");
    const freshState = await fetchFullLibraryState(verifiedRole);
    if (verifiedRole === "staff") {
      const today = getTodayISO();
      freshState.payments = freshState.payments.filter((p) => p.paidAt.slice(0, 10) === today);
    }
    return NextResponse.json({ ok: true, data: extraData, state: freshState }, { status: 200 });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    const pgCode = (err as { code?: string })?.code;
    const message = err instanceof Error ? err.message : "Database error";
    const status = pgCode === "23P01" || pgCode === "23505" ? 409 : pgCode === "23514" ? 400 : 400;
    return NextResponse.json({ ok: false, error: message }, { status });
  } finally {
    client.release();
    await pool.end();
  }
}
