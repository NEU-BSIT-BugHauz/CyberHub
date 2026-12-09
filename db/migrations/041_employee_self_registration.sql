-- Stage self-registration requests without creating unverified HR records.
-- Existing accounts and employee records remain unchanged.
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS requested_empno varchar(5),
  ADD COLUMN IF NOT EXISTS requested_firstname varchar(15),
  ADD COLUMN IF NOT EXISTS requested_lastname varchar(15);

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.users'::regclass
      AND conname = 'users_employee_registration_request_check'
  ) THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_employee_registration_request_check CHECK (
        (requested_empno IS NULL AND requested_firstname IS NULL AND requested_lastname IS NULL)
        OR (
          empno IS NULL AND role = 'user' AND status IN ('pending', 'blocked')
          AND requested_empno IS NOT NULL AND requested_empno ~ '^[A-Z0-9]{5}$'
          AND requested_firstname IS NOT NULL AND btrim(requested_firstname) <> ''
          AND requested_lastname IS NOT NULL AND btrim(requested_lastname) <> ''
        )
      );
  END IF;
END
$migration$;

-- One reservation per employee number, even if HR creates a record while
-- a request is pending. Existing linked accounts already have unique empno.
CREATE UNIQUE INDEX IF NOT EXISTS users_employee_number_reservation_unique_idx
  ON public.users ((COALESCE(empno, requested_empno)))
  WHERE empno IS NOT NULL OR requested_empno IS NOT NULL;
