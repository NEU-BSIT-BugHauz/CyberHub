const express = require('express');
const { pool } = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { requireModulePermission } = require('../services/permissionService');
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
    if (typeof search !== 'string' || search.trim().length > 20) {
      return res.status(400).json({ error: 'Search must be 20 characters or fewer.' });
    }
    const result = await pool.query(
      `SELECT jobcode, jobdesc FROM job
       WHERE ($1 = '' OR jobcode ILIKE '%' || $1 || '%' OR jobdesc ILIKE '%' || $1 || '%')
       ORDER BY jobcode`, [search.trim()]
    );
    res.json({ jobs: result.rows });
  } catch (error) { next(error); }
});

router.post('/', requireAuth, rights('can_create'), async (req, res, next) => {
  const error = validate(req.body, true);
  if (error) return res.status(400).json({ error });
  try {
    const result = await withAuditTransaction(req.currentUser.user_id, client => client.query(
      'INSERT INTO job (jobcode, jobdesc) VALUES ($1, $2) RETURNING jobcode, jobdesc',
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
      'UPDATE job SET jobdesc = $2 WHERE jobcode = $1 RETURNING jobcode, jobdesc',
      [req.params.jobcode, req.body.jobdesc.trim()]
    ));
    if (!result.rows.length) return res.status(404).json({ error: 'Job not found.' });
    res.json({ job: result.rows[0] });
  } catch (err) { next(err); }
});

router.delete('/:jobcode', requireAuth, rights('can_delete'), validateCode, async (req, res, next) => {
  try {
    // The existing jobhistory FK prevents deleting a job used by an employee.
    const result = await withAuditTransaction(req.currentUser.user_id, client => client.query(
      'DELETE FROM job WHERE jobcode = $1 RETURNING jobcode, jobdesc', [req.params.jobcode]
    ));
    if (!result.rows.length) return res.status(404).json({ error: 'Job not found.' });
    res.json({ job: result.rows[0] });
  } catch (err) {
    if (err.code === '23503') return res.status(409).json({ error: 'Job is used by job history and cannot be deleted.' });
    next(err);
  }
});

module.exports = router;
