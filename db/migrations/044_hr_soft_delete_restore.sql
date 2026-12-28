-- 044_hr_soft_delete_restore.sql
-- Complete HopeDB audit/lifecycle behavior for CyberHub's remaining HR tables.
-- Existing records are retained. No hard deletes or truncation are permitted.
-- The existing CyberHub audit_user() triggers remain the single audit pipeline.

BEGIN;

ALTER TABLE public.department
  ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS deleted_by BIGINT NULL,
  ADD COLUMN IF NOT EXISTS stamp VARCHAR(60);

ALTER TABLE public.job
  ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS deleted_by BIGINT NULL,
  ADD COLUMN IF NOT EXISTS stamp VARCHAR(60);

ALTER TABLE public.jobhistory
  ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS deleted_by BIGINT NULL,
  ADD COLUMN IF NOT EXISTS stamp VARCHAR(60);

CREATE INDEX IF NOT EXISTS idx_department_active_code
  ON public.department (deptcode) WHERE is_deleted = FALSE;
CREATE INDEX IF NOT EXISTS idx_department_deleted_code
  ON public.department (deptcode) WHERE is_deleted = TRUE;
CREATE INDEX IF NOT EXISTS idx_job_active_code
  ON public.job (jobcode) WHERE is_deleted = FALSE;
CREATE INDEX IF NOT EXISTS idx_job_deleted_code
  ON public.job (jobcode) WHERE is_deleted = TRUE;
CREATE INDEX IF NOT EXISTS idx_jobhistory_active_employee_date
  ON public.jobhistory (empno, effdate DESC) WHERE is_deleted = FALSE;
CREATE INDEX IF NOT EXISTS idx_jobhistory_deleted_employee_date
  ON public.jobhistory (empno, effdate DESC) WHERE is_deleted = TRUE;

-- Stamps are supplementary display metadata. The structured audit_log remains
-- authoritative and continues to record the actual authenticated user ID.
CREATE OR REPLACE FUNCTION public.cyberhub_hr_lifecycle_stamp()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_actor TEXT;
  v_action TEXT;
BEGIN
  v_actor := COALESCE(
    NULLIF(current_setting('app.username', TRUE), ''),
    NULLIF(current_setting('app.current_user_id', TRUE), ''),
    session_user::TEXT
  );

  IF TG_OP = 'INSERT' THEN
    NEW.stamp := 'ADD ' || v_actor || ' ' ||
      to_char(clock_timestamp() AT TIME ZONE 'Asia/Manila', 'YYYY-MM-DD HH12:MI AM');
    RETURN NEW;
  END IF;

  IF NEW.is_deleted AND NOT OLD.is_deleted THEN
    v_action := 'DELETE';
  ELSIF NOT NEW.is_deleted AND OLD.is_deleted THEN
    v_action := 'RESTORE';
  ELSE
    v_action := 'EDIT';
  END IF;

  NEW.stamp := v_action || ' ' || v_actor || ' ' ||
    to_char(clock_timestamp() AT TIME ZONE 'Asia/Manila', 'YYYY-MM-DD HH12:MI AM');
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS zz_cyberhub_hr_stamp ON public.department;
CREATE TRIGGER zz_cyberhub_hr_stamp
BEFORE INSERT OR UPDATE ON public.department
FOR EACH ROW EXECUTE FUNCTION public.cyberhub_hr_lifecycle_stamp();

DROP TRIGGER IF EXISTS zz_cyberhub_hr_stamp ON public.job;
CREATE TRIGGER zz_cyberhub_hr_stamp
BEFORE INSERT OR UPDATE ON public.job
FOR EACH ROW EXECUTE FUNCTION public.cyberhub_hr_lifecycle_stamp();

DROP TRIGGER IF EXISTS zz_cyberhub_hr_stamp ON public.jobhistory;
CREATE TRIGGER zz_cyberhub_hr_stamp
BEFORE INSERT OR UPDATE ON public.jobhistory
FOR EACH ROW EXECUTE FUNCTION public.cyberhub_hr_lifecycle_stamp();

-- A department/job cannot be deactivated while active assignment history refers
-- to it. Soft-deleting child history first is supported and remains auditable.
CREATE OR REPLACE FUNCTION public.cyberhub_prevent_hr_parent_soft_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_count BIGINT := 0;
BEGIN
  IF NOT (NEW.is_deleted AND NOT OLD.is_deleted) THEN
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'department' THEN
    SELECT COUNT(*) INTO v_count
    FROM public.jobhistory
    WHERE deptcode = OLD.deptcode AND NOT is_deleted;
  ELSIF TG_TABLE_NAME = 'job' THEN
    SELECT COUNT(*) INTO v_count
    FROM public.jobhistory
    WHERE jobcode = OLD.jobcode AND NOT is_deleted;
  END IF;

  IF v_count > 0 THEN
    RAISE EXCEPTION 'Cannot deactivate % %: % active job history record(s) still reference it.',
      TG_TABLE_NAME,
      CASE WHEN TG_TABLE_NAME = 'department' THEN OLD.deptcode ELSE OLD.jobcode END,
      v_count
      USING ERRCODE = '23503';
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_hr_parent_soft_delete_guard ON public.department;
CREATE TRIGGER trg_hr_parent_soft_delete_guard
BEFORE UPDATE OF is_deleted ON public.department
FOR EACH ROW EXECUTE FUNCTION public.cyberhub_prevent_hr_parent_soft_delete();

DROP TRIGGER IF EXISTS trg_hr_parent_soft_delete_guard ON public.job;
CREATE TRIGGER trg_hr_parent_soft_delete_guard
BEFORE UPDATE OF is_deleted ON public.job
FOR EACH ROW EXECUTE FUNCTION public.cyberhub_prevent_hr_parent_soft_delete();

-- Direct hard-delete/truncate is prohibited for the three HR tables.
CREATE OR REPLACE FUNCTION public.cyberhub_block_hr_hard_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  RAISE EXCEPTION 'Hard delete/truncate is disabled for %. Use the soft-delete and restore actions.', TG_TABLE_NAME
    USING ERRCODE = 'P0001';
END;
$function$;

DROP TRIGGER IF EXISTS trg_block_hr_hard_delete ON public.department;
CREATE TRIGGER trg_block_hr_hard_delete
BEFORE DELETE ON public.department
FOR EACH ROW EXECUTE FUNCTION public.cyberhub_block_hr_hard_delete();
DROP TRIGGER IF EXISTS trg_block_hr_truncate ON public.department;
CREATE TRIGGER trg_block_hr_truncate
BEFORE TRUNCATE ON public.department
FOR EACH STATEMENT EXECUTE FUNCTION public.cyberhub_block_hr_hard_delete();

DROP TRIGGER IF EXISTS trg_block_hr_hard_delete ON public.job;
CREATE TRIGGER trg_block_hr_hard_delete
BEFORE DELETE ON public.job
FOR EACH ROW EXECUTE FUNCTION public.cyberhub_block_hr_hard_delete();
DROP TRIGGER IF EXISTS trg_block_hr_truncate ON public.job;
CREATE TRIGGER trg_block_hr_truncate
BEFORE TRUNCATE ON public.job
FOR EACH STATEMENT EXECUTE FUNCTION public.cyberhub_block_hr_hard_delete();

DROP TRIGGER IF EXISTS trg_block_hr_hard_delete ON public.jobhistory;
CREATE TRIGGER trg_block_hr_hard_delete
BEFORE DELETE ON public.jobhistory
FOR EACH ROW EXECUTE FUNCTION public.cyberhub_block_hr_hard_delete();
DROP TRIGGER IF EXISTS trg_block_hr_truncate ON public.jobhistory;
CREATE TRIGGER trg_block_hr_truncate
BEFORE TRUNCATE ON public.jobhistory
FOR EACH STATEMENT EXECUTE FUNCTION public.cyberhub_block_hr_hard_delete();

REVOKE ALL ON FUNCTION public.cyberhub_hr_lifecycle_stamp(),
  public.cyberhub_prevent_hr_parent_soft_delete(),
  public.cyberhub_block_hr_hard_delete()
FROM PUBLIC, anon, authenticated;

COMMIT;
