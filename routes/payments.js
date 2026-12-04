const express = require('express');
const { pool } = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { requireModulePermission } = require('../services/permissionService');
const { withAuditTransaction } = require('../services/auditTransaction');
const { getSaleFinancials, moneyCents, nextReceiptNumber } = require('../services/paymentService');

const router = express.Router({ mergeParams: true });
const requireView = requireModulePermission('Sales', 'can_view');
const requireCreate = requireModulePermission('Sales', 'can_create');
const TRANSACTION_CODE = /^[A-Za-z0-9_-]{1,8}$/;
const AMOUNT = /^\d{1,8}(?:\.\d{1,2})?$/;

function validateTransaction(req, res, next) {
  if (!TRANSACTION_CODE.test(req.params.transno)) return res.status(400).json({ error: 'Invalid transaction number.' });
  next();
}
function validDate(value) {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
function validateInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).some(key => !['paydate', 'amount'].includes(key))) {
    return { error: 'Only payment date and amount may be supplied. Receipt and transaction numbers are automatic.' };
  }
  if (!validDate(body.paydate)) return { error: 'Enter a valid payment date.' };
  const amount = ['string', 'number'].includes(typeof body.amount) ? String(body.amount).trim() : '';
  if (!AMOUNT.test(amount) || moneyCents(amount) <= 0n) {
    return { error: 'Payment must be between 0.01 and 99999999.99, with at most two decimal places.' };
  }
  return { paydate: body.paydate, amount };
}
async function saleHeader(client, transno, lock = false) {
  const result = await client.query(
    `SELECT transno, to_char(salesdate, 'YYYY-MM-DD') AS salesdate, custno
     FROM sales WHERE transno = $1 AND is_deleted = FALSE${lock ? ' FOR UPDATE' : ''}`,
    [transno]
  );
  return result.rows[0];
}

router.use(requireAuth, validateTransaction);

router.get('/', requireView, async (req, res, next) => {
  try {
    const sale = await saleHeader(pool, req.params.transno);
    if (!sale) return res.status(404).json({ error: 'Active sale not found.' });
    const state = await getSaleFinancials(pool, sale.transno);
    return res.json({ sale, ...state });
  } catch (error) { next(error); }
});

router.post('/', requireCreate, async (req, res, next) => {
  const input = validateInput(req.body);
  if (input.error) return res.status(400).json({ error: input.error });
  try {
    const outcome = await withAuditTransaction(req.currentUser.user_id, async client => {
      // Serialize the balance check against other payments and line-item edits.
      const sale = await saleHeader(client, req.params.transno, true);
      if (!sale) return { status: 404, error: 'Active sale not found.' };
      if (!sale.salesdate || input.paydate < sale.salesdate) {
        return { status: 400, error: 'Payment date cannot be before the sale date. The sale must have a valid date.' };
      }
      const state = await getSaleFinancials(client, sale.transno);
      if (!state.item_count || state.total_amount === '0.00') {
        return { status: 409, error: 'Add priced sale items before recording a payment.' };
      }
      if (state.balance == null) {
        return { status: 409, error: 'The balance cannot be calculated. Correct missing prices or invalid legacy payments first.' };
      }
      const remaining = moneyCents(state.balance);
      if (remaining === null || remaining <= 0n) return { status: 409, error: 'This transaction has no outstanding balance.' };
      if (moneyCents(input.amount) > remaining) {
        return { status: 409, error: 'Payment exceeds the outstanding balance of ' + state.balance + '.' };
      }
      const orno = await nextReceiptNumber(client);
      const result = await client.query(
        `INSERT INTO payment (orno, paydate, amount, transno)
         VALUES ($1, $2, $3, $4)
         RETURNING orno, to_char(paydate, 'YYYY-MM-DD') AS paydate, amount::text AS amount, transno`,
        [orno, input.paydate, input.amount, sale.transno]
      );
      return { payment: result.rows[0], ...(await getSaleFinancials(client, sale.transno)) };
    });
    if (outcome.error) return res.status(outcome.status).json({ error: outcome.error });
    return res.status(201).json(outcome);
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: 'Receipt number conflict. Please retry.' });
    if (error.code === '23503') return res.status(409).json({ error: 'The sale is no longer available.' });
    if (error.status === 409) return res.status(409).json({ error: error.message });
    next(error);
  }
});

module.exports = router;
