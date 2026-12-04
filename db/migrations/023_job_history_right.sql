-- S3-DEV-08: Salary-bearing job history requires an explicit HR right.
-- Existing users and administrators are not granted the new right automatically.
BEGIN;

ALTER TABLE user_rights
  ADD COLUMN IF NOT EXISTS can_view_job_history BOOLEAN NOT NULL DEFAULT FALSE;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'user_rights'::regclass
      AND conname = 'user_rights_job_history_hr_only'
  ) THEN
    ALTER TABLE user_rights ADD CONSTRAINT user_rights_job_history_hr_only
      CHECK (NOT can_view_job_history OR module_name = 'Human Resources');
  END IF;
END $$;

COMMIT;
