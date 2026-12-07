-- 028_hr_employee_current_assignment_views.sql
-- S3-DBA-01: Views for employee current job and department assignments

BEGIN;

-- 1. Current effective job and department for all non-deleted employees
--    (includes active and separated employees, and employees without jobhistory yet)
CREATE OR REPLACE VIEW vw_employee_current_assignment WITH (security_invoker=true) AS
SELECT
    e.empno,
    e.firstname,
    e.lastname,
    CONCAT_WS(' ', e.firstname, e.lastname) AS full_name,
    e.gender,
    e.birthdate,
    e.hiredate,
    e.sepdate,
    CASE
        WHEN e.sepdate IS NULL THEN 'active'
        ELSE 'separated'
    END AS employment_status,
    assignment.jobcode,
    j.jobdesc,
    assignment.deptcode,
    d.deptname,
    assignment.effdate AS current_effdate,
    assignment.salary AS current_salary
FROM employee e
LEFT JOIN LATERAL (
    SELECT
        h.jobcode,
        h.deptcode,
        h.effdate,
        h.salary
    FROM jobhistory h
    WHERE h.empno = e.empno
      AND h.effdate <= LEAST(CURRENT_DATE, COALESCE(e.sepdate, CURRENT_DATE))
    ORDER BY h.effdate DESC, h.jobcode DESC
    LIMIT 1
) assignment ON TRUE
LEFT JOIN job j
  ON j.jobcode = assignment.jobcode
LEFT JOIN department d
  ON d.deptcode = assignment.deptcode
WHERE e.is_deleted = FALSE;

-- 2. Active-only employees with their current job and department
CREATE OR REPLACE VIEW vw_active_employee_current_assignment WITH (security_invoker=true) AS
SELECT *
FROM vw_employee_current_assignment
WHERE employment_status = 'active';

REVOKE ALL ON public.vw_employee_current_assignment, public.vw_active_employee_current_assignment FROM PUBLIC, anon, authenticated;
COMMIT;
