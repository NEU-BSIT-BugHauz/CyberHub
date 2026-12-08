-- S4-DBA-03: Report views for master list, active/all employees, and employee job history

-- 1. All employees report (includes active and separated)
CREATE OR REPLACE VIEW public.vw_report_all_employees WITH (security_invoker=true) AS
SELECT
  e.empno,
  e.lastname,
  e.firstname,
  e.gender,
  e.birthdate,
  e.hiredate,
  e.sepdate,
  CASE WHEN e.sepdate IS NULL THEN 'active' ELSE 'separated' END AS employment_status,
  ca.deptcode,
  ca.deptname,
  ca.jobcode,
  ca.jobdesc,
  ca.current_salary AS salary
FROM employee e
LEFT JOIN vw_employee_current_assignment ca ON ca.empno = e.empno
WHERE e.is_deleted = FALSE
ORDER BY e.lastname, e.firstname;

-- 2. Active employees report
CREATE OR REPLACE VIEW public.vw_report_active_employees WITH (security_invoker=true) AS
SELECT *
FROM vw_report_all_employees
WHERE sepdate IS NULL;

-- 3. Employee job history progression report
CREATE OR REPLACE VIEW public.vw_report_employee_job_history WITH (security_invoker=true) AS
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
WHERE e.is_deleted = FALSE
ORDER BY jh.empno, jh.effdate DESC;

-- 4. Master reference list (departments & jobs summary)
CREATE OR REPLACE VIEW public.vw_report_master_list WITH (security_invoker=true) AS
SELECT
  d.deptcode,
  d.deptname,
  COUNT(DISTINCT ca.empno) AS active_employee_count
FROM department d
LEFT JOIN vw_active_employee_current_assignment ca ON ca.deptcode = d.deptcode
GROUP BY d.deptcode, d.deptname
ORDER BY d.deptcode;

CREATE OR REPLACE VIEW public.vw_report_product_master_list WITH (security_invoker=true) AS
SELECT p.prodcode,p.description,p.unit,price.unitprice AS current_price,price.effdate AS price_effdate
FROM public.product p
LEFT JOIN LATERAL (
  SELECT ph.unitprice,ph.effdate FROM public.pricehist ph
  WHERE ph.prodcode=p.prodcode AND NOT ph.is_deleted
    AND ph.effdate <= (NOW() AT TIME ZONE 'Asia/Manila')::date
  ORDER BY ph.effdate DESC LIMIT 1
) price ON TRUE
WHERE NOT p.is_deleted;
REVOKE ALL ON public.vw_report_all_employees, public.vw_report_active_employees,
public.vw_report_employee_job_history, public.vw_report_master_list,
public.vw_report_product_master_list FROM PUBLIC, anon, authenticated;
