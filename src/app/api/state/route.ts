import { connection, NextResponse } from "next/server";
import { getSql, isDatabaseConfigured } from "@/lib/db/neon";
import { fetchFullLibraryState } from "@/lib/db/repository";
import { getSessionFromCookieHeader } from "@/lib/auth/session";
import { getTodayISO } from "@/lib/format";

export async function GET(request: Request) {
  await connection();

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ mode: "mock", state: null }, { status: 200 });
  }

  try {
    const session = getSessionFromCookieHeader(request.headers.get("cookie"));
    if (!session) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    // Re-verify active status directly in DB so paused staff loses access immediately
    const sql = getSql();
    const userRes = await sql`SELECT role, is_active FROM app_users WHERE id = ${session.userId} LIMIT 1`;
    const dbUser = userRes[0];
    if (!dbUser || !dbUser.is_active) {
      return NextResponse.json({ error: "Account is inactive or removed." }, { status: 401 });
    }

    const role = dbUser.role as "owner" | "staff";
    const state = await fetchFullLibraryState(role);

    // Protect Owner revenue history: Staff only sees today's payment entries
    if (role === "staff") {
      const today = getTodayISO();
      state.payments = state.payments.filter((p) => p.paidAt.slice(0, 10) === today);
    }

    return NextResponse.json({ mode: "neon", state }, { status: 200 });
  } catch (err) {
    console.error("[GET /api/state]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}
