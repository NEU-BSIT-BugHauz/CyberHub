const express = require('express');
const { pool } = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { requireModulePermission } = require('../services/permissionService');
const { withAuditTransaction } = require('../services/auditTransaction');

const router = express.Router();
const rights = action => requireModulePermission('Human Resources', action);
const CODE_PATTERN = /^[A-Za-z0-9]{1,3}$/;

function validateCode(req, res, next) {
  if (!CODE_PATTERN.test(req.params.deptcode)) {
    return res.status(400).json({ error: 'Department code must be 1–3 letters or numbers.' });
  }
  next();
}

function validate(body, creating, code) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Invalid department data.';
  if (creating && (typeof body.deptcode !== 'string' || !CODE_PATTERN.test(body.deptcode.trim()))) {
    return 'Department code must be 1–3 letters or numbers.';
  }
  if (!creating && body.deptcode !== undefined && body.deptcode !== code) {
    return 'Department code cannot be changed.';
  }
  if (typeof body.deptname !== 'string' || !body.deptname.trim() || body.deptname.trim().length > 20) {
    return 'Department name must be 1–20 characters.';
  }
  return null;
}

router.get('/', requireAuth, rights('can_view'), async (req, res, next) => {
  try {
    const search = req.query.search ?? '';
    if (typeof search !== 'string' || search.trim().length > 20) {
      return res.status(400).json({ error: 'Search must be 20 characters or fewer.' });
    }
    const result = await pool.query(
      `SELECT deptcode, deptname FROM department
       WHERE ($1 = '' OR deptcode ILIKE '%' || $1 || '%' OR deptname ILIKE '%' || $1 || '%')
       ORDER BY deptcode`, [search.trim()]
    );
    res.json({ departments: result.rows });
  } catch (error) { next(error); }
});

router.post('/', requireAuth, rights('can_create'), async (req, res, next) => {
  const error = validate(req.body, true);
  if (error) return res.status(400).json({ error });
  try {
    const result = await withAuditTransaction(req.currentUser.user_id, client => client.query(
      'INSERT INTO department (deptcode, deptname) VALUES ($1, $2) RETURNING deptcode, deptname',
      [req.body.deptcode.trim().toUpperCase(), req.body.deptname.trim()]
    ));
    res.status(201).json({ department: result.rows[0] });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Department code already exists.' });
    next(err);
  }
});

router.put('/:deptcode', requireAuth, rights('can_edit'), validateCode, async (req, res, next) => {
  const error = validate(req.body, false, req.params.deptcode);
  if (error) return res.status(400).json({ error });
  try {
    const result = await withAuditTransaction(req.currentUser.user_id, client => client.query(
      'UPDATE department SET deptname = $2 WHERE deptcode = $1 RETURNING deptcode, deptname',
      [req.params.deptcode, req.body.deptname.trim()]
    ));
    if (!result.rows.length) return res.status(404).json({ error: 'Department not found.' });
    res.json({ department: result.rows[0] });
  } catch (err) { next(err); }
});

router.delete('/:deptcode', requireAuth, rights('can_delete'), validateCode, async (req, res, next) => {
  try {
    // The existing jobhistory FK prevents deleting a department used by an employee.
    const result = await withAuditTransaction(req.currentUser.user_id, client => client.query(
      'DELETE FROM department WHERE deptcode = $1 RETURNING deptcode, deptname', [req.params.deptcode]
    ));
    if (!result.rows.length) return res.status(404).json({ error: 'Department not found.' });
    res.json({ department: result.rows[0] });
  } catch (err) {
    if (err.code === '23503') return res.status(409).json({ error: 'Department is used by job history and cannot be deleted.' });
    next(err);
  }
});

module.exports = router;
