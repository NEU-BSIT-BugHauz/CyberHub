'use strict';

// Use an independent transaction-scoped lock. Concurrent CyberHub sales cannot
// allocate the same number, and deleted numbers are included in the maximum.
// Legacy nonnumeric transaction codes are preserved and not cast to numbers.
async function nextSaleNumber(client) {
  await client.query('SELECT pg_advisory_xact_lock($1, $2)', [2026, 4119]);
  const result = await client.query(
    `SELECT COALESCE(MAX(CASE WHEN transno ~ '^[0-9]{1,8}$'
                            THEN transno::bigint END), 0)::text AS last_number
     FROM sales`
  );
  const next = BigInt(result.rows[0].last_number) + 1n;
  if (next > 99999999n) {
    const error = new Error('Transaction number capacity has been reached.');
    error.status = 409;
    throw error;
  }
  return next.toString().padStart(8, '0');
}

module.exports = { nextSaleNumber };
