const express = require('express');
const { pool } = require('../config/db');
const { requireAuth, requireSuperadmin } = require('../middleware/auth');
const { validateFilters, validId, listAuditLogs, getAuditLog } = require('../services/auditLogService');

const router = express.Router();
router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.use(requireAuth, requireSuperadmin);

// Read-only, even for superadmins. No mutation or export endpoint.
router.get('/', async (req, res) => {
  const { filters, error } = validateFilters(req.query);
  if (error) return res.status(400).json({ error });
  try {
    res.json(await listAuditLogs(pool, filters));
  } catch (err) {
    console.error('Audit log list failed:', err.code || 'query error');
    res.status(500).json({ error: 'Unable to load audit logs.' });
  }
});
router.get('/:id', async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid audit log ID.' });
  try {
    const log = await getAuditLog(pool, req.params.id);
    if (!log) return res.status(404).json({ error: 'Audit log not found.' });
    res.json({ log });
  } catch (err) {
    console.error('Audit log detail failed:', err.code || 'query error');
    res.status(500).json({ error: 'Unable to load audit log details.' });
  }
});
module.exports = router;
