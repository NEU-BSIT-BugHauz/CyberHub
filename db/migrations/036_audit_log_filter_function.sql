-- S4-DBA-04: use the actual audit schema; no sensitive snapshots exposed publicly.
CREATE INDEX IF NOT EXISTS idx_audit_logs_filters
ON public.audit_log (changed_at DESC, action, table_name, changed_by);

CREATE OR REPLACE FUNCTION public.fn_query_audit_logs(
  p_user_id BIGINT DEFAULT NULL,
  p_action TEXT DEFAULT NULL,
  p_table_name TEXT DEFAULT NULL,
  p_from TIMESTAMPTZ DEFAULT NULL,
  p_to TIMESTAMPTZ DEFAULT NULL
)
RETURNS SETOF public.audit_log
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
 SELECT a.* FROM public.audit_log a
 WHERE (p_user_id IS NULL OR a.changed_by = p_user_id)
   AND (p_action IS NULL OR a.action = p_action)
   AND (p_table_name IS NULL OR a.table_name = p_table_name)
   AND (p_from IS NULL OR a.changed_at >= p_from)
   AND (p_to IS NULL OR a.changed_at < p_to)
 ORDER BY a.changed_at DESC, a.id DESC
$$;
REVOKE ALL ON FUNCTION public.fn_query_audit_logs(BIGINT,TEXT,TEXT,TIMESTAMPTZ,TIMESTAMPTZ)
FROM PUBLIC, anon, authenticated;
