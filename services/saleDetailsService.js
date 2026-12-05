'use strict';

// Use a single effective-date rule for the product picker and server-side writes.
const EFFECTIVE_PRICE = `SELECT ph.unitprice, ph.effdate FROM pricehist ph
    WHERE ph.prodcode = p.prodcode AND ph.effdate <= $1::date
      AND ph.is_deleted = FALSE AND ph.unitprice > 0
    ORDER BY ph.effdate DESC LIMIT 1`;

async function getSaleDetails(client, transno, deleted = false) {
  const result = await client.query(
    `SELECT d.transno, d.prodcode, p.description, p.unit,
            d.quantity::text AS quantity, d.unitprice::text AS unitprice,
            to_char(d.price_effdate, 'YYYY-MM-DD') AS price_effdate,
            ROUND(d.quantity * d.unitprice, 2)::text AS line_total,
            d.is_deleted, d.stamp, d.deleted_at, d.deleted_by
     FROM salesdetail d
     LEFT JOIN product p ON p.prodcode = d.prodcode
     WHERE d.transno = $1 AND d.is_deleted = ${deleted ? 'TRUE' : 'FALSE'}
     ORDER BY d.prodcode`,
    [transno]
  );
  return result.rows;
}

// Monetary totals use exact integer cents, not binary floating point.
// If a legacy row is unpriced or has a missing quantity, the total is unknown.
function saleTotal(details) {
  let cents = 0n;
  for (const detail of details) {
    if (detail.line_total == null) return null;
    const match = /^(\d+)\.(\d{2})$/.exec(detail.line_total);
    if (!match) return null;
    cents += BigInt(match[1]) * 100n + BigInt(match[2]);
  }
  return (cents / 100n).toString() + '.' + (cents % 100n).toString().padStart(2, '0');
}

module.exports = { EFFECTIVE_PRICE, getSaleDetails, saleTotal };
