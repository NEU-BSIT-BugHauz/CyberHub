const request = require('supertest');
const express = require('express');
jest.mock('../config/db', () => ({ pool: { query: jest.fn(), connect: jest.fn() } }));
const { pool } = require('../config/db');
const paymentsRoutes = require('../routes/payments');
const { moneyCents, nextReceiptNumber } = require('../services/paymentService');
const app = express();
app.use(express.json());
app.use((req, _res, next) => {
  req.session = req.headers['x-user-id'] ? { user: { user_id: 1 }, destroy(cb) { cb(null); } } : {};
  next();
});
app.use('/api/sales/:transno/payments', paymentsRoutes);
app.use((error, _req, res, _next) => res.status(error.status || 500).json({ error: error.message }));

const sale = { transno: '00000008', salesdate: '2026-12-05', custno: 'CUST0008' };
const input = { paydate: '2026-12-06', amount: '10.25' };
const payment = { orno: '00000010', transno: sale.transno, ...input };
const initial = { item_count:2, payment_count:0, total_amount:'31.25', total_paid:'0.00', balance:'31.25', payments:[] };
const after = { ...initial, payment_count:1, total_paid:'10.25', balance:'21.00', payments:[payment] };
const base = '/api/sales/' + sale.transno + '/payments';
const signed = (method, path = base) => request(app)[method](path).set('x-user-id','1');
let client;
function auth(rights = {}, role = 'user') {
  pool.query.mockResolvedValueOnce({ rows:[{ user_id:1, role, empno:'EMP01' }] });
  if (role !== 'superadmin') pool.query.mockResolvedValueOnce({ rows:[{ module_name:'Sales', ...rights }] });
}
function setup({ header = sale, before = initial, updated = after, last = '9', failure = null } = {}) {
  let inserted = false;
  client.query.mockImplementation(async sql => {
    if (sql.includes('FROM sales WHERE')) return { rows: header ? [header] : [] };
    if (sql.includes('WITH line_totals')) return { rows: [inserted ? updated : before] };
    if (sql.includes('AS last_number')) return { rows:[{last_number:last}] };
    if (sql.includes('INSERT INTO payment')) {
      if (failure) throw failure;
      inserted = true;
      return { rows:[payment] };
    }
    return { rows:[] };
  });
}
beforeEach(() => {
  jest.resetAllMocks();
  client={query:jest.fn(),release:jest.fn()};
  pool.connect.mockResolvedValue(client);
  setup();
});
const inserted = () => client.query.mock.calls.some(([sql])=>sql.includes('INSERT INTO payment'));

test.each(['get','post'])('requires an authenticated employee for %s', async method => {
  expect((await request(app)[method](base).send(input)).status).toBe(401);
  expect(pool.query).not.toHaveBeenCalled();
  expect(pool.connect).not.toHaveBeenCalled();
});
test('view permission is required to see payments', async () => {
  auth({can_create:true});expect((await signed('get')).status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
});
test('view-only permission cannot record payments', async () => {
  auth({can_view:true});expect((await signed('post').send(input)).status).toBe(403);
  expect(pool.connect).not.toHaveBeenCalled();
});
test('another module does not grant payment rights', async () => {
  pool.query.mockResolvedValueOnce({rows:[{user_id:1,role:'admin'}]}).mockResolvedValueOnce({rows:[{module_name:'Customer',can_create:true}]});
  expect((await signed('post').send(input)).status).toBe(403);
});
test('validates transaction code', async () => {
  auth({},'superadmin');
  expect((await signed('get','/api/sales/TOOLONG99/payments')).status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(1);
});
test('lists active payments and their exact totals in one aggregate', async () => {
  auth({can_view:true});pool.query.mockResolvedValueOnce({rows:[sale]}).mockResolvedValueOnce({rows:[after]});
  const res=await signed('get');
  expect(res.status).toBe(200);
  expect(res.body).toEqual({sale,...after});
  const [sql, params]=pool.query.mock.calls.at(-1);
  expect(sql).toContain('SUM(ROUND(quantity * unitprice, 2))');
  expect(sql).toContain('FROM salesdetail WHERE transno = $1 AND is_deleted = FALSE');
  expect(sql).toContain('FROM payment WHERE transno = $1 AND is_deleted = FALSE');
  expect(sql).toContain('total_amount - total_paid');
  expect(params).toEqual([sale.transno]);
});
test('missing or deleted sale returns 404 for reading or creating payments', async () => {
  auth({can_view:true});pool.query.mockResolvedValueOnce({rows:[]});
  expect((await signed('get')).status).toBe(404);
  auth({can_create:true});setup({header:null});
  expect((await signed('post').send(input)).status).toBe(404);
  expect(inserted()).toBe(false);
});
test.each([
  {amount:'0'}, {amount:-1}, {amount:'0.001'}, {amount:'100000000'}, {amount:null},
  {amount:[]}, {amount:'1e5'}, {amount:'foo'}, {paydate:'2026-02-29'}, {paydate:null},
  {paydate:'2026-12-06T00:00:00Z'}, {orno:'00000001'}, {transno:'00000009'}, {is_deleted:true}
])('rejects invalid and server-owned fields %j', async override => {
  auth({can_create:true});
  expect((await signed('post').send({...input,...override})).status).toBe(400);
  expect(pool.connect).not.toHaveBeenCalled();
});
test('payment date cannot precede the sale date', async () => {
  auth({can_create:true});
  expect((await signed('post').send({...input,paydate:'2026-12-04'})).status).toBe(400);
  expect(inserted()).toBe(false);
});
test('cannot record a payment on an undated legacy sale', async () => {
  auth({can_create:true});setup({header:{...sale,salesdate:null}});
  expect((await signed('post').send(input)).status).toBe(400);
  expect(inserted()).toBe(false);
});
test('records a partial payment with automatic receipt and actor, under the parent lock', async () => {
  auth({can_create:true});
  const response=await signed('post').send(input);
  expect(response.status).toBe(201);
  expect(response.body).toEqual({payment,...after});
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('is_deleted = FALSE FOR UPDATE'),[sale.transno]);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('set_config'),['1']);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('pg_advisory_xact_lock'),[2026,4120]);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO payment'),[payment.orno,input.paydate,input.amount,sale.transno]);
  expect(client.query).toHaveBeenLastCalledWith('COMMIT');
  expect(client.release).toHaveBeenCalled();
});
test('superadmin can record a payment without assigned rights', async () => {
  auth({},'superadmin');
  expect((await signed('post').send(input)).status).toBe(201);
  expect(pool.query).toHaveBeenCalledTimes(1);
});
test('allows payment of exactly the remaining balance', async () => {
  auth({can_create:true});
  setup({before:after, updated:{...after,total_paid:'31.25',balance:'0.00',payment_count:2}});
  const response=await signed('post').send({...input,amount:'21.00'});
  expect(response.status).toBe(201);
  expect(response.body.balance).toBe('0.00');
});
test('rejects overpayment by even one cent', async () => {
  auth({can_create:true});setup({before:after});
  const response=await signed('post').send({...input,amount:'21.01'});
  expect(response.status).toBe(409);
  expect(response.body.error).toContain('21.00');
  expect(inserted()).toBe(false);
});
test.each([
  {...initial,item_count:0,total_amount:'0.00',balance:'0.00'},
  {...initial,total_amount:'0.00',balance:'0.00'},
  {...initial,total_amount:null,balance:null},
  {...initial,total_paid:null,balance:null},
  {...after,balance:'0.00'},
  {...after,balance:'-0.01'}
])('rejects missing totals, empty or fully paid/overpaid sale state %j', async state => {
  auth({can_create:true});setup({before:state});
  expect((await signed('post').send(input)).status).toBe(409);
  expect(inserted()).toBe(false);
});
test.each([['23505',409],['23503',409],['XX000',500]])('rolls back on write failure %s', async (code,status) => {
  auth({can_create:true});setup({failure:Object.assign(new Error('DB error'),{code})});
  expect((await signed('post').send(input)).status).toBe(status);
  expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
  expect(client.release).toHaveBeenCalled();
});
test('rejects receipt number exhaustion without rolling over', async () => {
  auth({can_create:true});setup({last:'99999999'});
  expect((await signed('post').send(input)).status).toBe(409);
  expect(inserted()).toBe(false);
  expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
});
test.each([['0','00000001'],['9','00000010'],['99999998','99999999']])
('generates an eight-digit receipt after %s including deleted numbers', async (last,expected) => {
  setup({last});
  expect(await nextReceiptNumber(client)).toBe(expected);
  expect(client.query.mock.calls.at(-1)[0]).not.toContain('is_deleted');
});
test('handles large decimal amounts exactly', () => {
  expect(moneyCents('10000000000000000.01')).toBe(1000000000000000001n);
  expect(moneyCents('3.1')).toBe(310n);
  expect(moneyCents(null)).toBeNull();
});
