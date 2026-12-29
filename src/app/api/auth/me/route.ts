import { connection, NextResponse } from "next/server";
import { getSql, isDatabaseConfigured } from "@/lib/db/neon";
import { getSessionFromCookieHeader } from "@/lib/auth/session";

export async function GET(request: Request) {
  await connection();

  if (!isDatabaseConfigured()) {
    return NextResponse.json({
      mode: "mock",
      authenticated: true,
      needsSetup: false,
      user: { userId: "mock-owner", name: "Admin (Demo)", email: "owner@sankalplibrary.in", role: "owner" },
    });
  }

  try {
    const sql = getSql();
    const ownerRes = await sql`SELECT COUNT(*)::int AS cnt FROM app_users WHERE role = 'owner'`;
    const needsSetup = Number(ownerRes[0]?.cnt ?? 0) === 0;
    const session = getSessionFromCookieHeader(request.headers.get("cookie"));

    if (!session) {
      return NextResponse.json({
        mode: "neon",
        authenticated: false,
        needsSetup,
        user: null,
      });
    }

    // Re-check user is still active in DB (so pausing/removing staff immediately revokes access!)
    const userRes = await sql`
      SELECT id, name, email, role, is_active
      FROM app_users
      WHERE id = ${session.userId}
      LIMIT 1
    `;
    const dbUser = userRes[0];
    if (!dbUser || !dbUser.is_active) {
      return NextResponse.json({
        mode: "neon",
        authenticated: false,
        needsSetup,
        user: null,
      });
    }

    return NextResponse.json({
      mode: "neon",
      authenticated: true,
      needsSetup: false,
      user: {
        userId: String(dbUser.id),
        name: String(dbUser.name),
        email: String(dbUser.email),
        role: dbUser.role as "owner" | "staff",
      },
    });
  } catch (err) {
    console.error("[GET /api/auth/me]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Auth check failed" },
      { status: 500 }
    );
  }
}
