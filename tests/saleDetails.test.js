const request = require('supertest');
const express = require('express');
jest.mock('../config/db', () => ({ pool: { query: jest.fn(), connect: jest.fn() } }));
const { pool } = require('../config/db');
const router = require('../routes/saleDetails');
const { saleTotal } = require('../services/saleDetailsService');
const app = express();
app.use(express.json());
app.use((req, _res, next) => {
  req.session = req.headers['x-user-id'] ? { user: { user_id: 1 }, destroy(cb) { cb(null); } } : {};
  next();
});
app.use('/api/sales/:transno/details', router);
app.use((err, _req, res, _next) => res.status(500).json({ error: err.message }));

const sale = { transno: '00000008', salesdate: '2026-12-05', custno: 'CUST0008' };
const product = { prodcode: 'P00001', unitprice: '12.50', price_effdate: '2026-11-01' };
const input = { prodcode: product.prodcode, quantity: '2.50' };
const detail = { ...input, transno: sale.transno, unitprice: '12.50', price_effdate: '2026-11-01', line_total: '31.25' };
const base = '/api/sales/' + sale.transno + '/details';
const signed = (method, suffix = '', path = base) => request(app)[method](path + suffix).set('x-user-id', '1');
let client;

function auth(rights = {}, role = 'user') {
  pool.query.mockResolvedValueOnce({ rows: [{ user_id: 1, role, empno: 'EMP01' }] });
  if (role !== 'superadmin') pool.query.mockResolvedValueOnce({ rows: [{ module_name: 'Sales', ...rights }] });
}
function setup({ header = sale, pricedProduct = product, original = detail, inserted = detail, removed = detail, updated = detail, failure = null, financials = { payment_count: 0 } } = {}) {
  client.query.mockImplementation(async sql => {
    if (sql.includes('WITH line_totals')) return { rows: [financials] };
    if (sql.includes('FROM sales WHERE')) return { rows: header ? [header] : [] };
    if (sql.includes('FROM product p')) return { rows: pricedProduct ? [pricedProduct] : [] };
    if (sql.includes('FROM salesdetail') && sql.includes('FOR UPDATE')) return { rows: original ? [original] : [] };
    if (sql.includes('INSERT INTO salesdetail')) {
      if (failure) throw failure;
      return { rows: inserted ? [inserted] : [] };
    }
    if (sql.includes('SET is_deleted = TRUE')) return { rows: removed ? [removed] : [] };
    if (sql.includes('UPDATE salesdetail SET quantity')) return { rows: updated ? [updated] : [] };
    return { rows: [] };
  });
}
beforeEach(() => {
  jest.resetAllMocks();
  client = { query: jest.fn(), release: jest.fn() };
  pool.connect.mockResolvedValue(client);
  setup();
});
const mutations = () => client.query.mock.calls.filter(([sql]) => /INSERT INTO salesdetail|UPDATE salesdetail SET/.test(sql));

test.each([['get',''], ['get','/products'], ['post',''], ['put','/P00001'], ['delete','/P00001']])
('requires authentication on %s %s', async (method, suffix) => {
  expect((await request(app)[method](base + suffix).send(input)).status).toBe(401);
  expect(pool.query).not.toHaveBeenCalled();
});
test.each([['get','','can_view'], ['post','','can_create'], ['put','/P00001','can_edit'], ['delete','/P00001','can_delete']])
('enforces independent Sales rights for %s %s', async (method, suffix, deniedRight) => {
  const rights = { can_view:true, can_create:true, can_edit:true, can_delete:true, [deniedRight]:false };
  auth(rights);
  expect((await signed(method,suffix).send(input)).status).toBe(403);
  expect(pool.connect).not.toHaveBeenCalled();
});
test('rejects transaction or product identifiers outside the schema', async () => {
  auth({}, 'superadmin');
  expect((await signed('get','','/api/sales/TOOLONG99/details')).status).toBe(400);
  auth({}, 'superadmin');
  expect((await signed('delete','/TOOLONG')).status).toBe(400);
  expect(pool.connect).not.toHaveBeenCalled();
});
test('reads active details with saved prices, exact line totals, and sale total', async () => {
  auth({ can_view:true });
  pool.query.mockResolvedValueOnce({ rows:[sale] }).mockResolvedValueOnce({ rows:[detail,{ ...detail, prodcode:'P00002', line_total:'0.01' }] });
  const response = await signed('get');
  expect(response.status).toBe(200);
  expect(response.body.total_amount).toBe('31.26');
  expect(response.body.details[0]).toEqual(detail);
  expect(pool.query.mock.calls.at(-1)[0]).toContain('d.is_deleted = FALSE');
  expect(pool.query.mock.calls.at(-1)[0]).toContain('ROUND(d.quantity * d.unitprice, 2)');
});
test('an empty sale totals zero; missing legacy prices do not silently become zero', async () => {
  auth({ can_view:true });
  pool.query.mockResolvedValueOnce({ rows:[sale] }).mockResolvedValueOnce({ rows:[] });
  expect((await signed('get')).body.total_amount).toBe('0.00');
  auth({ can_view:true });
  pool.query.mockResolvedValueOnce({ rows:[sale] }).mockResolvedValueOnce({ rows:[{ ...detail, line_total:null, unitprice:null }] });
  expect((await signed('get')).body.total_amount).toBeNull();
});
test('denies access to deleted or absent sales', async () => {
  auth({ can_view:true }); pool.query.mockResolvedValueOnce({ rows:[] });
  expect((await signed('get')).status).toBe(404);
  auth({ can_create:true }); setup({header:null});
  expect((await signed('post').send(input)).status).toBe(404);
  expect(mutations()).toHaveLength(0);
});
test.each(['can_create','can_edit'])('loads active product options on the actual sale date with %s', async action => {
  auth({can_view:true,[action]:true});
  pool.query.mockResolvedValueOnce({rows:[sale]}).mockResolvedValueOnce({rows:[product,{prodcode:'P00002',unitprice:null}]});
  const response = await signed('get','/products');
  expect(response.status).toBe(200);
  expect(response.body.products[1].unitprice).toBeNull();
  const [sql, params] = pool.query.mock.calls.at(-1);
  expect(sql).toContain('ph.effdate <= $1::date');
  expect(sql).toContain('ph.is_deleted = FALSE');
  expect(sql).toContain('p.is_deleted = FALSE');
  expect(params).toEqual([sale.salesdate]);
});
test('a view-only user cannot access the product picker', async () => {
  auth({can_view:true});
  expect((await signed('get','/products')).status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
});
test.each([
  {prodcode:''}, {prodcode:'product7'}, {quantity:'0'}, {quantity:'-1'}, {quantity:0},
  {quantity:'0.001'}, {quantity:'100000000'}, {quantity:null}, {quantity:[]},
  {quantity:'1e3'}, {unitprice:'1'}, {transno:'12345678'}, {price_effdate:'2025-01-01'}
])('rejects invalid or server-owned line inputs %j', async override => {
  auth({can_create:true});
  expect((await signed('post').send({...input,...override})).status).toBe(400);
  expect(pool.connect).not.toHaveBeenCalled();
});
test('creates with the server price, decimal quantity, parent lock and audit actor', async () => {
  auth({can_create:true});
  const res = await signed('post').send(input);
  expect(res.status).toBe(201);
  expect(res.body.detail).toEqual(detail);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('is_deleted = FALSE FOR UPDATE'), [sale.transno]);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('ph.effdate <= $1::date'), [sale.salesdate,product.prodcode]);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('set_config'), ['1']);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO salesdetail'), [sale.transno,product.prodcode,input.quantity,product.unitprice,product.price_effdate]);
  expect(client.query).toHaveBeenLastCalledWith('COMMIT');
});
test('blocks missing, inactive or unpriced products', async () => {
  auth({can_create:true});setup({pricedProduct:null});
  expect((await signed('post').send(input)).status).toBe(404);
  auth({can_create:true});setup({pricedProduct:{...product,unitprice:null}});
  expect((await signed('post').send(input)).status).toBe(409);
  expect(mutations()).toHaveLength(0);
});
test('does not overwrite duplicate active lines; re-add can reactivate a deleted line', async () => {
  auth({can_create:true});setup({inserted:null});
  expect((await signed('post').send(input)).status).toBe(409);
  const [sql] = mutations()[0];
  expect(sql).toContain('ON CONFLICT (transno, prodcode) DO UPDATE');
  expect(sql).toContain('WHERE salesdetail.is_deleted = TRUE');
  expect(sql).toContain('deleted_at = NULL, deleted_by = NULL');
});
test('quantity edit uses the saved price even if price history changed or disappeared', async () => {
  auth({can_edit:true});setup({pricedProduct:{...product,unitprice:null}});
  expect((await signed('put','/P00001').send({...input,quantity:'3.00'})).status).toBe(200);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('UPDATE salesdetail SET quantity'),
    [sale.transno,product.prodcode,'3.00',detail.unitprice,detail.price_effdate]);
});
test('legacy unpriced quantity edit can fill the effective price', async () => {
  auth({can_edit:true});setup({original:{...detail,unitprice:null,price_effdate:null}});
  expect((await signed('put','/P00001').send(input)).status).toBe(200);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('UPDATE salesdetail SET quantity'),
    [sale.transno,product.prodcode,input.quantity,product.unitprice,product.price_effdate]);
});
test('product replacement inserts the new line then soft-deletes the old one atomically', async () => {
  auth({can_edit:true});
  const newProduct = {...product,prodcode:'P00002',unitprice:'18.00'};
  setup({pricedProduct:newProduct,inserted:{...detail,prodcode:'P00002',unitprice:'18.00'}});
  const res=await signed('put','/P00001').send({...input,prodcode:'P00002'});
  expect(res.status).toBe(200);
  expect(res.body.detail.prodcode).toBe('P00002');
  expect(mutations().map(([sql])=>sql.trim().split(' ').slice(0,3).join(' '))).toEqual(['INSERT INTO salesdetail','UPDATE salesdetail SET']);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('SET is_deleted = TRUE'),[sale.transno,'P00001',1]);
});
test('duplicate replacement leaves the original line untouched', async () => {
  auth({can_edit:true});setup({inserted:null});
  expect((await signed('put','/P00001').send({...input,prodcode:'P00002'})).status).toBe(409);
  expect(mutations()).toHaveLength(1);
});
test('missing original line is not silently created by an edit', async () => {
  auth({can_edit:true});setup({original:null});
  expect((await signed('put','/P00001').send(input)).status).toBe(404);
  expect(mutations()).toHaveLength(0);
});
test('delete soft-deletes rather than hard-deletes and tracks the actor', async () => {
  auth({can_delete:true});
  expect((await signed('delete','/P00001')).status).toBe(200);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('SET is_deleted = TRUE, deleted_at = NOW(), deleted_by = $3'),[sale.transno,'P00001',1]);
  expect(client.query.mock.calls.some(([sql])=>sql.includes('DELETE FROM salesdetail'))).toBe(false);
});
test('deleted or missing line returns 404', async () => {
  auth({can_delete:true});setup({removed:null});
  expect((await signed('delete','/P00001')).status).toBe(404);
});
test('rolls back if product replacement cannot remove its original line', async () => {
  auth({can_edit:true});setup({removed:null});
  expect((await signed('put','/P00001').send({...input,prodcode:'P00002'})).status).toBe(500);
  expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
  expect(client.release).toHaveBeenCalled();
});
test('handles database errors with rollback', async () => {
  auth({can_create:true});setup({failure:Object.assign(new Error('FK'),{code:'23503'})});
  expect((await signed('post').send(input)).status).toBe(409);
  expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
  expect(client.release).toHaveBeenCalled();
});
test('sums high-value amounts exactly without JavaScript number overflow', () => {
  expect(saleTotal([{line_total:'9999999999999999.99'},{line_total:'0.01'}])).toBe('10000000000000000.00');
});

test.each([
  ['put', '/P00001', { ...input, quantity: '0.50' }],
  ['delete', '/P00001', undefined]
])('rolls back %s when the remaining sale total would be below payments', async (method, suffix, body) => {
  auth({ can_edit: true, can_delete: true });
  setup({ financials: { payment_count: 1, total_amount: '6.25', total_paid: '10.00' } });
  const response = await signed(method, suffix).send(body);
  expect(response.status).toBe(409);
  expect(response.body.error).toMatch(/recorded payments/);
  expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
});

test('allows an item change when the resulting sale total still covers recorded payments', async () => {
  auth({ can_edit: true });
  setup({ financials: { payment_count: 1, total_amount: '30.00', total_paid: '10.00' } });
  expect((await signed('put', '/P00001').send(input)).status).toBe(200);
  expect(client.query).toHaveBeenLastCalledWith('COMMIT');
});

test('prevents changes that leave a paid sale with unknown legacy totals', async () => {
  auth({ can_delete: true });
  setup({ financials: { payment_count: 1, total_amount: null, total_paid: '10.00' } });
  expect((await signed('delete', '/P00001')).status).toBe(409);
  expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
});
