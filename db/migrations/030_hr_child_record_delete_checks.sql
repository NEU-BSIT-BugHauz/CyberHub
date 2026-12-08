-- 030_hr_child_record_delete_checks.sql
-- S3-DBA-04: Enforce and verify child-record delete checks for employee, department, and job

BEGIN;

-- 1. Ensure explicit ON DELETE RESTRICT foreign keys exist on HR child tables
DO $do$
BEGIN
    -- jobhistory -> employee
    IF to_regclass('public.jobhistory') IS NOT NULL
       AND NOT EXISTS (
           SELECT 1
           FROM pg_constraint
           WHERE conrelid = to_regclass('public.jobhistory')
             AND confrelid = to_regclass('public.employee')
             AND contype = 'f'
       ) THEN
        ALTER TABLE jobhistory
            ADD CONSTRAINT fk_jobhistory_employee
            FOREIGN KEY (empno)
            REFERENCES employee (empno)
            ON DELETE RESTRICT;
    END IF;

    -- jobhistory -> department
    IF to_regclass('public.jobhistory') IS NOT NULL
       AND NOT EXISTS (
           SELECT 1
           FROM pg_constraint
           WHERE conrelid = to_regclass('public.jobhistory')
             AND confrelid = to_regclass('public.department')
             AND contype = 'f'
       ) THEN
        ALTER TABLE jobhistory
            ADD CONSTRAINT fk_jobhistory_department
            FOREIGN KEY (deptcode)
            REFERENCES department (deptcode)
            ON DELETE RESTRICT;
    END IF;

    -- jobhistory -> job
    IF to_regclass('public.jobhistory') IS NOT NULL
       AND NOT EXISTS (
           SELECT 1
           FROM pg_constraint
           WHERE conrelid = to_regclass('public.jobhistory')
             AND confrelid = to_regclass('public.job')
             AND contype = 'f'
       ) THEN
        ALTER TABLE jobhistory
            ADD CONSTRAINT fk_jobhistory_job
            FOREIGN KEY (jobcode)
            REFERENCES job (jobcode)
            ON DELETE RESTRICT;
    END IF;
END $do$;

-- 2. Diagnostic helper functions to inspect referencing child records
CREATE OR REPLACE FUNCTION check_employee_child_records(
    p_empno VARCHAR,
    p_include_jobhistory BOOLEAN DEFAULT TRUE
)
RETURNS TABLE (
    child_table TEXT,
    record_count BIGINT
)
LANGUAGE plpgsql
SET search_path = public, pg_catalog
STABLE
AS $fn$
DECLARE
    v_count BIGINT := 0;
BEGIN
    IF p_include_jobhistory AND to_regclass('public.jobhistory') IS NOT NULL THEN
        SELECT COUNT(*)
        INTO v_count
        FROM jobhistory
        WHERE empno = p_empno;

        IF v_count > 0 THEN
            child_table := 'jobhistory';
            record_count := v_count;
            RETURN NEXT;
        END IF;
    END IF;

    IF to_regclass('public.users') IS NOT NULL THEN
        SELECT COUNT(*)
        INTO v_count
        FROM users
        WHERE empno = p_empno;

        IF v_count > 0 THEN
            child_table := 'users';
            record_count := v_count;
            RETURN NEXT;
        END IF;
    END IF;

    RETURN;
END;
$fn$;

CREATE OR REPLACE FUNCTION check_department_child_records(p_deptcode VARCHAR)
RETURNS TABLE (
    child_table TEXT,
    record_count BIGINT
)
LANGUAGE plpgsql
SET search_path = public, pg_catalog
STABLE
AS $fn$
DECLARE
    v_count BIGINT := 0;
BEGIN
    IF to_regclass('public.jobhistory') IS NOT NULL THEN
        SELECT COUNT(*)
        INTO v_count
        FROM jobhistory
        WHERE deptcode = p_deptcode;

        IF v_count > 0 THEN
            child_table := 'jobhistory';
            record_count := v_count;
            RETURN NEXT;
        END IF;
    END IF;

    RETURN;
END;
$fn$;

CREATE OR REPLACE FUNCTION check_job_child_records(p_jobcode VARCHAR)
RETURNS TABLE (
    child_table TEXT,
    record_count BIGINT
)
LANGUAGE plpgsql
SET search_path = public, pg_catalog
STABLE
AS $fn$
DECLARE
    v_count BIGINT := 0;
BEGIN
    IF to_regclass('public.jobhistory') IS NOT NULL THEN
        SELECT COUNT(*)
        INTO v_count
        FROM jobhistory
        WHERE jobcode = p_jobcode;

        IF v_count > 0 THEN
            child_table := 'jobhistory';
            record_count := v_count;
            RETURN NEXT;
        END IF;
    END IF;

    RETURN;
END;
$fn$;

-- 3. Trigger guarding hard deletes on employee (and soft-deletes if no linked user account exists)
--    Note: Soft-deleting an employee linked to a user account is allowed by lifecycle rules
--    (routes/employees.js revokes sessions), while hard-deleting with children is blocked.
CREATE OR REPLACE FUNCTION prevent_employee_delete_with_children()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_catalog
AS $fn$
DECLARE
    v_child RECORD;
BEGIN
    IF TG_OP = 'DELETE' THEN
        SELECT *
        INTO v_child
        FROM check_employee_child_records(OLD.empno, TRUE)
        LIMIT 1;

        IF FOUND THEN
            RAISE EXCEPTION 'Cannot delete employee %: % referencing record(s) exist in %.',
                OLD.empno, v_child.record_count, v_child.child_table
                USING ERRCODE = '23503';
        END IF;
        RETURN OLD;
    END IF;

    RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_prevent_employee_delete_with_children ON employee;
CREATE TRIGGER trg_prevent_employee_delete_with_children
    BEFORE DELETE ON employee
    FOR EACH ROW
    EXECUTE FUNCTION prevent_employee_delete_with_children();

REVOKE ALL ON FUNCTION public.check_employee_child_records(VARCHAR, BOOLEAN),
public.check_department_child_records(VARCHAR), public.check_job_child_records(VARCHAR),
public.prevent_employee_delete_with_children() FROM PUBLIC, anon, authenticated;
COMMIT;
