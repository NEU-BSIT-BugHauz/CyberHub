-- S3-DEV-03: Align the original employee table with the active employee flag
-- already required by authentication and user management.
ALTER TABLE employee
  ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS jobhistory_employee_effective_idx
  ON jobhistory (empno, effdate DESC, jobcode DESC);
