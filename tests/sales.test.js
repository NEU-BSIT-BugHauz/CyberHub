const request = require('supertest');
const express = require('express');
jest.mock('../config/db', () => ({ pool: { query: jest.fn(), connect: jest.fn() } }));
const { pool } = require('../config/db');
const salesRoutes = require('../routes/sales');
const { nextSaleNumber } = require('../services/saleNumber');

const app = express();
app.use(express.json());
app.use((req, _res, next) => {
  req.session = req.headers['x-user-id'] ? {
    user: { user_id: 1 }, destroy(callback) { callback(null); }
  } : {};
  next();
});
app.use('/api/sales', salesRoutes);
app.use((error, _req, res, _next) => res.status(error.status || 500).json({ error: error.message }));

const actor = { user_id: 1, role: 'user', empno: 'EMP01', full_name: 'Sales Staff' };
const customer = { custno: 'CUST0008', custname: 'Example Customer', payterm: '30D' };
const input = { custno: customer.custno, salesdate: '2026-12-05' };
const sale = { transno: '00000008', ...input, empno: actor.empno };
const signed = (method, path = '') => request(app)[method]('/api/sales' + path).set('x-user-id', '1');
let client;

function authorize(permissions = {}, role = 'user') {
  pool.query.mockResolvedValueOnce({ rows: [{ ...actor, role }] });
  if (role !== 'superadmin') {
    pool.query.mockResolvedValueOnce({ rows: [
      { module_name: 'Sales', ...permissions }
    ] });
  }
}

function transaction({ selected = customer, lastNumber = '7', insertError = null } = {}) {
  client.query.mockImplementation(async sql => {
    if (sql.includes('FROM customer')) return { rows: selected ? [selected] : [] };
    if (sql.includes('AS last_number')) return { rows: [{ last_number: lastNumber }] };
    if (sql.includes('INSERT INTO sales')) {
      if (insertError) throw insertError;
      return { rows: [sale] };
    }
    return { rows: [] };
  });
}

beforeEach(() => {
  jest.resetAllMocks();
  client = { query: jest.fn(), release: jest.fn() };
  pool.connect.mockResolvedValue(client);
  transaction();
});

test.each([['get', ''], ['get', '/customer-options'], ['post', '']])
('requires employee authentication for %s /sales%s', async (method, path) => {
  const response = await request(app)[method]('/api/sales' + path).send(input);
  expect(response.status).toBe(401);
  expect(pool.query).not.toHaveBeenCalled();
  expect(pool.connect).not.toHaveBeenCalled();
});

test('lists active sales, joined customer terms and employee name, newest first', async () => {
  authorize({ can_view: true });
  pool.query.mockResolvedValueOnce({ rows: [{ ...sale, ...customer, employee_name: actor.full_name }] });
  const response = await signed('get');
  expect(response.status).toBe(200);
  expect(response.body.sales[0].transno).toBe('00000008');
  const [sql, params] = pool.query.mock.calls.at(-1);
  expect(sql).toContain('s.is_deleted = FALSE');
  expect(sql).toContain('LEFT JOIN customer');
  expect(sql).toContain('LEFT JOIN employee');
  expect(sql).toContain('ORDER BY s.salesdate DESC NULLS LAST, s.transno DESC');
  expect(params).toEqual(['']);
});

test('searches transaction, customer, employee and date using a bound parameter', async () => {
  authorize({ can_view: true });
  pool.query.mockResolvedValueOnce({ rows: [] });
  const search = "CUST'; --";
  expect((await signed('get').query({ search: ' ' + search + ' ' })).status).toBe(200);
  const [sql, params] = pool.query.mock.calls.at(-1);
  for (const field of ['s.transno', 's.custno', 'c.custname', 's.empno', "to_char(s.salesdate, 'YYYY-MM-DD')"]) expect(sql).toContain(field + ' ILIKE');
  expect(sql).not.toContain(search);
  expect(params).toEqual([search]);
});

test.each(['x'.repeat(151), ['x', 'y']])('rejects invalid search %j', async search => {
  authorize({ can_view: true });
  expect((await signed('get').query({ search })).status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(2);
});

test('create-only permission does not authorize sales listing', async () => {
  authorize({ can_create: true });
  expect((await signed('get')).status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
});

test.each([['post', ''], ['get', '/customer-options']])('view-only cannot access %s %s', async (method, path) => {
  authorize({ can_view: true });
  expect((await signed(method, path).send(input)).status).toBe(403);
  expect(pool.connect).not.toHaveBeenCalled();
  expect(pool.query).toHaveBeenCalledTimes(2);
});

test('rights on Customer alone cannot authorize Sales', async () => {
  pool.query.mockResolvedValueOnce({ rows: [actor] }).mockResolvedValueOnce({
    rows: [{ module_name: 'Customer', can_view: true, can_create: true }]
  });
  expect((await signed('post').send(input)).status).toBe(403);
  expect(pool.connect).not.toHaveBeenCalled();
});

test('customer options expose only active customer identifiers and terms', async () => {
  authorize({ can_create: true });
  pool.query.mockResolvedValueOnce({ rows: [customer] });
  const response = await signed('get', '/customer-options');
  expect(response.body).toEqual({ customers: [customer] });
  expect(pool.query.mock.calls.at(-1)[0]).toContain('SELECT custno, custname, payterm');
  expect(pool.query.mock.calls.at(-1)[0]).toContain('WHERE is_deleted = FALSE');
});

test.each([
  { custno: '' }, { custno: 'a'.repeat(21) }, { custno: ['CUST0008'] }, { custno: 'abc/def' },
  { salesdate: '2026-02-29' }, { salesdate: '2026-12-05T00:00:00Z' },
  { salesdate: '' }, { salesdate: null }, { transno: '00000005' },
  { empno: 'EMP99' }, { payterm: 'COD' }, { is_deleted: true }
])('rejects malformed or server-owned header fields %j', async override => {
  authorize({ can_create: true });
  expect((await signed('post').send({ ...input, ...override })).status).toBe(400);
  expect(pool.connect).not.toHaveBeenCalled();
});

test('requires both customer and sale date', async () => {
  authorize({ can_create: true });
  expect((await signed('post').send({})).status).toBe(400);
  expect(pool.connect).not.toHaveBeenCalled();
});

test('creates a sale with auto-number, active locked customer and authenticated employee', async () => {
  authorize({ can_create: true });
  const response = await signed('post').send(input);
  expect(response.status).toBe(201);
  expect(response.body.sale).toEqual({ ...sale, ...customer, employee_name: actor.full_name });
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('set_config'), ['1']);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('is_deleted = FALSE FOR UPDATE'), [customer.custno]);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('pg_advisory_xact_lock'), [2026, 4119]);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO sales'), [sale.transno, input.salesdate, customer.custno, actor.empno]);
  expect(client.query).toHaveBeenLastCalledWith('COMMIT');
  expect(client.release).toHaveBeenCalled();
});

test('superadmins can create sales without an assigned permission row', async () => {
  authorize({}, 'superadmin');
  expect((await signed('post').send(input)).status).toBe(201);
  expect(pool.query).toHaveBeenCalledTimes(1);
});

test('rejects a missing or inactive customer without numbering or inserting a sale', async () => {
  authorize({ can_create: true });
  transaction({ selected: null });
  expect((await signed('post').send(input)).status).toBe(404);
  expect(client.query.mock.calls.some(([sql]) => sql.includes('INSERT INTO sales') || sql.includes('pg_advisory_xact_lock'))).toBe(false);
  expect(client.release).toHaveBeenCalled();
});

test.each([
  ['23505', 409], ['23503', 409], ['XX000', 500]
])('rolls back if insertion fails with %s', async (code, status) => {
  authorize({ can_create: true });
  transaction({ insertError: Object.assign(new Error('Database write failed'), { code }) });
  expect((await signed('post').send(input)).status).toBe(status);
  expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
  expect(client.release).toHaveBeenCalled();
});

test('fails safely instead of wrapping the eight-digit transaction number', async () => {
  authorize({ can_create: true });
  transaction({ lastNumber: '99999999' });
  expect((await signed('post').send(input)).status).toBe(409);
  expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
  expect(client.query.mock.calls.some(([sql]) => sql.includes('INSERT INTO sales'))).toBe(false);
});

test.each([['0','00000001'], ['99','00000100'], ['99999998','99999999']])
('generates a unique padded number after %s', async (lastNumber, expected) => {
  transaction({ lastNumber });
  expect(await nextSaleNumber(client)).toBe(expected);
  const [sql] = client.query.mock.calls.at(-1);
  expect(sql).toContain("CASE WHEN transno ~ '^[0-9]{1,8}$'");
  expect(sql).not.toContain('is_deleted'); // Deleted transaction IDs are never recycled.
});

test('denies requests if authenticated employee information is missing', async () => {
  pool.query.mockResolvedValueOnce({ rows: [{ ...actor, empno: null, role: 'superadmin' }] });
  expect((await signed('post').send(input)).status).toBe(403);
  expect(pool.connect).not.toHaveBeenCalled();
});
