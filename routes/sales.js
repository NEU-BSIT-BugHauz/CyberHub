const express = require('express');
const { pool } = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { requireModulePermission } = require('../services/permissionService');
const { withAuditTransaction } = require('../services/auditTransaction');
const { nextSaleNumber } = require('../services/saleNumber');

const router = express.Router();
const requireView = requireModulePermission('Sales', 'can_view');
const requireCreate = requireModulePermission('Sales', 'can_create');
const CUSTOMER_CODE = /^[A-Za-z0-9_-]{1,20}$/;
const EMPLOYEE_CODE = /^[A-Za-z0-9]{5}$/;

function validDate(value) {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

router.use(requireAuth);

router.get('/', requireView, async (req, res, next) => {
  const search = req.query.search ?? '';
  if (typeof search !== 'string' || search.trim().length > 150) {
    return res.status(400).json({ error: 'Search must be 150 characters or fewer.' });
  }
  try {
    const result = await pool.query(
      `SELECT s.transno, to_char(s.salesdate, 'YYYY-MM-DD') AS salesdate,
              s.custno, c.custname, c.payterm, s.empno,
              concat_ws(' ', e.firstname, e.lastname) AS employee_name
       FROM sales s
       LEFT JOIN customer c ON c.custno = s.custno
       LEFT JOIN employee e ON e.empno = s.empno
       WHERE s.is_deleted = FALSE
         AND ($1 = '' OR s.transno ILIKE '%' || $1 || '%'
           OR s.custno ILIKE '%' || $1 || '%' OR c.custname ILIKE '%' || $1 || '%'
           OR s.empno ILIKE '%' || $1 || '%'
           OR concat_ws(' ', e.firstname, e.lastname) ILIKE '%' || $1 || '%'
           OR to_char(s.salesdate, 'YYYY-MM-DD') ILIKE '%' || $1 || '%')
       ORDER BY s.salesdate DESC NULLS LAST, s.transno DESC`,
      [search.trim()]
    );
    res.json({ sales: result.rows });
  } catch (error) { next(error); }
});

// A salesperson need not have Customer module access to select an active customer
// for a sale. Expose only the necessary customer identifiers and terms.
router.get('/customer-options', requireCreate, async (_req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT custno, custname, payterm FROM customer
       WHERE is_deleted = FALSE ORDER BY custname, custno`
    );
    res.json({ customers: result.rows });
  } catch (error) { next(error); }
});

router.post('/', requireCreate, async (req, res, next) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).some(key => !['custno', 'salesdate'].includes(key))) {
    return res.status(400).json({ error: 'Only customer number and sale date may be supplied. Transaction and employee numbers are automatic.' });
  }
  if (typeof body.custno !== 'string' || !CUSTOMER_CODE.test(body.custno.trim())) {
    return res.status(400).json({ error: 'Select a valid customer.' });
  }
  if (!validDate(body.salesdate)) {
    return res.status(400).json({ error: 'Enter a valid sale date.' });
  }
  const empno = req.currentUser.empno;
  if (!EMPLOYEE_CODE.test(empno || '')) {
    return res.status(403).json({ error: 'An active employee account is required to record a sale.' });
  }

  try {
    const outcome = await withAuditTransaction(req.currentUser.user_id, async client => {
      // Customer activation cannot change concurrently with sale creation.
      const customerResult = await client.query(
        `SELECT custno, custname, payterm FROM customer
         WHERE custno = $1 AND is_deleted = FALSE FOR UPDATE`,
        [body.custno.trim()]
      );
      const customer = customerResult.rows[0];
      if (!customer) return { error: 'Customer not found or inactive.', status: 404 };

      const transno = await nextSaleNumber(client);
      const result = await client.query(
        `INSERT INTO sales (transno, salesdate, custno, empno)
         VALUES ($1, $2, $3, $4)
         RETURNING transno, to_char(salesdate, 'YYYY-MM-DD') AS salesdate, custno, empno`,
        [transno, body.salesdate, customer.custno, empno]
      );
      return { sale: {
        ...result.rows[0],
        custname: customer.custname,
        payterm: customer.payterm,
        employee_name: req.currentUser.full_name ||
          [req.currentUser.firstname, req.currentUser.lastname].filter(Boolean).join(' ')
      } };
    });
    if (outcome.error) return res.status(outcome.status).json({ error: outcome.error });
    res.status(201).json(outcome);
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: 'Transaction number conflict. Please retry.' });
    if (error.code === '23503') return res.status(409).json({ error: 'The customer or employee is no longer available.' });
    if (error.status === 409) return res.status(409).json({ error: error.message });
    next(error);
  }
});

module.exports = router;
