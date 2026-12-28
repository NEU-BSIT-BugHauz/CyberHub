const express = require('express');
const { pool } = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { requireModulePermission, hasPermission } = require('../services/permissionService');
const { withAuditTransaction } = require('../services/auditTransaction');

const router = express.Router();
const rights = action => requireModulePermission('Human Resources', action);
const CODE_PATTERN = /^[A-Za-z0-9]{1,4}$/;

function validateCode(req, res, next) {
  if (!CODE_PATTERN.test(req.params.jobcode)) {
    return res.status(400).json({ error: 'Job code must be 1–4 letters or numbers.' });
  }
  next();
}
function canDelete(req) {
  return req.currentUser?.role === 'superadmin' ||
    hasPermission(req.modulePermissions, 'Human Resources', 'can_delete');
}
function validate(body, creating, code) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Invalid job data.';
  if (creating && (typeof body.jobcode !== 'string' || !CODE_PATTERN.test(body.jobcode.trim()))) {
    return 'Job code must be 1–4 letters or numbers.';
  }
  if (!creating && body.jobcode !== undefined && body.jobcode !== code) {
    return 'Job code cannot be changed.';
  }
  if (typeof body.jobdesc !== 'string' || !body.jobdesc.trim() || body.jobdesc.trim().length > 20) {
    return 'Job description must be 1–20 characters.';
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
      return res.status(400).json({ error: 'Invalid job status.' });
    }
    if (status === 'deleted' && !canDelete(req)) {
      return res.status(403).json({ error: 'Delete permission is required to view deleted jobs.' });
    }
    const result = await pool.query(
      `SELECT jobcode, jobdesc, is_deleted, stamp, deleted_at, deleted_by
       FROM job
       WHERE is_deleted = $2
         AND ($1 = '' OR jobcode ILIKE '%' || $1 || '%' OR jobdesc ILIKE '%' || $1 || '%')
       ORDER BY jobcode`,
      [search.trim(), status === 'deleted']
    );
    res.json({ jobs: result.rows });
  } catch (error) { next(error); }
});

router.post('/', requireAuth, rights('can_create'), async (req, res, next) => {
  const error = validate(req.body, true);
  if (error) return res.status(400).json({ error });
  try {
    const result = await withAuditTransaction(req.currentUser.user_id, client => client.query(
      'INSERT INTO job (jobcode, jobdesc) VALUES ($1, $2) RETURNING jobcode, jobdesc, is_deleted, stamp',
      [req.body.jobcode.trim().toUpperCase(), req.body.jobdesc.trim()]
    ));
    res.status(201).json({ job: result.rows[0] });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Job code already exists.' });
    next(err);
  }
});

router.put('/:jobcode', requireAuth, rights('can_edit'), validateCode, async (req, res, next) => {
  const error = validate(req.body, false, req.params.jobcode);
  if (error) return res.status(400).json({ error });
  try {
    const result = await withAuditTransaction(req.currentUser.user_id, client => client.query(
      `UPDATE job SET jobdesc = $2
       WHERE jobcode = $1 AND is_deleted = FALSE
       RETURNING jobcode, jobdesc, is_deleted, stamp`,
      [req.params.jobcode, req.body.jobdesc.trim()]
    ));
    if (!result.rows.length) return res.status(404).json({ error: 'Active job not found.' });
    res.json({ job: result.rows[0] });
  } catch (err) { next(err); }
});

router.delete('/:jobcode', requireAuth, rights('can_delete'), validateCode, async (req, res, next) => {
  try {
    const result = await withAuditTransaction(req.currentUser.user_id, client => client.query(
      `UPDATE job
       SET is_deleted = TRUE, deleted_at = NOW(), deleted_by = $2
       WHERE jobcode = $1 AND is_deleted = FALSE
       RETURNING jobcode, jobdesc, is_deleted, stamp, deleted_at, deleted_by`,
      [req.params.jobcode, req.currentUser.user_id]
    ));
    if (!result.rows.length) return res.status(404).json({ error: 'Active job not found.' });
    res.json({ job: result.rows[0] });
  } catch (err) {
    if (err.code === '23503') {
      return res.status(409).json({ error: 'Delete or restore the related active job history before deleting this job.' });
    }
    if (err.code === 'P0001') return res.status(409).json({ error: 'This operation is restricted by the database lifecycle rules.' });
    next(err);
  }
});

router.patch('/:jobcode/restore', requireAuth, rights('can_delete'), validateCode, async (req, res, next) => {
  try {
    const result = await withAuditTransaction(req.currentUser.user_id, client => client.query(
      `UPDATE job
       SET is_deleted = FALSE, deleted_at = NULL, deleted_by = NULL
       WHERE jobcode = $1 AND is_deleted = TRUE
       RETURNING jobcode, jobdesc, is_deleted, stamp, deleted_at, deleted_by`,
      [req.params.jobcode]
    ));
    if (!result.rows.length) return res.status(404).json({ error: 'Deleted job not found.' });
    res.json({ job: result.rows[0] });
  } catch (err) {
    if (err.code === '23503') return res.status(409).json({ error: 'The job has a related record that prevents restoration.' });
    next(err);
  }
});

module.exports = router;
