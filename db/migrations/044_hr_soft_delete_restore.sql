-- 044_hr_soft_delete_restore.sql
-- Complete HopeDB audit/lifecycle behavior for CyberHub's remaining HR tables.
-- Existing records are retained. No hard deletes or truncation are permitted.
-- The existing CyberHub audit_user() triggers remain the single audit pipeline.

ALTER TABLE public.employee
  ADD COLUMN IF NOT EXISTS stamp VARCHAR(60);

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

ALTER TABLE public.customer
  ADD COLUMN IF NOT EXISTS stamp VARCHAR(60);
ALTER TABLE public.product
  ADD COLUMN IF NOT EXISTS stamp VARCHAR(60);
ALTER TABLE public.sales
  ADD COLUMN IF NOT EXISTS stamp VARCHAR(60);
ALTER TABLE public.salesdetail
  ADD COLUMN IF NOT EXISTS stamp VARCHAR(60);
ALTER TABLE public.payment
  ADD COLUMN IF NOT EXISTS stamp VARCHAR(60),
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS deleted_by BIGINT NULL;
ALTER TABLE public.pricehist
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
CREATE OR REPLACE FUNCTION public.cyberhub_lifecycle_stamp()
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

-- Stamp every domain table consistently. This trigger name sorts after the
-- older CyberHub stamp triggers, ensuring one final ADD/EDIT/DELETE/RESTORE
-- stamp using the authenticated application actor and Asia/Manila local time.
DO $stamp_triggers$
DECLARE
  v_table TEXT;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'employee',
    'department',
    'job',
    'jobhistory',
    'customer',
    'product',
    'sales',
    'salesdetail',
    'payment',
    'pricehist'
  ]
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS zzzz_cyberhub_lifecycle_stamp ON public.%I',
      v_table
    );
    EXECUTE format(
      'CREATE TRIGGER zzzz_cyberhub_lifecycle_stamp
       BEFORE INSERT OR UPDATE ON public.%I
       FOR EACH ROW EXECUTE FUNCTION public.cyberhub_lifecycle_stamp()',
      v_table
    );
  END LOOP;
END;
$stamp_triggers$;

-- Extend the existing audit function with complete composite record keys.
-- Password/token hashes remain redacted and the CyberHub audit_log schema stays
-- unchanged. Every event records the full key for composite business records.
CREATE OR REPLACE FUNCTION public.audit_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_old_data JSONB := NULL;
  v_new_data JSONB := NULL;
  v_record_id TEXT := NULL;
  v_changed_by BIGINT := NULL;
  v_setting TEXT;
BEGIN
  BEGIN
    v_setting := NULLIF(current_setting('app.current_user_id', TRUE), '');
    IF v_setting IS NOT NULL THEN
      v_changed_by := v_setting::BIGINT;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_changed_by := NULL;
  END;

  IF TG_OP = 'INSERT' THEN
    v_new_data := to_jsonb(NEW) - 'password_hash' - 'token_hash';
    v_record_id := CASE TG_TABLE_NAME
      WHEN 'jobhistory' THEN concat_ws(':', v_new_data->>'empno', v_new_data->>'jobcode', v_new_data->>'effdate')
      WHEN 'salesdetail' THEN concat_ws(':', v_new_data->>'transno', v_new_data->>'prodcode')
      WHEN 'pricehist' THEN concat_ws(':', v_new_data->>'effdate', v_new_data->>'prodcode')
      WHEN 'payment' THEN v_new_data->>'orno'
      ELSE COALESCE(
        v_new_data->>'id', v_new_data->>'empno', v_new_data->>'custno',
        v_new_data->>'prodcode', v_new_data->>'transno',
        v_new_data->>'deptcode', v_new_data->>'jobcode'
      )
    END;

    INSERT INTO public.audit_log
      (table_name, record_id, action, changed_by, db_user, old_data, new_data, changed_at)
    VALUES
      (TG_TABLE_NAME, v_record_id, 'INSERT', v_changed_by, session_user, NULL, v_new_data, NOW());
    RETURN NEW;

  ELSIF TG_OP = 'UPDATE' THEN
    v_old_data := to_jsonb(OLD) - 'password_hash' - 'token_hash';
    v_new_data := to_jsonb(NEW) - 'password_hash' - 'token_hash';
    v_record_id := CASE TG_TABLE_NAME
      WHEN 'jobhistory' THEN concat_ws(':', v_new_data->>'empno', v_new_data->>'jobcode', v_new_data->>'effdate')
      WHEN 'salesdetail' THEN concat_ws(':', v_new_data->>'transno', v_new_data->>'prodcode')
      WHEN 'pricehist' THEN concat_ws(':', v_new_data->>'effdate', v_new_data->>'prodcode')
      WHEN 'payment' THEN v_new_data->>'orno'
      ELSE COALESCE(
        v_new_data->>'id', v_new_data->>'empno', v_new_data->>'custno',
        v_new_data->>'prodcode', v_new_data->>'transno',
        v_new_data->>'deptcode', v_new_data->>'jobcode'
      )
    END;

    INSERT INTO public.audit_log
      (table_name, record_id, action, changed_by, db_user, old_data, new_data, changed_at)
    VALUES
      (TG_TABLE_NAME, v_record_id, 'UPDATE', v_changed_by, session_user, v_old_data, v_new_data, NOW());
    RETURN NEW;

  ELSIF TG_OP = 'DELETE' THEN
    v_old_data := to_jsonb(OLD) - 'password_hash' - 'token_hash';
    v_record_id := CASE TG_TABLE_NAME
      WHEN 'jobhistory' THEN concat_ws(':', v_old_data->>'empno', v_old_data->>'jobcode', v_old_data->>'effdate')
      WHEN 'salesdetail' THEN concat_ws(':', v_old_data->>'transno', v_old_data->>'prodcode')
      WHEN 'pricehist' THEN concat_ws(':', v_old_data->>'effdate', v_old_data->>'prodcode')
      WHEN 'payment' THEN v_old_data->>'orno'
      ELSE COALESCE(
        v_old_data->>'id', v_old_data->>'empno', v_old_data->>'custno',
        v_old_data->>'prodcode', v_old_data->>'transno',
        v_old_data->>'deptcode', v_old_data->>'jobcode'
      )
    END;

    INSERT INTO public.audit_log
      (table_name, record_id, action, changed_by, db_user, old_data, new_data, changed_at)
    VALUES
      (TG_TABLE_NAME, v_record_id, 'DELETE', v_changed_by, session_user, v_old_data, NULL, NOW());
    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$function$;

-- The original 011 audit migration used the legacy name "price_history"
-- while CyberHub's effective-dated table is "pricehist". Ensure price changes
-- use the same modern append-only audit function as the other domain tables.
DROP TRIGGER IF EXISTS trg_audit_pricehist ON public.pricehist;
CREATE TRIGGER trg_audit_pricehist
AFTER INSERT OR UPDATE OR DELETE ON public.pricehist
FOR EACH ROW EXECUTE FUNCTION public.audit_user();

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

  IF TG_TABLE_NAME = 'employee' THEN
    SELECT COUNT(*) INTO v_count
    FROM (
      SELECT 1 FROM public.jobhistory
      WHERE empno = OLD.empno AND NOT is_deleted
      UNION ALL
      SELECT 1 FROM public.sales
      WHERE empno = OLD.empno AND NOT is_deleted
    ) active_children;
  ELSIF TG_TABLE_NAME = 'department' THEN
    SELECT COUNT(*) INTO v_count
    FROM public.jobhistory
    WHERE deptcode = OLD.deptcode AND NOT is_deleted;
  ELSIF TG_TABLE_NAME = 'job' THEN
    SELECT COUNT(*) INTO v_count
    FROM public.jobhistory
    WHERE jobcode = OLD.jobcode AND NOT is_deleted;
  END IF;

  IF v_count > 0 THEN
    RAISE EXCEPTION 'Cannot deactivate % %: % active related record(s) still reference it.',
      TG_TABLE_NAME,
      CASE
        WHEN TG_TABLE_NAME = 'employee' THEN OLD.empno
        WHEN TG_TABLE_NAME = 'department' THEN OLD.deptcode
        ELSE OLD.jobcode
      END,
      v_count
      USING ERRCODE = '23503';
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_hr_parent_soft_delete_guard ON public.employee;
CREATE TRIGGER trg_hr_parent_soft_delete_guard
BEFORE UPDATE OF is_deleted ON public.employee
FOR EACH ROW EXECUTE FUNCTION public.cyberhub_prevent_hr_parent_soft_delete();

DROP TRIGGER IF EXISTS trg_hr_parent_soft_delete_guard ON public.department;
CREATE TRIGGER trg_hr_parent_soft_delete_guard
BEFORE UPDATE OF is_deleted ON public.department
FOR EACH ROW EXECUTE FUNCTION public.cyberhub_prevent_hr_parent_soft_delete();

DROP TRIGGER IF EXISTS trg_hr_parent_soft_delete_guard ON public.job;
CREATE TRIGGER trg_hr_parent_soft_delete_guard
BEFORE UPDATE OF is_deleted ON public.job
FOR EACH ROW EXECUTE FUNCTION public.cyberhub_prevent_hr_parent_soft_delete();

REVOKE ALL ON FUNCTION public.cyberhub_lifecycle_stamp(),
  public.cyberhub_prevent_hr_parent_soft_delete()
FROM PUBLIC, anon, authenticated;


-- Keep all standard HR reporting surfaces consistent with the soft-delete state.
-- Deleted job-history events stay available through the authorized history API
-- and audit log, but do not appear in current assignment or default reports.
CREATE OR REPLACE VIEW public.vw_employee_current_assignment
WITH (security_invoker = true) AS
SELECT
    e.empno,
    e.firstname,
    e.lastname,
    CONCAT_WS(' ', e.firstname, e.lastname) AS full_name,
    e.gender,
    e.birthdate,
    e.hiredate,
    e.sepdate,
    CASE WHEN e.sepdate IS NULL THEN 'active' ELSE 'separated' END AS employment_status,
    assignment.jobcode,
    j.jobdesc,
    assignment.deptcode,
    d.deptname,
    assignment.effdate AS current_effdate,
    assignment.salary AS current_salary
FROM public.employee e
LEFT JOIN LATERAL (
    SELECT h.jobcode, h.deptcode, h.effdate, h.salary
    FROM public.jobhistory h
    WHERE h.empno = e.empno
      AND h.is_deleted = FALSE
      AND h.effdate <= LEAST(CURRENT_DATE, COALESCE(e.sepdate, CURRENT_DATE))
    ORDER BY h.effdate DESC, h.jobcode DESC
    LIMIT 1
) assignment ON TRUE
LEFT JOIN public.job j
  ON j.jobcode = assignment.jobcode AND j.is_deleted = FALSE
LEFT JOIN public.department d
  ON d.deptcode = assignment.deptcode AND d.is_deleted = FALSE
WHERE e.is_deleted = FALSE;

CREATE OR REPLACE VIEW public.vw_active_employee_current_assignment
WITH (security_invoker = true) AS
SELECT *
FROM public.vw_employee_current_assignment
WHERE employment_status = 'active';

CREATE OR REPLACE VIEW public.vw_report_all_employees
WITH (security_invoker = true) AS
SELECT
  e.empno, e.lastname, e.firstname, e.gender, e.birthdate, e.hiredate, e.sepdate,
  CASE WHEN e.sepdate IS NULL THEN 'active' ELSE 'separated' END AS employment_status,
  ca.deptcode, ca.deptname, ca.jobcode, ca.jobdesc, ca.current_salary AS salary
FROM public.employee e
LEFT JOIN public.vw_employee_current_assignment ca ON ca.empno = e.empno
WHERE e.is_deleted = FALSE
ORDER BY e.lastname, e.firstname;

CREATE OR REPLACE VIEW public.vw_report_active_employees
WITH (security_invoker = true) AS
SELECT *
FROM public.vw_report_all_employees
WHERE sepdate IS NULL;

CREATE OR REPLACE VIEW public.vw_report_employee_job_history
WITH (security_invoker = true) AS
SELECT
  jh.empno, e.lastname, e.firstname, jh.effdate, jh.jobcode, j.jobdesc,
  jh.deptcode, d.deptname, jh.salary
FROM public.jobhistory jh
JOIN public.employee e ON e.empno = jh.empno
LEFT JOIN public.job j ON j.jobcode = jh.jobcode
LEFT JOIN public.department d ON d.deptcode = jh.deptcode
WHERE e.is_deleted = FALSE AND jh.is_deleted = FALSE
ORDER BY jh.empno, jh.effdate DESC;

CREATE OR REPLACE VIEW public.vw_report_master_list
WITH (security_invoker = true) AS
SELECT d.deptcode, d.deptname, COUNT(DISTINCT ca.empno) AS active_employee_count
FROM public.department d
LEFT JOIN public.vw_active_employee_current_assignment ca ON ca.deptcode = d.deptcode
WHERE d.is_deleted = FALSE
GROUP BY d.deptcode, d.deptname
ORDER BY d.deptcode;

REVOKE ALL ON public.vw_employee_current_assignment,
  public.vw_active_employee_current_assignment,
  public.vw_report_all_employees,
  public.vw_report_active_employees,
  public.vw_report_employee_job_history,
  public.vw_report_master_list
FROM PUBLIC, anon, authenticated;

