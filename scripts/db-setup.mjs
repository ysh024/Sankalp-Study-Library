import fs from "node:fs";
import path from "node:path";
import { Pool } from "@neondatabase/serverless";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const dbUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!dbUrl) {
  console.error("ERROR: DATABASE_URL_UNPOOLED or DATABASE_URL is missing in .env.local");
  process.exit(1);
}

const pool = new Pool({ connectionString: dbUrl });

try {
  const ping = await pool.query("SELECT current_database() AS db, version() AS ver");
  console.log("CONNECTED_DB=" + ping.rows[0].db);

  // 1. Apply full schema (idempotent)
  const schemaPath = path.resolve(process.cwd(), "db", "schema.sql");
  const schemaSql = fs.readFileSync(schemaPath, "utf8");
  await pool.query(schemaSql);
  console.log("SCHEMA_APPLIED=OK");

  // 2. Seed singleton settings row
  await pool.query(
    `INSERT INTO settings (id, library_name, address, phone, due_warning_days, absence_alert_days, release_suggest_overdue_days, currency, timezone, staff_enabled, language)
     VALUES (1, 'Sankalp Study Library', '2nd Floor, Main Market Road, New Delhi', '9810012345', 5, 7, 10, 'INR', 'Asia/Kolkata', TRUE, 'en')
     ON CONFLICT (id) DO NOTHING`
  );

  // 3. Seed single hall timing (8:00 AM – 9:00 PM)
  await pool.query(
    `INSERT INTO shifts (id, name, start_time, end_time, monthly_fee, is_active)
     VALUES ('shift-regular', 'Regular (8 AM – 9 PM)', '08:00', '21:00', 800, TRUE)
     ON CONFLICT (id) DO NOTHING`
  );

  // 4. Seed all 72 seats (A: 1–18, B: 19–36, C: 37–54, D: 55–72)
  const rows = [
    { row: "A", start: 1 },
    { row: "B", start: 19 },
    { row: "C", start: 37 },
    { row: "D", start: 55 },
  ];
  for (const { row, start } of rows) {
    for (let pos = 1; pos <= 18; pos++) {
      const num = start + pos - 1;
      await pool.query(
        `INSERT INTO seats (id, number, display_label, row, position, is_active)
         VALUES ($1, $2, $3, $4, $5, TRUE)
         ON CONFLICT (id) DO NOTHING`,
        [`seat-${num}`, num, String(num), row, pos]
      );
    }
  }

  const counts = await pool.query(
    `SELECT
       (SELECT count(*)::int FROM seats) AS seats,
       (SELECT count(*)::int FROM shifts) AS shifts,
       (SELECT count(*)::int FROM students) AS students,
       (SELECT count(*)::int FROM allotments) AS allotments,
       (SELECT count(*)::int FROM payments) AS payments`
  );
  console.log("DB_COUNTS=" + JSON.stringify(counts.rows[0]));
} catch (err) {
  console.error("SETUP_FAILED:", err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
} finally {
  await pool.end();
}
