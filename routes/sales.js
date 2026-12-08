const express = require('express');
const { pool } = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { requireModulePermission, hasPermission } = require('../services/permissionService');
const { withAuditTransaction } = require('../services/auditTransaction');
const { nextSaleNumber } = require('../services/saleNumber');

const router = express.Router();
const requireView = requireModulePermission('Sales', 'can_view');
const requireDelete = requireModulePermission('Sales', 'can_delete');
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
  const status = req.query.status ?? 'active';
  if (!['active', 'deleted'].includes(status)) {
    return res.status(400).json({ error: 'Invalid sale status.' });
  }
  if (status === 'deleted' && req.currentUser.role !== 'superadmin' &&
      !hasPermission(req.modulePermissions, 'Sales', 'can_delete')) {
    return res.status(403).json({ error: 'Delete permission is required to view deleted sales.' });
  }
  try {
    const result = await pool.query(
      `SELECT s.transno, to_char(s.salesdate, 'YYYY-MM-DD') AS salesdate,
              s.custno, c.custname, c.payterm, s.empno, s.is_deleted, s.stamp, s.deleted_at, s.deleted_by,
              concat_ws(' ', e.firstname, e.lastname) AS employee_name
       FROM sales s
       LEFT JOIN customer c ON c.custno = s.custno
       LEFT JOIN employee e ON e.empno = s.empno
       WHERE s.is_deleted = ${status === 'deleted' ? 'TRUE' : 'FALSE'}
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
         RETURNING transno, to_char(salesdate, 'YYYY-MM-DD') AS salesdate, custno, empno, is_deleted, stamp`,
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

// All sale mutations share the parent row lock with line and payment writes.
// Never cascade soft-deletion to children or reuse a deleted transaction ID.
async function changeSaleStatus(req, res, next, restore) {
  const transno = req.params.transno;
  if (!/^[A-Za-z0-9_-]{1,8}$/.test(transno)) {
    return res.status(400).json({ error: 'Invalid transaction number.' });
  }
  try {
    const outcome = await withAuditTransaction(req.currentUser.user_id, async client => {
      const result = await client.query(
        `SELECT transno, custno, is_deleted FROM sales WHERE transno = $1 FOR UPDATE`, [transno]
      );
      const sale = result.rows[0];
      if (!sale || sale.is_deleted !== restore) {
        return { status: 404, error: restore ? 'Deleted sale not found.' : 'Active sale not found.' };
      }
      if (restore) {
        const customer = await client.query(
          'SELECT custno FROM customer WHERE custno = $1 AND is_deleted = FALSE FOR SHARE',
          [sale.custno]
        );
        if (!customer.rows.length) return { status: 409, error: 'Restore the customer before restoring this sale.' };
      } else {
        const children = await client.query(
          `SELECT EXISTS (SELECT 1 FROM salesdetail WHERE transno = $1 AND is_deleted = FALSE) AS has_items,
                  EXISTS (SELECT 1 FROM payment WHERE transno = $1 AND is_deleted = FALSE) AS has_payments`,
          [transno]
        );
        if (children.rows[0].has_payments) return { status: 409, error: 'A sale with active payments cannot be deleted.' };
        if (children.rows[0].has_items) return { status: 409, error: 'Delete active sale items before deleting the sale.' };
      }
      const changed = await client.query(
        restore
          ? `UPDATE sales SET is_deleted = FALSE, deleted_at = NULL, deleted_by = NULL
             WHERE transno = $1 AND is_deleted = TRUE
             RETURNING transno, custno, is_deleted, stamp, deleted_at, deleted_by`
          : `UPDATE sales SET is_deleted = TRUE, deleted_at = NOW(), deleted_by = $2
             WHERE transno = $1 AND is_deleted = FALSE
             RETURNING transno, custno, is_deleted, stamp, deleted_at, deleted_by`,
        restore ? [transno] : [transno, req.currentUser.user_id]
      );
      return { sale: changed.rows[0] };
    });
    if (outcome.error) return res.status(outcome.status).json({ error: outcome.error });
    res.json(outcome);
  } catch (error) {
    if (['23503', '23514', 'P0001'].includes(error.code)) {
      return res.status(409).json({ error: 'The sale has related records or a database lifecycle restriction.' });
    }
    next(error);
  }
}
router.delete('/:transno', requireDelete, (req, res, next) => changeSaleStatus(req, res, next, false));
router.patch('/:transno/restore', requireDelete, (req, res, next) => changeSaleStatus(req, res, next, true));

module.exports = router;
