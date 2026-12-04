-- S3-DEV-02: Audit job changes using the existing audit function.
-- The job table already exists in 002_auth_sessions.sql.
DROP TRIGGER IF EXISTS trg_audit_job ON job;
CREATE TRIGGER trg_audit_job
AFTER INSERT OR UPDATE OR DELETE ON job
FOR EACH ROW EXECUTE FUNCTION audit_user();
