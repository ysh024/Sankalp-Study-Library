import { connection, NextResponse } from "next/server";
import { getSql, isDatabaseConfigured } from "@/lib/db/neon";
import { getSessionFromCookieHeader, hashPassword } from "@/lib/auth/session";

async function requireActiveOwner(request: Request) {
  const session = getSessionFromCookieHeader(request.headers.get("cookie"));
  if (!session || session.role !== "owner") return null;
  const sql = getSql();
  const rows = await sql`SELECT id, name, email, role, is_active FROM app_users WHERE id = ${session.userId} LIMIT 1`;
  const user = rows[0];
  if (!user || !user.is_active || user.role !== "owner") return null;
  return session;
}

export async function GET(request: Request) {
  await connection();

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ owner: null, staff: null });
  }
  const ownerSession = await requireActiveOwner(request);
  if (!ownerSession) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const sql = getSql();
  const rows = await sql`
    SELECT id, name, email, role, is_active, created_at
    FROM app_users
    ORDER BY role ASC, created_at DESC
  `;
  const owner = rows.find((r) => r.role === "owner") ?? null;
  const staff = rows.find((r) => r.role === "staff") ?? null;
  return NextResponse.json({ owner, staff });
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  }
  const ownerSession = await requireActiveOwner(request);
  if (!ownerSession) {
    return NextResponse.json({ error: "Only the Admin can manage staff access." }, { status: 403 });
  }

  let body:
    | { action: "upsertStaff"; name: string; email: string; password?: string }
    | { action: "toggleStaff"; isActive: boolean }
    | { action: "removeStaff" }
    | { action: "changeOwnerPassword"; newPassword: string };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const sql = getSql();

  try {
    if (body.action === "upsertStaff") {
      const name = body.name?.trim() ?? "";
      const email = body.email?.trim().toLowerCase() ?? "";
      if (!name || !email || !email.includes("@")) {
        return NextResponse.json({ error: "Enter valid staff name and email." }, { status: 400 });
      }

      const existing = await sql`SELECT id FROM app_users WHERE role = 'staff' LIMIT 1`;
      if (existing.length > 0) {
        const staffId = String(existing[0].id);
        if (body.password && body.password.length > 0) {
          if (body.password.length < 8) {
            return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
          }
          await sql`
            UPDATE app_users
            SET name = ${name}, email = ${email}, password_hash = ${hashPassword(body.password)}, is_active = TRUE
            WHERE id = ${staffId}
          `;
        } else {
          await sql`
            UPDATE app_users
            SET name = ${name}, email = ${email}
            WHERE id = ${staffId}
          `;
        }
      } else {
        if (!body.password || body.password.length < 8) {
          return NextResponse.json({ error: "Set a password (min 8 characters) for the staff account." }, { status: 400 });
        }
        const staffId = `usr-staff-${Date.now().toString(36)}`;
        await sql`
          INSERT INTO app_users (id, name, email, role, password_hash, is_active)
          VALUES (${staffId}, ${name}, ${email}, 'staff', ${hashPassword(body.password)}, TRUE)
        `;
      }
    } else if (body.action === "toggleStaff") {
      await sql`UPDATE app_users SET is_active = ${Boolean(body.isActive)} WHERE role = 'staff'`;
    } else if (body.action === "removeStaff") {
      await sql`DELETE FROM app_users WHERE role = 'staff'`;
    } else if (body.action === "changeOwnerPassword") {
      if (!body.newPassword || body.newPassword.length < 8) {
        return NextResponse.json({ error: "New password must be at least 8 characters." }, { status: 400 });
      }
      await sql`
        UPDATE app_users
        SET password_hash = ${hashPassword(body.newPassword)}
        WHERE id = ${ownerSession.userId}
      `;
    }

    const rows = await sql`
      SELECT id, name, email, role, is_active, created_at
      FROM app_users
      ORDER BY role ASC, created_at DESC
    `;
    return NextResponse.json({
      ok: true,
      owner: rows.find((r) => r.role === "owner") ?? null,
      staff: rows.find((r) => r.role === "staff") ?? null,
    });
  } catch (err) {
    const code = (err as { code?: string })?.code;
    const msg =
      code === "23505"
        ? "That email is already used by the other account."
        : err instanceof Error
          ? err.message
          : "Operation failed.";
    return NextResponse.json({ error: msg }, { status: code === "23505" ? 409 : 500 });
  }
}
