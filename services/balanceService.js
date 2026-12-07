'use strict';

// The DBA view aggregates lines and payments independently and preserves
// incomplete-data status. Keep API field names stable.
const TRANSACTION_TOTALS = `WITH balances AS (
  SELECT transno, salesdate, custno, custname, line_count AS item_count,
    payment_count, total_amount, total_paid, balance_due AS balance,
    payment_status AS status
  FROM public.vw_sales_payment_balance
)`;

const statuses = ['all', 'unbilled', 'unpaid', 'partial', 'paid', 'overpaid', 'unavailable'];
function validateFilters(query, byCustomer) {
  const search = query.search ?? '';
  const status = query.status ?? 'all';
  const custno = query.custno ?? '';
  if (typeof search !== 'string' || search.trim().length > 150) {
    return { error: 'Search must be 150 characters or fewer.' };
  }
  if (!statuses.includes(status) || (byCustomer && status !== 'all')) {
    return { error: 'Invalid balance status.' };
  }
  if (typeof custno !== 'string' || custno.length > 20 || (byCustomer && custno !== '')) {
    return { error: 'Invalid customer filter.' };
  }
  return { filters: { search: search.trim(), status, custno } };
}

async function getTransactionBalances(client, { search, status, custno }) {
  const result = await client.query(`${TRANSACTION_TOTALS}
    SELECT transno, to_char(salesdate, 'YYYY-MM-DD') AS salesdate, custno, custname,
      item_count, payment_count, total_amount::text, total_paid::text,
      balance::text, status
    FROM balances
    WHERE ($1 = '' OR transno ILIKE '%' || $1 || '%'
      OR custno ILIKE '%' || $1 || '%' OR custname ILIKE '%' || $1 || '%')
      AND ($2 = 'all' OR status = $2) AND ($3 = '' OR custno = $3)
    ORDER BY salesdate DESC NULLS LAST, transno DESC`, [search, status, custno]);
  return result.rows;
}

async function getCustomerBalances(client, { search }) {
  // Include active customers without a sale, and retain inactive customers
  // with surviving transactions. A credit on one transaction must not hide
  // a debt on another. Never give a misleading partial customer total.
  const result = await client.query(`${TRANSACTION_TOTALS}, customer_totals AS (
    SELECT custno, COUNT(*)::int AS transaction_count,
      COUNT(*) FILTER (WHERE balance IS NULL)::int AS incomplete_count,
      CASE WHEN COUNT(total_amount) = COUNT(*) THEN SUM(total_amount) END AS total_amount,
      CASE WHEN COUNT(total_paid) = COUNT(*) THEN SUM(total_paid) END AS total_paid,
      CASE WHEN COUNT(balance) = COUNT(*) THEN SUM(balance) END AS balance,
      CASE WHEN COUNT(balance) = COUNT(*) THEN SUM(GREATEST(balance, 0)) END AS outstanding,
      CASE WHEN COUNT(balance) = COUNT(*) THEN SUM(GREATEST(-balance, 0)) END AS credit
    FROM balances GROUP BY custno
  )
  SELECT c.custno, c.custname, c.is_deleted AS customer_inactive,
    COALESCE(t.transaction_count, 0) AS transaction_count,
    COALESCE(t.incomplete_count, 0) AS incomplete_count,
    (CASE WHEN t.custno IS NULL THEN 0.00 ELSE t.total_amount END)::text AS total_amount,
    (CASE WHEN t.custno IS NULL THEN 0.00 ELSE t.total_paid END)::text AS total_paid,
    (CASE WHEN t.custno IS NULL THEN 0.00 ELSE t.balance END)::text AS balance,
    (CASE WHEN t.custno IS NULL THEN 0.00 ELSE t.outstanding END)::text AS outstanding,
    (CASE WHEN t.custno IS NULL THEN 0.00 ELSE t.credit END)::text AS credit
  FROM customer c LEFT JOIN customer_totals t ON t.custno = c.custno
  WHERE (c.is_deleted = FALSE OR t.custno IS NOT NULL)
    AND ($1 = '' OR c.custno ILIKE '%' || $1 || '%' OR c.custname ILIKE '%' || $1 || '%')
  ORDER BY c.custname NULLS LAST, c.custno`, [search]);
  return result.rows;
}

module.exports = { validateFilters, getTransactionBalances, getCustomerBalances };
