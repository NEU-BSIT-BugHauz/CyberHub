'use strict';

// Use one database snapshot for totals, all active receipts and their balance.
// Round every line exactly as the Sale Details screen does. Do not silently
// treat missing legacy prices/amounts as zero.
async function getSaleFinancials(client, transno) {
  const result = await client.query(
    `WITH line_totals AS (
       SELECT COUNT(*)::int AS item_count,
              CASE WHEN COUNT(*) FILTER (WHERE quantity IS NULL OR quantity < 0
                        OR unitprice IS NULL OR unitprice <= 0) > 0 THEN NULL
                   ELSE ROUND(COALESCE(SUM(ROUND(quantity * unitprice, 2)), 0), 2)
              END AS total_amount
       FROM salesdetail WHERE transno = $1 AND is_deleted = FALSE
     ), payment_totals AS (
       SELECT COUNT(*)::int AS payment_count,
              CASE WHEN COUNT(*) FILTER (WHERE amount IS NULL OR amount <= 0) > 0 THEN NULL
                   ELSE ROUND(COALESCE(SUM(amount), 0), 2) END AS total_paid,
              COALESCE(json_agg(json_build_object(
                'orno', orno, 'transno', transno, 'paydate', to_char(paydate, 'YYYY-MM-DD'),
                'amount', amount::text
              ) ORDER BY paydate DESC NULLS LAST, orno DESC), '[]'::json) AS payments
       FROM payment WHERE transno = $1 AND is_deleted = FALSE
     )
     SELECT item_count, payment_count, total_amount::text, total_paid::text,
            ROUND(total_amount - total_paid, 2)::text AS balance, payments
     FROM line_totals CROSS JOIN payment_totals`,
    [transno]
  );
  return result.rows[0];
}

function moneyCents(value) {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(value ?? ''));
  return match ? BigInt(match[1]) * 100n + BigInt((match[2] || '').padEnd(2, '0')) : null;
}

// Sale item mutations and payment writes lock the same parent sale. Check the
// resulting amount in that transaction and roll it back if it would leave
// paid money uncovered by the remaining lines.
async function ensurePaymentsCovered(client, transno) {
  const state = await getSaleFinancials(client, transno);
  if (!state.payment_count) return;
  const total = moneyCents(state.total_amount);
  const paid = moneyCents(state.total_paid);
  if (total === null || paid === null || total < paid) {
    const error = new Error('This change would leave recorded payments greater than the valid sale total.');
    error.status = 409;
    throw error;
  }
}

// Receipt numbering has its own lock/namespace, independent of sale numbers.
async function nextReceiptNumber(client) {
  await client.query('SELECT pg_advisory_xact_lock($1, $2)', [2026, 4120]);
  const result = await client.query(
    `SELECT COALESCE(MAX(CASE WHEN orno ~ '^[0-9]{1,8}$'
                            THEN orno::bigint END), 0)::text AS last_number FROM payment`
  );
  const next = BigInt(result.rows[0].last_number) + 1n;
  if (next > 99999999n) {
    const error = new Error('Receipt number capacity has been reached.');
    error.status = 409;
    throw error;
  }
  return next.toString().padStart(8, '0');
}

module.exports = { getSaleFinancials, moneyCents, ensurePaymentsCovered, nextReceiptNumber };
