-- 045_domain_hard_delete_and_audit_log_protection.sql
-- Apply the source HopeDB safeguards without replacing CyberHub's audit schema.
-- Business records are changed through is_deleted + audited restore operations.
-- pg_restore --clean drops/recreates objects; it is not intercepted by these
-- DELETE/TRUNCATE triggers and remains available to the DBA restore utility.

BEGIN;

CREATE OR REPLACE FUNCTION public.cyberhub_block_domain_hard_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  RAISE EXCEPTION 'Hard delete/truncate is disabled for %. Use soft-delete and restore actions.',
    TG_TABLE_NAME
    USING ERRCODE = 'P0001';
END;
$function$;

CREATE OR REPLACE FUNCTION public.cyberhub_audit_log_append_only()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only. Audit history cannot be changed or removed.'
    USING ERRCODE = 'P0001';
END;
$function$;

-- Protect the same ten business tables covered by the supplied HopeDB script.
DO $triggers$
DECLARE
  v_table TEXT;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'employee',
    'department',
    'job',
    'jobhistory',
    'customer',
    'sales',
    'salesdetail',
    'product',
    'payment',
    'pricehist'
  ]
  LOOP
    IF to_regclass(format('public.%I', v_table)) IS NULL THEN
      RAISE EXCEPTION 'Required table public.% is missing; apply the base CyberHub migrations first.', v_table;
    END IF;

    EXECUTE format('DROP TRIGGER IF EXISTS trg_cyberhub_block_hard_delete ON public.%I', v_table);
    EXECUTE format(
      'CREATE TRIGGER trg_cyberhub_block_hard_delete
       BEFORE DELETE ON public.%I
       FOR EACH ROW EXECUTE FUNCTION public.cyberhub_block_domain_hard_delete()',
      v_table
    );

    EXECUTE format('DROP TRIGGER IF EXISTS trg_cyberhub_block_truncate ON public.%I', v_table);
    EXECUTE format(
      'CREATE TRIGGER trg_cyberhub_block_truncate
       BEFORE TRUNCATE ON public.%I
       FOR EACH STATEMENT EXECUTE FUNCTION public.cyberhub_block_domain_hard_delete()',
      v_table
    );
  END LOOP;
END;
$triggers$;

-- Match the source active-row convenience views while keeping CyberHub's
-- existing vw_active_customers / vw_active_products naming and access model.
DO $views$
DECLARE
  v_table TEXT;
  v_view TEXT;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'employee',
    'department',
    'job',
    'jobhistory',
    'customer',
    'sales',
    'salesdetail',
    'product',
    'payment',
    'pricehist'
  ]
  LOOP
    v_view := v_table || '_active';
    EXECUTE format(
      'CREATE OR REPLACE VIEW public.%I WITH (security_invoker = true)
       AS SELECT * FROM public.%I WHERE is_deleted = FALSE',
      v_view, v_table
    );
    EXECUTE format(
      'REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated',
      v_view
    );
  END LOOP;
END;
$views$;

-- Protect the modern CyberHub audit_log shape. This is intentionally separate
-- from business-table audit_user() triggers: audit writes remain append-only.
DROP TRIGGER IF EXISTS trg_cyberhub_audit_log_immutable_row ON public.audit_log;
CREATE TRIGGER trg_cyberhub_audit_log_immutable_row
BEFORE UPDATE OR DELETE ON public.audit_log
FOR EACH ROW EXECUTE FUNCTION public.cyberhub_audit_log_append_only();

DROP TRIGGER IF EXISTS trg_cyberhub_audit_log_immutable_truncate ON public.audit_log;
CREATE TRIGGER trg_cyberhub_audit_log_immutable_truncate
BEFORE TRUNCATE ON public.audit_log
FOR EACH STATEMENT EXECUTE FUNCTION public.cyberhub_audit_log_append_only();

REVOKE ALL ON FUNCTION public.cyberhub_block_domain_hard_delete(),
  public.cyberhub_audit_log_append_only()
FROM PUBLIC, anon, authenticated;

COMMIT;
