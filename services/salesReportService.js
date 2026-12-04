'use strict';

// Rank only active, priced transactions with positive totals. Stored prices
// ensure later product price edits cannot rewrite reported sales. An entire
// transaction with unknown line values is excluded rather than understated.
const RANKING_BASE = `WITH dated_sales AS (
  SELECT transno, salesdate, custno, empno
  FROM sales
  WHERE is_deleted = FALSE AND salesdate IS NOT NULL
    AND ($2::date IS NULL OR salesdate >= $2::date)
    AND ($3::date IS NULL OR salesdate <= $3::date)
), sale_totals AS (
  SELECT s.transno, s.salesdate, s.custno, s.empno,
    COUNT(d.prodcode)::int AS item_count,
    CASE WHEN COUNT(d.prodcode) FILTER (WHERE d.quantity IS NULL OR d.quantity < 0
      OR d.unitprice IS NULL OR d.unitprice <= 0) > 0 THEN NULL
      ELSE ROUND(COALESCE(SUM(ROUND(d.quantity * d.unitprice, 2)), 0), 2)
    END AS total_amount
  FROM dated_sales s
  LEFT JOIN salesdetail d ON d.transno = s.transno AND d.is_deleted = FALSE
  GROUP BY s.transno, s.salesdate, s.custno, s.empno
), eligible_sales AS (
  SELECT * FROM sale_totals WHERE item_count > 0 AND total_amount > 0
)`;

const CUSTOMERS = `, ranked AS (
  SELECT ROW_NUMBER() OVER (ORDER BY SUM(s.total_amount) DESC, s.custno)::int AS rank,
    s.custno, c.custname, COUNT(*)::int AS transaction_count,
    ROUND(SUM(s.total_amount), 2)::text AS total_amount
  FROM eligible_sales s LEFT JOIN customer c ON c.custno = s.custno
  WHERE s.custno IS NOT NULL
    AND ($1 = '' OR s.custno ILIKE '%' || $1 || '%' OR c.custname ILIKE '%' || $1 || '%')
  GROUP BY s.custno, c.custname
  ORDER BY rank LIMIT $4::int
)`;

const PRODUCTS = `, product_totals AS (
  SELECT d.prodcode, p.description, p.unit, SUM(d.quantity) AS quantity_sold,
    COUNT(DISTINCT s.transno)::int AS transaction_count,
    ROUND(SUM(ROUND(d.quantity * d.unitprice, 2)), 2) AS total_amount
  FROM eligible_sales s
  JOIN salesdetail d ON d.transno = s.transno AND d.is_deleted = FALSE
  LEFT JOIN product p ON p.prodcode = d.prodcode
  WHERE ($1 = '' OR d.prodcode ILIKE '%' || $1 || '%' OR p.description ILIKE '%' || $1 || '%')
  GROUP BY d.prodcode, p.description, p.unit
), ranked AS (
  SELECT ROW_NUMBER() OVER (ORDER BY
      CASE WHEN $5 = 'quantity' THEN quantity_sold ELSE total_amount END DESC,
      prodcode)::int AS rank,
    prodcode, description, unit, ROUND(quantity_sold, 2)::text AS quantity_sold,
    transaction_count, total_amount::text
  FROM product_totals WHERE quantity_sold > 0
  ORDER BY rank LIMIT $4::int
)`;

const TRANSACTIONS = `, ranked AS (
  SELECT ROW_NUMBER() OVER (ORDER BY s.total_amount DESC, s.salesdate DESC, s.transno)::int AS rank,
    s.transno, to_char(s.salesdate, 'YYYY-MM-DD') AS salesdate,
    s.custno, c.custname, s.empno,
    CONCAT_WS(' ', e.firstname, e.lastname) AS employee_name,
    s.item_count, s.total_amount::text
  FROM eligible_sales s LEFT JOIN customer c ON c.custno = s.custno
  LEFT JOIN employee e ON e.empno = s.empno
  WHERE ($1 = '' OR s.transno ILIKE '%' || $1 || '%' OR s.custno ILIKE '%' || $1 || '%'
    OR c.custname ILIKE '%' || $1 || '%' OR s.empno ILIKE '%' || $1 || '%'
    OR CONCAT_WS(' ', e.firstname, e.lastname) ILIKE '%' || $1 || '%')
  ORDER BY rank LIMIT $4::int
)`;

const SALESPEOPLE = `, ranked AS (
  SELECT ROW_NUMBER() OVER (ORDER BY SUM(s.total_amount) DESC, s.empno)::int AS rank,
    s.empno, CONCAT_WS(' ', e.firstname, e.lastname) AS employee_name,
    COUNT(*)::int AS transaction_count, ROUND(SUM(s.total_amount), 2)::text AS total_amount
  FROM eligible_sales s LEFT JOIN employee e ON e.empno = s.empno
  WHERE s.empno IS NOT NULL
    AND ($1 = '' OR s.empno ILIKE '%' || $1 || '%'
      OR CONCAT_WS(' ', e.firstname, e.lastname) ILIKE '%' || $1 || '%')
  GROUP BY s.empno, e.firstname, e.lastname
  ORDER BY rank LIMIT $4::int
)`;

const OUTPUT = `
SELECT COALESCE(json_agg(row_to_json(r) ORDER BY r.rank), '[]'::json) AS rows,
       (SELECT COUNT(*)::int FROM sale_totals
        WHERE item_count > 0 AND total_amount IS NULL) AS excluded_incomplete_count
FROM ranked r`;

const validDate = value => {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

function validateRankingFilters(report, query) {
  const from = query.from ?? '';
  const to = query.to ?? '';
  if ((from !== '' && !validDate(from)) || (to !== '' && !validDate(to))) {
    return { error: 'Enter valid start and end dates in YYYY-MM-DD format.' };
  }
  if (from && to && from > to) return { error: 'Start date cannot be after end date.' };
  const limit = query.limit ?? '10';
  if (typeof limit !== 'string' || !/^[1-9]\d{0,2}$/.test(limit) || Number(limit) > 100) {
    return { error: 'Top limit must be a whole number between 1 and 100.' };
  }
  const filters = { from: from || null, to: to || null, limit: Number(limit) };
  if (report === 'top-products') {
    const rankBy = query.rank_by ?? 'quantity';
    if (!['quantity','amount'].includes(rankBy)) return { error: 'Choose quantity or sales amount for product ranking.' };
    filters.rank_by = rankBy;
  }
  if (report === 'top-sales') {
    const group = query.group ?? 'transaction';
    if (!['transaction','employee'].includes(group)) return { error: 'Choose transactions or employees for sales ranking.' };
    filters.group = group;
  }
  return { filters };
}

async function getSalesRanking(client, report, search, filters) {
  const params = [search, filters.from, filters.to, filters.limit];
  let ranking;
  if (report === 'top-customers') ranking = CUSTOMERS;
  else if (report === 'top-products') {
    ranking = PRODUCTS;
    params.push(filters.rank_by);
  } else if (report === 'top-sales') {
    ranking = filters.group === 'employee' ? SALESPEOPLE : TRANSACTIONS;
  } else throw new Error('Unknown sales ranking.');
  const result = await client.query(RANKING_BASE + ranking + OUTPUT, params);
  return result.rows[0];
}

module.exports = { validateRankingFilters, getSalesRanking };
