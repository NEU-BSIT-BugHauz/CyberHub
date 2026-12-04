-- S3-DEV-01: Audit department changes using the existing audit function.
-- Department already exists in 002_auth_sessions.sql.
DROP TRIGGER IF EXISTS trg_audit_department ON department;
CREATE TRIGGER trg_audit_department
AFTER INSERT OR UPDATE OR DELETE ON department
FOR EACH ROW EXECUTE FUNCTION audit_user();
