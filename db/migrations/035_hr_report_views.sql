-- S4-DBA-03: Report views for master list, active/all employees, and employee job history

-- 1. All employees report (includes active and separated)
CREATE OR REPLACE VIEW vw_report_all_employees AS
SELECT
  e.empno,
  e.lastname,
  e.firstname,
  e.gender,
  e.birthdate,
  e.hiredate,
  e.sepdate,
  CASE WHEN e.sepdate IS NULL THEN 'ACTIVE' ELSE 'INACTIVE' END AS employment_status,
  ca.deptcode,
  ca.deptname,
  ca.jobcode,
  ca.jobdesc,
  ca.salary
FROM employee e
LEFT JOIN vw_employee_current_assignment ca ON ca.empno = e.empno
ORDER BY e.lastname, e.firstname;

-- 2. Active employees report
CREATE OR REPLACE VIEW vw_report_active_employees AS
SELECT *
FROM vw_report_all_employees
WHERE sepdate IS NULL;

-- 3. Employee job history progression report
CREATE OR REPLACE VIEW vw_report_employee_job_history AS
SELECT
  jh.empno,
  e.lastname,
  e.firstname,
  jh.effdate,
  jh.jobcode,
  j.jobdesc,
  jh.deptcode,
  d.deptname,
  jh.salary
FROM jobhistory jh
JOIN employee e ON e.empno = jh.empno
LEFT JOIN job j ON j.jobcode = jh.jobcode
LEFT JOIN department d ON d.deptcode = jh.deptcode
ORDER BY jh.empno, jh.effdate DESC;

-- 4. Master reference list (departments & jobs summary)
CREATE OR REPLACE VIEW vw_report_master_list AS
SELECT
  d.deptcode,
  d.deptname,
  COUNT(DISTINCT ca.empno) AS active_employee_count
FROM department d
LEFT JOIN vw_active_employee_current_assignment ca ON ca.deptcode = d.deptcode
GROUP BY d.deptcode, d.deptname
ORDER BY d.deptcode;
