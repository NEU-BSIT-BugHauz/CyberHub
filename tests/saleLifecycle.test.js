const request = require('supertest');
const express = require('express');
jest.mock('../config/db', () => ({ pool: { query: jest.fn(), connect: jest.fn() } }));
const { pool } = require('../config/db');
const app = express();
app.use(express.json());
app.use((req, _res, next) => {
  req.session = req.headers['x-user-id'] ? { user: { user_id: 1 }, destroy(cb) { cb(null); } } : {};
  next();
});
app.use('/api/sales/:transno/details', require('../routes/saleDetails'));
app.use('/api/sales', require('../routes/sales'));
app.use((error, _req, res, _next) => res.status(500).json({ error: error.message }));
const sale = { transno: '00000001', custno: 'CUST0001', is_deleted: false };
const item = { transno: sale.transno, prodcode: 'P00001', quantity: '2.00', unitprice: '12.50', line_total: '25.00', is_deleted: true, stamp: 'DELETE old' };
const base = '/api/sales', header = base + '/' + sale.transno, details = header + '/details';
const signed = (method, path) => request(app)[method](path).set('x-user-id', '1');
let client;
function auth(rights = { can_view: true, can_delete: true }, role = 'user') {
  pool.query.mockResolvedValueOnce({ rows: [{ user_id: 1, role, empno: 'EMP01' }] });
  if (role !== 'superadmin') pool.query.mockResolvedValueOnce({ rows: [{ module_name: 'Sales', ...rights }] });
}
function setup({ selected = sale, customer = true, product = true, has_items = false, has_payments = false, changed = true,
  financials = { payment_count: 0 }, error = null } = {}) {
  client.query.mockImplementation(async sql => {
    if (sql.includes('FROM sales WHERE')) return { rows: selected ? [selected] : [] };
    if (sql.includes('FROM customer WHERE')) return { rows: customer ? [{ custno: sale.custno }] : [] };
    if (sql.includes('FROM product WHERE')) return { rows: product ? [{ prodcode: item.prodcode }] : [] };
    if (sql.includes('AS has_items')) return { rows: [{ has_items, has_payments }] };
    if (sql.includes('WITH line_totals')) return { rows: [financials] };
    if (/UPDATE sales(detail)? SET/.test(sql)) {
      if (error) throw error;
      const deleted = sql.includes('SET is_deleted = TRUE');
      return { rows: changed ? [{ ...(sql.includes('salesdetail') ? item : sale), is_deleted: deleted, stamp: deleted ? 'DELETE now' : 'RESTORE now' }] : [] };
    }
    return { rows: [] };
  });
}
beforeEach(() => {
  jest.resetAllMocks();
  client = { query: jest.fn(), release: jest.fn() };
  pool.connect.mockResolvedValue(client);
  setup();
});
const mutations = () => client.query.mock.calls.filter(([sql]) => /UPDATE sales(detail)? SET/.test(sql));

test.each([['delete', header], ['patch', header+'/restore'], ['patch', details+'/P00001/restore']])('requires login for %s %s', async (method,path) => {
  expect((await request(app)[method](path)).status).toBe(401);
  expect(pool.connect).not.toHaveBeenCalled();
});
test.each([['delete', header], ['patch', header+'/restore'], ['patch', details+'/P00001/restore']])('requires Sales delete for %s %s', async (method,path) => {
  auth({ can_view:true,can_create:true,can_edit:true });
  expect((await signed(method,path)).status).toBe(403);
  expect(pool.connect).not.toHaveBeenCalled();
});
test.each([base,details])('deleted list requires both view and delete: %s', async path => {
  auth({can_view:true});
  expect((await signed('get',path).query({status:'deleted'})).status).toBe(403);
  auth({can_delete:true});
  expect((await signed('get',path).query({status:'deleted'})).status).toBe(403);
});
test.each([base,details])('rejects invalid lifecycle filters: %s', async path => {
  auth();
  expect((await signed('get',path).query({status:'all'})).status).toBe(400);
  auth();
  expect((await signed('get',path).query({status:['active','deleted']})).status).toBe(400);
});
test('lists deleted headers only and returns their stamp', async () => {
  auth(); pool.query.mockResolvedValueOnce({rows:[{...sale,is_deleted:true,stamp:'DELETE old'}]});
  const res = await signed('get',base).query({status:'deleted',search:'CUST'});
  expect(res.status).toBe(200);
  expect(res.body.sales[0].stamp).toBe('DELETE old');
  expect(pool.query.mock.calls.at(-1)[0]).toContain('s.is_deleted = TRUE');
  expect(pool.query.mock.calls.at(-1)[1]).toEqual(['CUST']);
});
test('lists deleted items without treating their amount as an active sale total', async () => {
  auth(); pool.query.mockResolvedValueOnce({rows:[sale]}).mockResolvedValueOnce({rows:[item]});
  const res = await signed('get',details).query({status:'deleted'});
  expect(res.status).toBe(200); expect(res.body.details).toEqual([item]); expect(res.body.total_amount).toBeNull();
  expect(pool.query.mock.calls.at(-1)[0]).toContain('d.is_deleted = TRUE');
});
test('soft-deletes an empty sale with parent lock, actor and stamp', async () => {
  auth();
  const res=await signed('delete',header);
  expect(res.status).toBe(200); expect(res.body.sale).toMatchObject({is_deleted:true,stamp:'DELETE now'});
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('FOR UPDATE'),[sale.transno]);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('set_config'),['1']);
  expect(mutations()[0][0]).toContain('deleted_at = NOW(), deleted_by = $2');
  expect(mutations()[0][1]).toEqual([sale.transno,1]);
  expect(client.query).toHaveBeenLastCalledWith('COMMIT');
});
test.each([{has_items:true},{has_payments:true},{has_items:true,has_payments:true}])('blocks parent deletion with active children %j', async flags => {
  auth(); setup(flags);
  expect((await signed('delete',header)).status).toBe(409);
  expect(mutations()).toHaveLength(0);
  const [sql] = client.query.mock.calls.find(([sql])=>sql.includes('AS has_items'));
  expect(sql).toContain('FROM salesdetail WHERE transno = $1 AND is_deleted = FALSE');
  expect(sql).toContain('FROM payment WHERE transno = $1 AND is_deleted = FALSE');
});
test('restores only the header and clears deletion metadata', async () => {
  auth(); setup({selected:{...sale,is_deleted:true}});
  const res=await signed('patch',header+'/restore');
  expect(res.status).toBe(200); expect(res.body.sale).toMatchObject({is_deleted:false,stamp:'RESTORE now'});
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('is_deleted = FALSE FOR SHARE'),[sale.custno]);
  expect(mutations()).toHaveLength(1);
  expect(mutations()[0][0]).toContain('deleted_at = NULL, deleted_by = NULL');
  expect(mutations()[0][0]).not.toContain('salesdetail');
});
test('blocks restoration if customer is deleted', async () => {
  auth(); setup({selected:{...sale,is_deleted:true},customer:false});
  expect((await signed('patch',header+'/restore')).status).toBe(409); expect(mutations()).toHaveLength(0);
});
test.each([['delete',null],['delete',{...sale,is_deleted:true}],['patch',sale],['patch',null]])('wrong or missing header status: %s %j', async(method,selected)=>{
  auth();setup({selected});
  expect((await signed(method,header+(method==='patch'?'/restore':''))).status).toBe(404);
  expect(mutations()).toHaveLength(0);
});
test('restores a line without replacing quantity, price or effective date',async()=>{
  auth();const res=await signed('patch',details+'/P00001/restore');
  expect(res.status).toBe(200);
  expect(res.body.detail).toMatchObject({quantity:'2.00',unitprice:'12.50',is_deleted:false,stamp:'RESTORE now'});
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('FROM product WHERE'),['P00001']);
  const [sql,params]=mutations()[0];
  expect(sql).toContain('SET is_deleted = FALSE, deleted_at = NULL, deleted_by = NULL');
  expect(sql).toContain('AND is_deleted = TRUE');
  expect(sql).not.toMatch(/SET.*quantity|SET.*unitprice/);expect(params).toEqual([sale.transno,'P00001']);
});
test('line restore requires active parent',async()=>{
  auth();setup({selected:null});expect((await signed('patch',details+'/P00001/restore')).status).toBe(404);expect(mutations()).toHaveLength(0);
});
test('line restore requires active product',async()=>{
  auth();setup({product:false});expect((await signed('patch',details+'/P00001/restore')).status).toBe(409);expect(mutations()).toHaveLength(0);
});
test('missing or already active line cannot be restored',async()=>{
  auth();setup({changed:false});expect((await signed('patch',details+'/P00001/restore')).status).toBe(404);
});
test('restoring invalid legacy item on a paid transaction rolls back',async()=>{
  auth();setup({financials:{payment_count:1,total_amount:null,total_paid:'10.00'}});
  expect((await signed('patch',details+'/P00001/restore')).status).toBe(409);
  expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
  expect(client.release).toHaveBeenCalled();
});
test('legacy database restrictions roll back and return conflict',async()=>{
  auth();setup({error:Object.assign(new Error('legacy check'),{code:'P0001'})});
  expect((await signed('delete',header)).status).toBe(409);
  expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
});
test('superadmin can restore without assigned rights',async()=>{
  auth({},'superadmin');setup({selected:{...sale,is_deleted:true}});
  expect((await signed('patch',header+'/restore')).status).toBe(200);
});
