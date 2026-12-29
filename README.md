# Sankalp Study Library — Seat Manager

A modern, high-contrast **Library Seat Management** web application built with **Next.js 16 (App Router)** and **Neon Serverless PostgreSQL**. Designed for single-hall Indian study libraries / reading rooms to replace paper registers with a live 72-seat floor plan, fee tracking, printable receipts, WhatsApp reminders, attendance, Excel import/export, and strict Admin + 1 Staff access control.

---

## Features

- **Dashboard (`/`):** Live occupied/free/disabled counts, inside-now tracker, today's visitors, monthly collection & pending KPIs (Admin-only financial visibility), row occupancy cards, due/overdue fee strip, and smart alerts.
- **Interactive 72-Seat Hall Map (`/map`):**
  - Realistic single-hall blueprint matching **Row D (Back Wall, 55–72)** → Walking Aisle → **Shared Double-Sided Study Table (Rows C & B, 37–54 / 19–36)** → Walking Aisle → **Row A (Entry Wall, 1–18)** with the **Main Entrance Door beside Seat 1**.
  - **Zero horizontal scroll** on desktop (`4 × 18` grid) and mobile (4-column vertical hall).
  - One-click **`1 → 18` / `18 → 1`** flip toggle, Comfort Zoom mode, search highlight, status filter pills, row mini occupancy progress bars, and **Arrow Keys + Enter** keyboard navigation.
  - Click any free seat to assign or any occupied seat to collect fees, swap seats, mark attendance, or release.
- **Students (`/students`, `/students/[id]`):**
  - Active, Waiting List, and Past/Inactive tabs with search by name, mobile, exam, or seat.
  - **In-app Edit Student modal** with 10-digit Indian mobile validation.
  - **Excel / CSV Bulk Import** (`.xlsx`, `.xls`, `.csv`) with downloadable sample template, live preview, invalid mobile flagging, and full 12-digit Aadhaar blocking.
  - Complete profile view with seat history, payment log, and attendance log.
- **Fees & Receipts (`/fees`):**
  - Overdue, Due Soon, and Payment Log tabs with **14-day Fee Renewal Calendar strip**.
  - Cash / UPI recording with discounts, quick-fill chips (`Full` / `Half` / `₹500`), and partial payment tracking (`paid_until` advances only when fully settled).
  - Dedicated **printable A5 receipt** (`SSL-` series) with WhatsApp share button and authorized signature line.
  - Guided **WhatsApp Reminder Queue** using free prefilled `wa.me` links.
- **Attendance (`/attendance`):** One-tap check-in / check-out, absence alert badges (`7+ days`), and rotating signed Gate QR preview.
- **Reports (`/reports`, Admin-only):** Interactive `recharts` **Cash vs UPI Donut** and **Row Occupancy Stacked Bar** charts, exam mix, top pending balances, and real **Excel (`.xlsx`) export** (`Payments` + `Students` sheets).
- **Settings (`/settings`, Admin-only):** Explicit-save editors for library details, single hall timing (`Regular 8 AM – 9 PM`) & monthly fee, alert rules, custom seat labels, language selector, and **Staff Account Management** (strictly **1 Admin + max 1 Staff**).
- **UI & Polish:** Light & Dark mode with zero white hover flashes, custom slim scrollbars, accessible keyboard-navigable `<CustomSelect />` dropdowns (zero native `<select>` elements), floating toast notifications, and `Ctrl+K` Quick Jump modal.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js `16.5.3` (App Router, Turbopack, React `19.3.1`, TypeScript `5`) |
| Styling | Tailwind CSS `4.3.3` + `lucide-react` |
| Database | Neon Serverless PostgreSQL (`@neondatabase/serverless`) |
| Auth & Security | Node `crypto.scryptSync` + HMAC-SHA256 `HttpOnly` signed cookies (`ssl_session`) |
| Charts & Spreadsheets | `recharts` + `xlsx` |

---

## Database & Privacy Guards

Schema lives in [db/schema.sql](db/schema.sql) and is idempotent:

- **Single Hall Defaults:** 72 seats (`A: 1–18`, `B: 19–36`, `C: 37–54`, `D: 55–72`) + 1 hall timing (`shift-regular`, `08:00–21:00`, ₹800/month).
- **Double-Booking Prevention:** PostgreSQL trigger `trg_no_allotment_overlap` with `pg_advisory_xact_lock` blocks overlapping active allotments on both seat and student.
- **Aadhaar Privacy Guard:** Hard `CHECK` constraint (`id_proof_last4 ~ '^[0-9]{4}$'`) ensures full 12-digit Aadhaar numbers are never stored.
- **Admin + 1 Staff Constraint:** Partial unique indexes (`idx_single_active_owner`, `idx_single_active_staff`) enforce at most one active Admin and one active Staff account.
- **No Hard Deletes:** Allotments use `end_date`; payments stay immutable with sequential `receipt_no_seq` numbering (`SSL-1001+`).
- **IST-Safe Dates:** All `DATE` values are formatted using local calendar fields to avoid UTC off-by-one shifts.

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Create `.env.local`** from `.env.example` and fill in your Neon URLs and random secrets:
   ```bash
   cp .env.example .env.local
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

3. **Initialize Neon schema & seed 72 seats + default timing:**
   ```bash
   npm run db:setup
   ```

4. **Start the dev server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` — on a fresh database, you will be routed to `/login` to create the single **Admin** account.

---

## Scripts & Verification

```bash
npm run dev         # Start local dev server
npm run db:setup    # Apply idempotent Neon schema + seed defaults
npm run lint        # Run ESLint
npm run typecheck   # Run TypeScript check (tsc --noEmit)
npm run build       # Production Next.js build
```

---

## Deploying to Vercel

1. Push this repository to GitHub (`.env.local` is ignored by `.gitignore`; `.env.example` is tracked safely).
2. Import the repo in Vercel.
3. Add these **Environment Variables** in Vercel Project Settings:
   - `DATABASE_URL`
   - `DATABASE_URL_UNPOOLED`
   - `AUTH_SECRET` (random 32+ bytes base64)
   - `QR_SIGNING_SECRET` (random 32+ bytes base64)
   - `NEXT_PUBLIC_APP_URL` (your deployed Vercel URL)
4. Ensure `npm run db:setup` has been run once against the target Neon database.
5. Deploy and create your Admin account on `/login`.

---

## Roadmap for Multi-Library Commercialization

- White-label branding settings (custom receipt prefix, QR prefix, logo upload)
- Configurable seat counts, rows, and optional Morning/Evening/Full-Day shift modes
- Public signed `/checkin` route for student self-scan QR attendance
- Complete Hindi UI dictionary (`src/i18n/hi.ts`)
- Expenses & net profit tracker + security deposit/locker tracking
- Multi-tenancy (`library_id`), self-serve onboarding, password reset, and Razorpay billing
