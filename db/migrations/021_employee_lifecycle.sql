-- S3-DEV-05: Employee soft-delete and restore metadata.
-- Preserve existing employee, user, and job history rows.
ALTER TABLE employee
  ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS deleted_by BIGINT NULL;

CREATE INDEX IF NOT EXISTS employee_deleted_status_idx ON employee (is_deleted);
