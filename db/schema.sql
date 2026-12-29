-- Sankalp Study Library — Neon Serverless PostgreSQL Schema (Phase 2)
-- Safe to re-run (idempotent where possible).

CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  library_name TEXT NOT NULL DEFAULT 'Sankalp Study Library',
  address TEXT NOT NULL DEFAULT '2nd Floor, Main Market Road, New Delhi',
  phone TEXT NOT NULL DEFAULT '9810012345',
  due_warning_days INTEGER NOT NULL DEFAULT 5 CHECK (due_warning_days >= 1 AND due_warning_days <= 30),
  absence_alert_days INTEGER NOT NULL DEFAULT 7 CHECK (absence_alert_days >= 2 AND absence_alert_days <= 60),
  release_suggest_overdue_days INTEGER NOT NULL DEFAULT 10 CHECK (release_suggest_overdue_days >= 3 AND release_suggest_overdue_days <= 90),
  currency TEXT NOT NULL DEFAULT 'INR',
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  staff_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hi')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS app_users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'staff')),
  password_hash TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS seats (
  id TEXT PRIMARY KEY,
  number INTEGER NOT NULL UNIQUE CHECK (number >= 1 AND number <= 500),
  display_label TEXT NOT NULL,
  row TEXT NOT NULL CHECK (row IN ('A', 'B', 'C', 'D')),
  position INTEGER NOT NULL CHECK (position >= 1 AND position <= 50),
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS shifts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  start_time TEXT NOT NULL CHECK (start_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  end_time TEXT NOT NULL CHECK (end_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  monthly_fee INTEGER NOT NULL CHECK (monthly_fee >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  mobile TEXT NOT NULL,
  photo_url TEXT,
  address TEXT NOT NULL DEFAULT '',
  guardian_mobile TEXT NOT NULL DEFAULT '',
  exam TEXT NOT NULL DEFAULT 'General Study',
  joined_on DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'waiting')),
  id_proof_type TEXT NOT NULL DEFAULT 'none' CHECK (id_proof_type IN ('none', 'aadhaar_last4', 'pan', 'voter_id', 'driving_license', 'student_id')),
  -- Hard privacy guard: NEVER store full 12-digit Aadhaar numbers (only optional last 4 digits)
  id_proof_last4 TEXT CHECK (id_proof_last4 IS NULL OR id_proof_last4 ~ '^[0-9]{4}$'),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS allotments (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  seat_id TEXT NOT NULL REFERENCES seats(id) ON DELETE RESTRICT,
  shift_id TEXT NOT NULL REFERENCES shifts(id) ON DELETE RESTRICT,
  start_date DATE NOT NULL,
  end_date DATE,
  plan_type TEXT NOT NULL DEFAULT 'monthly' CHECK (plan_type IN ('monthly', 'quarterly', 'custom')),
  period_months INTEGER NOT NULL DEFAULT 1 CHECK (period_months >= 1),
  period_days INTEGER NOT NULL DEFAULT 30 CHECK (period_days >= 1 AND period_days <= 366),
  fee_amount INTEGER NOT NULL CHECK (fee_amount >= 0),
  discount INTEGER NOT NULL DEFAULT 0 CHECK (discount >= 0 AND discount <= fee_amount),
  paid_until DATE NOT NULL,
  pending_period_start DATE,
  pending_period_end DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  allotment_id TEXT NOT NULL REFERENCES allotments(id) ON DELETE RESTRICT,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  amount INTEGER NOT NULL CHECK (amount > 0),
  mode TEXT NOT NULL CHECK (mode IN ('cash', 'upi')),
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  receipt_no TEXT NOT NULL UNIQUE,
  recorded_by TEXT NOT NULL,
  notes TEXT,
  is_partial BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS attendance (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  check_in TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  check_out TIMESTAMPTZ,
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('qr', 'manual')),
  marked_by TEXT NOT NULL DEFAULT 'Owner',
  verified BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS waiting_list (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  shift_id TEXT NOT NULL REFERENCES shifts(id) ON DELETE RESTRICT,
  notes TEXT,
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'assigned', 'cancelled'))
);

CREATE SEQUENCE IF NOT EXISTS receipt_no_seq START 1001;

-- Hard single-admin + max 1 active staff enforcement
CREATE UNIQUE INDEX IF NOT EXISTS idx_single_active_owner ON app_users (role) WHERE role = 'owner' AND is_active = TRUE;
CREATE UNIQUE INDEX IF NOT EXISTS idx_single_active_staff ON app_users (role) WHERE role = 'staff' AND is_active = TRUE;

-- Helpful lookup indexes
CREATE INDEX IF NOT EXISTS idx_allotments_active_seat ON allotments(seat_id) WHERE end_date IS NULL;
CREATE INDEX IF NOT EXISTS idx_allotments_active_student ON allotments(student_id) WHERE end_date IS NULL;
CREATE INDEX IF NOT EXISTS idx_payments_allotment ON payments(allotment_id);
CREATE INDEX IF NOT EXISTS idx_payments_paid_at ON payments(paid_at DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_student_open ON attendance(student_id) WHERE check_out IS NULL;
CREATE INDEX IF NOT EXISTS idx_attendance_checkin ON attendance(check_in DESC);
CREATE INDEX IF NOT EXISTS idx_waiting_active ON waiting_list(shift_id) WHERE status = 'waiting';

-- Helper: convert "HH:MM" to minutes since midnight
CREATE OR REPLACE FUNCTION hhmm_to_minutes(t TEXT)
RETURNS INTEGER LANGUAGE SQL IMMUTABLE AS $$
  SELECT split_part(t, ':', 1)::int * 60 + split_part(t, ':', 2)::int;
$$;

-- Helper: check if two [start, end) shift windows overlap (supports cross-midnight)
CREATE OR REPLACE FUNCTION shifts_time_overlap(s1 TEXT, e1 TEXT, s2 TEXT, e2 TEXT)
RETURNS BOOLEAN LANGUAGE PLPGSQL IMMUTABLE AS $$
DECLARE
  a1 INT := hhmm_to_minutes(s1);
  b1 INT := hhmm_to_minutes(e1);
  a2 INT := hhmm_to_minutes(s2);
  b2 INT := hhmm_to_minutes(e2);
  segs1 INT[][];
  segs2 INT[][];
  i INT;
  j INT;
BEGIN
  IF a1 = b1 THEN
    segs1 := ARRAY[ARRAY[0, 1440]];
  ELSIF b1 > a1 THEN
    segs1 := ARRAY[ARRAY[a1, b1]];
  ELSE
    segs1 := ARRAY[ARRAY[a1, 1440], ARRAY[0, b1]];
  END IF;

  IF a2 = b2 THEN
    segs2 := ARRAY[ARRAY[0, 1440]];
  ELSIF b2 > a2 THEN
    segs2 := ARRAY[ARRAY[a2, b2]];
  ELSE
    segs2 := ARRAY[ARRAY[a2, 1440], ARRAY[0, b2]];
  END IF;

  FOR i IN 1..array_length(segs1, 1) LOOP
    FOR j IN 1..array_length(segs2, 1) LOOP
      IF segs1[i][1] < segs2[j][2] AND segs2[j][1] < segs1[i][2] THEN
        RETURN TRUE;
      END IF;
    END LOOP;
  END LOOP;

  RETURN FALSE;
END;
$$;

-- Hard DB Rule: block overlapping active allotments on BOTH seat and student
CREATE OR REPLACE FUNCTION enforce_no_allotment_overlap()
RETURNS TRIGGER LANGUAGE PLPGSQL AS $$
DECLARE
  new_start TEXT;
  new_end TEXT;
  seat_conflict TEXT;
  student_conflict TEXT;
BEGIN
  -- Released allotments don't block active seats/students
  IF NEW.end_date IS NOT NULL THEN
    RETURN NEW;
  END IF;

  SELECT start_time, end_time INTO new_start, new_end
  FROM shifts WHERE id = NEW.shift_id;

  IF new_start IS NULL THEN
    RAISE EXCEPTION 'Invalid shift_id: %', NEW.shift_id;
  END IF;

  -- Serialize concurrent writes for the same seat/student
  PERFORM pg_advisory_xact_lock(hashtext('seat:' || NEW.seat_id));
  PERFORM pg_advisory_xact_lock(hashtext('student:' || NEW.student_id));

  SELECT a.id INTO seat_conflict
  FROM allotments a
  JOIN shifts sh ON sh.id = a.shift_id
  WHERE a.end_date IS NULL
    AND a.seat_id = NEW.seat_id
    AND a.id <> NEW.id
    AND shifts_time_overlap(new_start, new_end, sh.start_time, sh.end_time)
  LIMIT 1;

  IF seat_conflict IS NOT NULL THEN
    RAISE EXCEPTION 'Seat % already has an overlapping active allotment (%)', NEW.seat_id, seat_conflict
      USING ERRCODE = '23P01';
  END IF;

  SELECT a.id INTO student_conflict
  FROM allotments a
  JOIN shifts sh ON sh.id = a.shift_id
  WHERE a.end_date IS NULL
    AND a.student_id = NEW.student_id
    AND a.id <> NEW.id
    AND shifts_time_overlap(new_start, new_end, sh.start_time, sh.end_time)
  LIMIT 1;

  IF student_conflict IS NOT NULL THEN
    RAISE EXCEPTION 'Student % already has an overlapping active allotment (%)', NEW.student_id, student_conflict
      USING ERRCODE = '23P01';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_no_allotment_overlap ON allotments;
CREATE TRIGGER trg_no_allotment_overlap
  BEFORE INSERT OR UPDATE ON allotments
  FOR EACH ROW
  EXECUTE FUNCTION enforce_no_allotment_overlap();
