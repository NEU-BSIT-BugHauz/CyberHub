-- 032_hr_performance_indexes.sql
-- S3-DBA-06: Performance indexes for HR tables (employee, department, job, jobhistory)

BEGIN;

-- 1. Active employee directory sort & filter indexes
CREATE INDEX IF NOT EXISTS idx_employee_active_name_sort
    ON employee (lastname NULLS LAST, firstname NULLS LAST, empno)
    WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_employee_active_status_gender
    ON employee (sepdate, gender)
    WHERE is_deleted = FALSE;

-- 2. Partial GIN trigram indexes for ILIKE '%search%' on employee, department, and job
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
        EXECUTE '
            CREATE INDEX IF NOT EXISTS idx_employee_active_empno_trgm
                ON employee USING GIN (empno gin_trgm_ops)
                WHERE is_deleted = FALSE;
        ';
        EXECUTE '
            CREATE INDEX IF NOT EXISTS idx_employee_active_firstname_trgm
                ON employee USING GIN (firstname gin_trgm_ops)
                WHERE is_deleted = FALSE;
        ';
        EXECUTE '
            CREATE INDEX IF NOT EXISTS idx_employee_active_lastname_trgm
                ON employee USING GIN (lastname gin_trgm_ops)
                WHERE is_deleted = FALSE;
        ';
        EXECUTE '
            CREATE INDEX IF NOT EXISTS idx_department_deptname_trgm
                ON department USING GIN (deptname gin_trgm_ops);
        ';
        EXECUTE '
            CREATE INDEX IF NOT EXISTS idx_job_jobdesc_trgm
                ON job USING GIN (jobdesc gin_trgm_ops);
        ';
    END IF;
END $$;

-- 3. Foreign-key & lookup indexes on jobhistory
CREATE INDEX IF NOT EXISTS idx_jobhistory_deptcode
    ON jobhistory (deptcode);

CREATE INDEX IF NOT EXISTS idx_jobhistory_jobcode
    ON jobhistory (jobcode);

-- 4. Update HR index health view to include HR tables
CREATE OR REPLACE VIEW vw_hr_index_health WITH (security_invoker=true) AS
SELECT
    s.relname AS table_name,
    s.indexrelname AS index_name,
    pg_size_pretty(pg_relation_size(s.indexrelid)) AS index_size,
    s.idx_scan AS index_scans,
    s.idx_tup_read AS tuples_read,
    s.idx_tup_fetch AS tuples_fetched,
    i.indexdef AS index_definition
FROM pg_stat_user_indexes s
JOIN pg_indexes i
  ON i.schemaname = s.schemaname
 AND i.tablename = s.relname
 AND i.indexname = s.indexrelname
WHERE s.schemaname = 'public'
  AND s.relname IN ('employee', 'department', 'job', 'jobhistory')
ORDER BY s.relname ASC, s.indexrelname ASC;

ANALYZE employee;
ANALYZE department;
ANALYZE job;
ANALYZE jobhistory;

REVOKE ALL ON public.vw_hr_index_health FROM PUBLIC, anon, authenticated;
COMMIT;
