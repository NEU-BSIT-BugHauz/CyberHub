const express = require('express');
const { pool } = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { requireModulePermission, hasPermission } = require('../services/permissionService');
const { withAuditTransaction } = require('../services/auditTransaction');
const { EFFECTIVE_PRICE, getSaleDetails, saleTotal } = require('../services/saleDetailsService');

const { ensurePaymentsCovered } = require('../services/paymentService');

const router = express.Router({ mergeParams: true });
const requireView = requireModulePermission('Sales', 'can_view');
const requireCreate = requireModulePermission('Sales', 'can_create');
const requireEdit = requireModulePermission('Sales', 'can_edit');
const requireDelete = requireModulePermission('Sales', 'can_delete');
const TRANSACTION_CODE = /^[A-Za-z0-9_-]{1,8}$/;
const PRODUCT_CODE = /^[A-Za-z0-9_-]{1,6}$/;
const QUANTITY = /^\d{1,8}(?:\.\d{1,2})?$/;

function validateTransaction(req, res, next) {
  if (!TRANSACTION_CODE.test(req.params.transno)) return res.status(400).json({ error: 'Invalid transaction number.' });
  next();
}
function validateProduct(req, res, next) {
  if (!PRODUCT_CODE.test(req.params.prodcode)) return res.status(400).json({ error: 'Invalid product code.' });
  next();
}
function validateInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).some(key => !['prodcode', 'quantity'].includes(key)) ||
      typeof body.prodcode !== 'string' || !PRODUCT_CODE.test(body.prodcode.trim())) {
    return { error: 'Provide a valid product code and quantity only. Price is assigned automatically.' };
  }
  const quantity = ['number', 'string'].includes(typeof body.quantity) ? String(body.quantity).trim() : '';
  if (!QUANTITY.test(quantity) || Number(quantity) <= 0) {
    return { error: 'Quantity must be between 0.01 and 99999999.99, with at most two decimal places.' };
  }
  return { prodcode: body.prodcode.trim().toUpperCase(), quantity };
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
  const status = req.query.status ?? 'active';
  if (!['active', 'deleted'].includes(status)) return res.status(400).json({ error: 'Invalid item status.' });
  if (status === 'deleted' && req.currentUser.role !== 'superadmin' &&
      !hasPermission(req.modulePermissions, 'Sales', 'can_delete')) {
    return res.status(403).json({ error: 'Delete permission is required to view deleted items.' });
  }
  try {
    const sale = await saleHeader(pool, req.params.transno);
    if (!sale) return res.status(404).json({ error: 'Active sale not found.' });
    const details = await getSaleDetails(pool, sale.transno, status === 'deleted');
    res.json({ sale, details, total_amount: status === 'deleted' ? null : saleTotal(details) });
  } catch (error) { next(error); }
});

// Minimum catalog information needed to add/edit a sale line. No Product
// module privilege is required; Sales view and a line mutation right are.
router.get('/products', requireView, async (req, res, next) => {
  if (req.currentUser.role !== 'superadmin' &&
      !['can_create', 'can_edit'].some(action => hasPermission(req.modulePermissions, 'Sales', action))) {
    return res.status(403).json({ error: 'Sale creation or editing permission is required to select products.' });
  }
  try {
    const sale = await saleHeader(pool, req.params.transno);
    if (!sale) return res.status(404).json({ error: 'Active sale not found.' });
    const result = await pool.query(
      `SELECT p.prodcode, p.description, p.unit, price.unitprice::text AS unitprice,
              to_char(price.effdate, 'YYYY-MM-DD') AS price_effdate
       FROM product p
       LEFT JOIN LATERAL (${EFFECTIVE_PRICE}) price ON TRUE
       WHERE p.is_deleted = FALSE ORDER BY p.description, p.prodcode`,
      [sale.salesdate]
    );
    res.json({ products: result.rows });
  } catch (error) { next(error); }
});

const RETURNING = `transno, prodcode, quantity::text AS quantity,
  unitprice::text AS unitprice, to_char(price_effdate, 'YYYY-MM-DD') AS price_effdate,
  ROUND(quantity * unitprice, 2)::text AS line_total, is_deleted, stamp, deleted_at, deleted_by`;

async function activeProductPrice(client, sale, prodcode) {
  // Lock the product against concurrent deactivation and use the sale date,
  // not today's date or an untrusted value from the browser.
  const result = await client.query(
    `SELECT p.prodcode, price.unitprice::text AS unitprice,
            to_char(price.effdate, 'YYYY-MM-DD') AS price_effdate
     FROM product p
     LEFT JOIN LATERAL (${EFFECTIVE_PRICE}) price ON TRUE
     WHERE p.prodcode = $2 AND p.is_deleted = FALSE FOR SHARE OF p`,
    [sale.salesdate, prodcode]
  );
  return result.rows[0];
}
async function existingLine(client, transno, prodcode) {
  const result = await client.query(
    `SELECT ${RETURNING} FROM salesdetail
     WHERE transno = $1 AND prodcode = $2 AND is_deleted = FALSE FOR UPDATE`,
    [transno, prodcode]
  );
  return result.rows[0];
}
async function addLine(client, sale, input, price) {
  // A deleted composite key remains reserved. Only explicit restore may
  // reactivate it, without silently replacing its historical quantity/price.
  const result = await client.query(
    `INSERT INTO salesdetail (transno, prodcode, quantity, unitprice, price_effdate)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (transno, prodcode) DO NOTHING
     RETURNING ${RETURNING}`,
    [sale.transno, input.prodcode, input.quantity, price.unitprice, price.price_effdate]
  );
  return result.rows[0];
}
async function removeLine(client, transno, prodcode, actor) {
  const result = await client.query(
    `UPDATE salesdetail SET is_deleted = TRUE, deleted_at = NOW(), deleted_by = $3
     WHERE transno = $1 AND prodcode = $2 AND is_deleted = FALSE
     RETURNING ${RETURNING}`,
    [transno, prodcode, actor]
  );
  return result.rows[0];
}
function sendOutcome(res, outcome, status = 200) {
  if (outcome.error) return res.status(outcome.status).json({ error: outcome.error });
  return res.status(status).json({ detail: outcome.detail });
}
function handleError(error, res, next) {
  if (error.status === 409) return res.status(409).json({ error: error.message });
  if (error.code === '23505') return res.status(409).json({ error: 'Product already exists on this sale.' });
  if (['23503', '23514', 'P0001'].includes(error.code)) return res.status(409).json({ error: 'The sale or product is no longer available.' });
  next(error);
}
const noSale = () => ({ status: 404, error: 'Active sale not found.' });
const noLine = () => ({ status: 404, error: 'Active sale item not found.' });
const duplicate = () => ({ status: 409, error: 'Product already exists on this sale. Edit the active item or restore the deleted item.' });
function priceError(price) {
  if (!price) return { status: 404, error: 'Active product not found.' };
  if (price.unitprice == null) return { status: 409, error: 'No valid product price exists on the sale date.' };
  return null;
}

router.post('/', requireCreate, async (req, res, next) => {
  const input = validateInput(req.body);
  if (input.error) return res.status(400).json({ error: input.error });
  try {
    const outcome = await withAuditTransaction(req.currentUser.user_id, async client => {
      const sale = await saleHeader(client, req.params.transno, true);
      if (!sale) return noSale();
      const price = await activeProductPrice(client, sale, input.prodcode);
      const error = priceError(price);
      if (error) return error;
      const detail = await addLine(client, sale, input, price);
      if (!detail) return duplicate();
      await ensurePaymentsCovered(client, sale.transno);
      return { detail };
    });
    return sendOutcome(res, outcome, 201);
  } catch (error) { return handleError(error, res, next); }
});

router.put('/:prodcode', requireEdit, validateProduct, async (req, res, next) => {
  const input = validateInput(req.body);
  if (input.error) return res.status(400).json({ error: input.error });
  try {
    const outcome = await withAuditTransaction(req.currentUser.user_id, async client => {
      const sale = await saleHeader(client, req.params.transno, true);
      if (!sale) return noSale();
      const original = await existingLine(client, sale.transno, req.params.prodcode);
      if (!original) return noLine();
      const price = await activeProductPrice(client, sale, input.prodcode);
      if (!price) return priceError(price);
      if (input.prodcode === original.prodcode) {
        // A quantity edit must not reprice an already recorded sale. Legacy
        // unpriced records can be fixed by supplying an effective price.
        const savedPrice = original.unitprice != null ? original : price;
        const error = priceError(savedPrice);
        if (error) return error;
        const result = await client.query(
          `UPDATE salesdetail SET quantity = $3, unitprice = $4, price_effdate = $5
           WHERE transno = $1 AND prodcode = $2 AND is_deleted = FALSE
           RETURNING ${RETURNING}`,
          [sale.transno, original.prodcode, input.quantity, savedPrice.unitprice, savedPrice.price_effdate]
        );
        await ensurePaymentsCovered(client, sale.transno);
        return { detail: result.rows[0] };
      }
      const error = priceError(price);
      if (error) return error;
      // Product is part of the primary key. Replace atomically, keeping the
      // former row soft-deleted so existing audit/history is not destroyed.
      const detail = await addLine(client, sale, input, price);
      if (!detail) return duplicate();
      if (!await removeLine(client, sale.transno, original.prodcode, req.currentUser.user_id)) {
        throw new Error('Original sale item changed before replacement.');
      }
      await ensurePaymentsCovered(client, sale.transno);
      return { detail };
    });
    return sendOutcome(res, outcome);
  } catch (error) { return handleError(error, res, next); }
});

router.delete('/:prodcode', requireDelete, validateProduct, async (req, res, next) => {
  try {
    const outcome = await withAuditTransaction(req.currentUser.user_id, async client => {
      const sale = await saleHeader(client, req.params.transno, true);
      if (!sale) return noSale();
      const detail = await removeLine(client, sale.transno, req.params.prodcode, req.currentUser.user_id);
      if (!detail) return noLine();
      await ensurePaymentsCovered(client, sale.transno);
      return { detail };
    });
    return sendOutcome(res, outcome);
  } catch (error) { return handleError(error, res, next); }
});

router.patch('/:prodcode/restore', requireDelete, validateProduct, async (req, res, next) => {
  try {
    const outcome = await withAuditTransaction(req.currentUser.user_id, async client => {
      const sale = await saleHeader(client, req.params.transno, true);
      if (!sale) return noSale();
      const product = await client.query(
        'SELECT prodcode FROM product WHERE prodcode = $1 AND is_deleted = FALSE FOR SHARE',
        [req.params.prodcode]
      );
      if (!product.rows.length) return { status: 409, error: 'Restore the product before restoring this item.' };
      // Keep the original recorded quantity and price, including legacy nulls.
      // Financial validation prevents paid transactions from becoming invalid.
      const restored = await client.query(
        `UPDATE salesdetail SET is_deleted = FALSE, deleted_at = NULL, deleted_by = NULL
         WHERE transno = $1 AND prodcode = $2 AND is_deleted = TRUE
         RETURNING ${RETURNING}`, [sale.transno, req.params.prodcode]
      );
      if (!restored.rows.length) return { status: 404, error: 'Deleted sale item not found.' };
      await ensurePaymentsCovered(client, sale.transno);
      return { detail: restored.rows[0] };
    });
    return sendOutcome(res, outcome);
  } catch (error) { return handleError(error, res, next); }
});

module.exports = router;
