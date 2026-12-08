const express = require('express');
const { pool } = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { requireModulePermission, hasPermission, JOB_HISTORY_RIGHT } = require('../services/permissionService');

const { validateRankingFilters, getSalesRanking } = require('../services/salesReportService');

const router = express.Router();
const requireView = requireModulePermission('Reports', 'can_view');

const EMPLOYEE_QUERY = view => `SELECT e.empno, e.firstname, e.lastname, e.gender,
    to_char(e.hiredate, 'YYYY-MM-DD') AS hiredate,
    to_char(e.sepdate, 'YYYY-MM-DD') AS sepdate,
    e.employment_status AS status, e.jobcode, e.jobdesc, e.deptcode, e.deptname
  FROM public.${view} e
  WHERE TRUE`;
const EMPLOYEE_SEARCH = `AND ($1 = '' OR e.empno ILIKE '%' || $1 || '%'
    OR CONCAT_WS(' ', e.firstname, e.lastname) ILIKE '%' || $1 || '%'
    OR CONCAT_WS(' ', e.lastname, e.firstname) ILIKE '%' || $1 || '%')`;
const EMPLOYEE_ORDER = 'ORDER BY e.lastname NULLS LAST, e.firstname NULLS LAST, e.empno';

const REPORTS = Object.freeze({
  'product-master-list': {
    title: 'Product Master List',
    query: `SELECT p.prodcode, p.description, p.unit,
        p.current_price::text AS current_price,
        to_char(p.price_effdate, 'YYYY-MM-DD') AS price_effdate
      FROM public.vw_report_product_master_list p
      WHERE ($1 = '' OR p.prodcode ILIKE '%' || $1 || '%' OR p.description ILIKE '%' || $1 || '%')
      ORDER BY p.prodcode`
  },
  'active-employees': {
    title: 'Active Employees',
    query: `${EMPLOYEE_QUERY('vw_report_active_employees')} ${EMPLOYEE_SEARCH} ${EMPLOYEE_ORDER}`
  },
  'all-employees': {
    title: 'All Employees',
    query: `${EMPLOYEE_QUERY('vw_report_all_employees')} ${EMPLOYEE_SEARCH} ${EMPLOYEE_ORDER}`
  },
  'top-customers': { title: 'Top Customers', ranked: true },
  'top-products': { title: 'Top Products', ranked: true },
  'top-sales': { title: 'Top Sales', ranked: true },
  'employee-job-history': {
    title: 'Employee Job History',
    sensitive: true,
    query: `SELECT e.empno, e.firstname, e.lastname,
        e.jobcode, e.jobdesc, e.deptcode, e.deptname,
        to_char(e.effdate, 'YYYY-MM-DD') AS effdate, e.salary::text AS salary
      FROM public.vw_report_employee_job_history e
      WHERE TRUE
        ${EMPLOYEE_SEARCH}
      ORDER BY e.lastname NULLS LAST, e.firstname NULLS LAST, e.empno, e.effdate DESC, e.jobcode`
  }
});

router.use(requireAuth, (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.get('/:report', requireView, async (req, res, next) => {
  const name = req.params.report;
  if (!Object.hasOwn(REPORTS, name)) return res.status(404).json({ error: 'Report not found.' });
  const report = REPORTS[name];
  // Reports permission must not become a backdoor to salary or job history.
  if (report.sensitive && req.currentUser.role !== 'superadmin' &&
      !hasPermission(req.modulePermissions, 'Human Resources', JOB_HISTORY_RIGHT)) {
    return res.status(403).json({ error: 'The View Job History right and Human Resources view access are required for this report.' });
  }
  const search = req.query.search ?? '';
  if (typeof search !== 'string' || search.trim().length > 150) {
    return res.status(400).json({ error: 'Search must be 150 characters or fewer.' });
  }
  try {
    if (report.ranked) {
      const { filters, error } = validateRankingFilters(name, req.query);
      if (error) return res.status(400).json({ error });
      const ranking = await getSalesRanking(pool, name, search.trim(), filters);
      return res.json({
        report: name, title: report.title, generated_at: new Date().toISOString(),
        filters, rows: ranking.rows, excluded_incomplete_count: ranking.excluded_incomplete_count
      });
    }
    const result = await pool.query(report.query, [search.trim()]);
    return res.json({
      report: name,
      title: report.title,
      generated_at: new Date().toISOString(),
      rows: result.rows
    });
  } catch (error) { next(error); }
});

module.exports = router;
