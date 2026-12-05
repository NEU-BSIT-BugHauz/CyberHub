-- 029_job_history_unique_date_and_user_link.sql
-- S3-DBA-02: Enforce no duplicate effective dates per employee in jobhistory
-- S3-DBA-03: Verify and enforce app user (users.empno) -> employee(empno) link

BEGIN;

-- 1. S3-DBA-02: Prevent duplicate effective dates per employee in jobhistory
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM jobhistory
        GROUP BY empno, effdate
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'Cannot add unique constraint on jobhistory(empno, effdate): duplicate effective dates already exist.';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'jobhistory'::regclass
          AND conname = 'uq_jobhistory_empno_effdate'
    ) THEN
        ALTER TABLE jobhistory
            ADD CONSTRAINT uq_jobhistory_empno_effdate
            UNIQUE (empno, effdate);
    END IF;
END $$;

-- Drop redundant non-unique index superseded by uq_jobhistory_empno_effdate
DROP INDEX IF EXISTS jobhistory_employee_effective_idx;

-- 2. S3-DBA-03: Ensure users.empno column, unique index, and ON DELETE RESTRICT FK exist
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS empno VARCHAR(5);

CREATE UNIQUE INDEX IF NOT EXISTS users_empno_unique_idx
    ON users (empno)
    WHERE empno IS NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'users_empno_fkey'
          AND conrelid = 'users'::regclass
    ) THEN
        ALTER TABLE users
            ADD CONSTRAINT users_empno_fkey
            FOREIGN KEY (empno)
            REFERENCES employee (empno)
            ON DELETE RESTRICT;
    END IF;
END $$;

COMMIT;
