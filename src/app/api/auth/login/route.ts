import { NextResponse } from "next/server";
import { getSql, isDatabaseConfigured } from "@/lib/db/neon";
import { createSessionToken, setSessionCookie, verifyPassword } from "@/lib/auth/session";

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  }

  let body: { email?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const email = body.email?.trim().toLowerCase() ?? "";
  const password = body.password ?? "";
  if (!email || !password) {
    return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
  }

  try {
    const sql = getSql();
    const rows = await sql`
      SELECT id, name, email, role, password_hash, is_active
      FROM app_users
      WHERE LOWER(email) = ${email}
      LIMIT 1
    `;
    const user = rows[0];
    if (!user || !verifyPassword(password, String(user.password_hash))) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }
    if (!user.is_active) {
      return NextResponse.json(
        { error: "This account is paused by the Admin. Please contact the library owner." },
        { status: 403 }
      );
    }

    const sessionUser = {
      userId: String(user.id),
      name: String(user.name),
      email: String(user.email),
      role: user.role as "owner" | "staff",
    };
    const token = createSessionToken(sessionUser);
    const response = NextResponse.json({ ok: true, user: sessionUser });
    setSessionCookie(response, token);
    return response;
  } catch (err) {
    console.error("[POST /api/auth/login]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sign in failed." },
      { status: 500 }
    );
  }
}
