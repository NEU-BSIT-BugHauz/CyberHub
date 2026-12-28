const express = require('express');
const { pool } = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { requireModulePermission, hasPermission } = require('../services/permissionService');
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
function canDelete(req) {
  return req.currentUser?.role === 'superadmin' ||
    hasPermission(req.modulePermissions, 'Human Resources', 'can_delete');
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
    const status = req.query.status ?? 'active';
    if (typeof search !== 'string' || search.trim().length > 20) {
      return res.status(400).json({ error: 'Search must be 20 characters or fewer.' });
    }
    if (!['active', 'deleted'].includes(status)) {
      return res.status(400).json({ error: 'Invalid department status.' });
    }
    if (status === 'deleted' && !canDelete(req)) {
      return res.status(403).json({ error: 'Delete permission is required to view deleted departments.' });
    }
    const result = await pool.query(
      `SELECT deptcode, deptname, is_deleted, stamp, deleted_at, deleted_by
       FROM department
       WHERE is_deleted = $2
         AND ($1 = '' OR deptcode ILIKE '%' || $1 || '%' OR deptname ILIKE '%' || $1 || '%')
       ORDER BY deptcode`,
      [search.trim(), status === 'deleted']
    );
    res.json({ departments: result.rows });
  } catch (error) { next(error); }
});

router.post('/', requireAuth, rights('can_create'), async (req, res, next) => {
  const error = validate(req.body, true);
  if (error) return res.status(400).json({ error });
  try {
    const result = await withAuditTransaction(req.currentUser.user_id, client => client.query(
      'INSERT INTO department (deptcode, deptname) VALUES ($1, $2) RETURNING deptcode, deptname, is_deleted, stamp',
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
      `UPDATE department SET deptname = $2
       WHERE deptcode = $1 AND is_deleted = FALSE
       RETURNING deptcode, deptname, is_deleted, stamp`,
      [req.params.deptcode, req.body.deptname.trim()]
    ));
    if (!result.rows.length) return res.status(404).json({ error: 'Active department not found.' });
    res.json({ department: result.rows[0] });
  } catch (err) { next(err); }
});

router.delete('/:deptcode', requireAuth, rights('can_delete'), validateCode, async (req, res, next) => {
  try {
    const result = await withAuditTransaction(req.currentUser.user_id, client => client.query(
      `UPDATE department
       SET is_deleted = TRUE, deleted_at = NOW(), deleted_by = $2
       WHERE deptcode = $1 AND is_deleted = FALSE
       RETURNING deptcode, deptname, is_deleted, stamp, deleted_at, deleted_by`,
      [req.params.deptcode, req.currentUser.user_id]
    ));
    if (!result.rows.length) return res.status(404).json({ error: 'Active department not found.' });
    res.json({ department: result.rows[0] });
  } catch (err) {
    if (err.code === '23503') {
      return res.status(409).json({ error: 'Delete or restore the related active job history before deleting this department.' });
    }
    if (err.code === 'P0001') return res.status(409).json({ error: 'This operation is restricted by the database lifecycle rules.' });
    next(err);
  }
});

router.patch('/:deptcode/restore', requireAuth, rights('can_delete'), validateCode, async (req, res, next) => {
  try {
    const result = await withAuditTransaction(req.currentUser.user_id, client => client.query(
      `UPDATE department
       SET is_deleted = FALSE, deleted_at = NULL, deleted_by = NULL
       WHERE deptcode = $1 AND is_deleted = TRUE
       RETURNING deptcode, deptname, is_deleted, stamp, deleted_at, deleted_by`,
      [req.params.deptcode]
    ));
    if (!result.rows.length) return res.status(404).json({ error: 'Deleted department not found.' });
    res.json({ department: result.rows[0] });
  } catch (err) {
    if (err.code === '23503') return res.status(409).json({ error: 'The department has a related record that prevents restoration.' });
    next(err);
  }
});

module.exports = router;
