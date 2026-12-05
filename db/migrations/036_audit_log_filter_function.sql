-- S4-DBA-04: Audit log query with optional filters and supporting indexes

CREATE INDEX IF NOT EXISTS idx_audit_logs_filters
  ON audit_logs (created_at DESC, action, table_name, user_id);

CREATE OR REPLACE FUNCTION fn_query_audit_logs(
  p_user_id INT DEFAULT NULL,
  p_action TEXT DEFAULT NULL,
  p_table_name TEXT DEFAULT NULL,
  p_from TIMESTAMPTZ DEFAULT NULL,
  p_to TIMESTAMPTZ DEFAULT NULL
)
RETURNS TABLE (
  audit_id BIGINT,
  created_at TIMESTAMPTZ,
  user_id INT,
  action TEXT,
  table_name TEXT,
  record_id TEXT,
  old_values JSONB,
  new_values JSONB
)
LANGUAGE sql
STABLE
AS $$
  SELECT
    al.id AS audit_id,
    al.created_at,
    al.user_id,
    al.action,
    al.table_name,
    al.record_id,
    al.old_values,
    al.new_values
  FROM audit_logs al
  WHERE (p_user_id IS NULL OR al.user_id = p_user_id)
    AND (p_action IS NULL OR al.action = p_action)
    AND (p_table_name IS NULL OR al.table_name = p_table_name)
    AND (p_from IS NULL OR al.created_at >= p_from)
    AND (p_to IS NULL OR al.created_at <= p_to)
  ORDER BY al.created_at DESC;
$$;
