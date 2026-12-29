import { NextResponse } from "next/server";
import { getSql, isDatabaseConfigured } from "@/lib/db/neon";
import { createSessionToken, hashPassword, setSessionCookie } from "@/lib/auth/session";

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  }

  let body: { name?: string; email?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const name = body.name?.trim() ?? "";
  const email = body.email?.trim().toLowerCase() ?? "";
  const password = body.password ?? "";

  if (!name || !email || !email.includes("@")) {
    return NextResponse.json({ error: "Enter a valid name and email address." }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
  }

  try {
    const sql = getSql();
    const existing = await sql`SELECT COUNT(*)::int AS cnt FROM app_users WHERE role = 'owner'`;
    if (Number(existing[0]?.cnt ?? 0) > 0) {
      return NextResponse.json(
        { error: "Admin account is already set up. Please sign in." },
        { status: 403 }
      );
    }

    const userId = `usr-owner-${Date.now().toString(36)}`;
    const passwordHash = hashPassword(password);
    await sql`
      INSERT INTO app_users (id, name, email, role, password_hash, is_active)
      VALUES (${userId}, ${name}, ${email}, 'owner', ${passwordHash}, TRUE)
    `;

    const token = createSessionToken({ userId, name, email, role: "owner" });
    const response = NextResponse.json({
      ok: true,
      user: { userId, name, email, role: "owner" },
    });
    setSessionCookie(response, token);
    return response;
  } catch (err) {
    console.error("[POST /api/auth/setup]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Setup failed." },
      { status: 500 }
    );
  }
}
