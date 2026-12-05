const express = require('express');
const { pool } = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { requireModulePermission } = require('../services/permissionService');
const { validateFilters, getTransactionBalances, getCustomerBalances } = require('../services/balanceService');

const router = express.Router();
router.use(requireAuth, requireModulePermission('Sales', 'can_view'), (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.get('/:group', async (req, res, next) => {
  const group = req.params.group;
  if (!['transactions', 'customers'].includes(group)) return res.status(404).json({ error: 'Balance view not found.' });
  const { filters, error } = validateFilters(req.query, group === 'customers');
  if (error) return res.status(400).json({ error });
  try {
    const rows = await (group === 'customers' ? getCustomerBalances : getTransactionBalances)(pool, filters);
    res.json({ group, filters, rows });
  } catch (error) { next(error); }
});

module.exports = router;
