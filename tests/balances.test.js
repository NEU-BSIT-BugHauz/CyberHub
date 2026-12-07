const fs = require('fs');
const path = require('path');
const migration = name => fs.readFileSync(path.join(__dirname, '../db/migrations', name), 'utf8');
const totalsView = migration('033_sales_totals_and_line_amounts.sql');
const balanceView = migration('034_sales_payment_balance_view.sql');
const request = require('supertest');
const express = require('express');
jest.mock('../config/db', () => ({ pool: { query: jest.fn() } }));
const { pool } = require('../config/db');
const app = express();
app.use((req, _res, next) => {
  req.session = req.headers['x-user-id'] ? { user: { user_id: 1 }, destroy(cb) { cb(null); } } : {};
  next();
});
app.use('/api/sales/balances', require('../routes/balances'));
app.use((error, _req, res, _next) => res.status(500).json({ error: error.message }));
const signed = group => request(app).get('/api/sales/balances/' + group).set('x-user-id', '1');
function auth(rights = [{ module_name: 'Sales', can_view: true }], role = 'user') {
  pool.query.mockResolvedValueOnce({ rows: [{ user_id: 1, role }] });
  if (role !== 'superadmin') pool.query.mockResolvedValueOnce({ rows: rights });
}
beforeEach(() => jest.resetAllMocks());

test.each(['transactions', 'customers'])('requires authentication for %s', async group => {
  expect((await request(app).get('/api/sales/balances/' + group)).status).toBe(401);
  expect(pool.query).not.toHaveBeenCalled();
});
test.each(['transactions', 'customers'])('requires Sales view for %s', async group => {
  auth([{ module_name: 'Customer', can_view: true }, { module_name: 'Sales', can_create: true }]);
  expect((await signed(group)).status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
});
test.each(['transactions', 'customers'])('permits a Sales viewer without Customer rights to read %s', async group => {
  auth();
  pool.query.mockResolvedValueOnce({ rows: [{ custno: 'CUST001', total_amount: '100.00', total_paid: '25.00', balance: '75.00' }] });
  const res = await signed(group);
  expect(res.status).toBe(200);
  expect(res.headers['cache-control']).toBe('no-store');
  expect(res.body).toMatchObject({ group, rows: [{ balance: '75.00' }] });
  const [sql] = pool.query.mock.calls.at(-1);
  expect(sql).toContain('FROM public.vw_sales_payment_balance');
  expect(totalsView).toContain('WHERE NOT s.is_deleted');
  expect(totalsView).toContain('WHERE NOT d.is_deleted');
  expect(balanceView).toContain('FROM public.payment WHERE NOT is_deleted GROUP BY transno');
  expect(totalsView).toContain('ROUND(d.quantity * d.unitprice, 2)');
  expect(balanceView).toContain('ROUND(total_amount-total_paid,2)');
  expect(sql).not.toMatch(/JOIN pricehist|password|salary/);
});
test('preserves unavailable amounts and signed credits from the database', async () => {
  auth();
  const rows = [{ transno: '00000001', total_amount: null, total_paid: '10.00', balance: null, status: 'unavailable' },
    { transno: '00000002', total_amount: '10.00', total_paid: '20.00', balance: '-10.00', status: 'overpaid' }];
  pool.query.mockResolvedValueOnce({ rows });
  expect((await signed('transactions')).body.rows).toEqual(rows);
  const [sql, params] = pool.query.mock.calls.at(-1);
  expect(totalsView).toContain('CASE WHEN d.quantity >= 0 AND d.unitprice > 0');
  expect(balanceView).toContain('amount IS NULL');
  expect(balanceView).toContain("THEN 'unavailable'");
  expect(params).toEqual(['', 'all', '']);
});
test.each(['all', 'unbilled', 'unpaid', 'partial', 'paid', 'overpaid', 'unavailable'])('binds status %s and exact customer drilldown', async status => {
  auth(); pool.query.mockResolvedValueOnce({ rows: [] });
  const search = "x' OR 1=1 --";
  const res = await signed('transactions').query({ search: ' ' + search + ' ', status, custno: 'CUST01' });
  expect(res.status).toBe(200);
  const [sql, params] = pool.query.mock.calls.at(-1);
  expect(sql).not.toContain(search);
  expect(sql).toContain("($3 = '' OR custno = $3)");
  expect(params).toEqual([search, status, 'CUST01']);
});
test('customer rollups preserve separate debt and credit, null incomplete totals, and no-sale customers', async () => {
  auth(); pool.query.mockResolvedValueOnce({ rows: [] });
  const res = await signed('customers').query({ search: ' ABC ' });
  expect(res.status).toBe(200);
  expect(res.body.rows).toEqual([]);
  const [sql, params] = pool.query.mock.calls.at(-1);
  expect(params).toEqual(['ABC']);
  expect(sql).toContain('FROM balances GROUP BY custno');
  expect(sql).toContain('COUNT(balance) = COUNT(*)');
  expect(sql).toContain('SUM(GREATEST(balance, 0))');
  expect(sql).toContain('SUM(GREATEST(-balance, 0))');
  expect(sql).toContain('c.is_deleted = FALSE OR t.custno IS NOT NULL');
  expect(sql).toContain('CASE WHEN t.custno IS NULL THEN 0.00 ELSE t.balance END');
});
test.each([
  ['transactions', { search: 'x'.repeat(151) }],
  ['transactions', { search: ['x', 'y'] }],
  ['transactions', { status: 'invalid' }],
  ['transactions', { status: ['paid', 'unpaid'] }],
  ['transactions', { custno: 'x'.repeat(21) }],
  ['transactions', { custno: ['a', 'b'] }],
  ['customers', { status: 'paid' }],
  ['customers', { custno: 'CUST01' }]
])('rejects invalid %s filters %j', async (group, query) => {
  auth();
  expect((await signed(group).query(query)).status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(2);
});
test('allows superadmin without assigned rights', async () => {
  auth([], 'superadmin'); pool.query.mockResolvedValueOnce({ rows: [] });
  expect((await signed('customers')).status).toBe(200);
  expect(pool.query).toHaveBeenCalledTimes(2);
});
test('rejects unknown group', async () => {
  auth();
  expect((await signed('unknown')).status).toBe(404);
});
test('read-only routes do not accept writes', async () => {
  auth();
  expect((await request(app).post('/api/sales/balances/transactions').set('x-user-id', '1')).status).toBe(404);
  expect(pool.query).toHaveBeenCalledTimes(2);
});
test('forwards database failures without fabricating totals', async () => {
  auth(); pool.query.mockRejectedValueOnce(new Error('database failure'));
  expect((await signed('customers')).status).toBe(500);
});
