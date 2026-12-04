-- S3-DEV-06: Audit job history changes, including the former salary/date
-- when an event is corrected or deleted.
DROP TRIGGER IF EXISTS trg_audit_jobhistory ON jobhistory;
CREATE TRIGGER trg_audit_jobhistory
AFTER INSERT OR UPDATE OR DELETE ON jobhistory
FOR EACH ROW EXECUTE FUNCTION audit_user();
