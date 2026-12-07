const fs = require('fs');
const path = require('path');
const totalsView = fs.readFileSync(path.join(__dirname, '../db/migrations/033_sales_totals_and_line_amounts.sql'), 'utf8');
const request = require('supertest');
const express = require('express');
jest.mock('../config/db', () => ({ pool: { query: jest.fn() } }));
const { pool } = require('../config/db');
const reports = require('../routes/reports');
const app = express();
app.use((req, _res, next) => {
  req.session = req.headers['x-user-id'] ? { user: { user_id: 1 }, destroy(cb) { cb(null); } } : {};
  next();
});
app.use('/api/reports', reports);
app.use((error, _req, res, _next) => res.status(500).json({ error: error.message }));
const names=['top-customers','top-products','top-sales'];
const signed=name=>request(app).get('/api/reports/'+name).set('x-user-id','1');
function auth(rights=[{module_name:'Reports',can_view:true}], role='user'){
  pool.query.mockResolvedValueOnce({rows:[{user_id:1,role}]});
  if(role!=='superadmin')pool.query.mockResolvedValueOnce({rows:rights});
}
const result={rows:[{rank:1,total_amount:'50.25'}],excluded_incomplete_count:2};
const data=()=>pool.query.mockResolvedValueOnce({rows:[result]});
beforeEach(()=>jest.resetAllMocks());

test.each(names)('requires authentication for %s',async name=>{
  expect((await request(app).get('/api/reports/'+name)).status).toBe(401);
  expect(pool.query).not.toHaveBeenCalled();
});
test.each(names)('requires Reports view to run %s; Sales rights alone do not suffice',async name=>{
  auth([{module_name:'Sales',can_view:true},{module_name:'Reports',can_create:true}]);
  expect((await signed(name)).status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
});
test.each(names)('returns ranked %s with active, priced sale totals and default filters',async name=>{
  auth();data();
  const res=await signed(name);
  expect(res.status).toBe(200);
  expect(res.headers['cache-control']).toBe('no-store');
  expect(res.body.rows).toEqual(result.rows);
  expect(res.body.excluded_incomplete_count).toBe(2);
  expect(res.body.filters).toMatchObject({from:null,to:null,limit:10});
  const [sql,params]=pool.query.mock.calls.at(-1);
  expect(sql).toContain('is_deleted = FALSE AND salesdate IS NOT NULL');
  expect(sql).toContain('JOIN public.vw_sales_totals');
  expect(totalsView).toContain('WHERE NOT d.is_deleted');
  expect(totalsView).toContain('ROUND(d.quantity * d.unitprice, 2)');
  expect(sql).toContain('item_count > 0 AND total_amount > 0');
  expect(sql).not.toMatch(/FROM pricehist|JOIN pricehist|FROM payment|JOIN payment/);
  expect(params.slice(0,4)).toEqual(['',null,null,10]);
});
test.each(names)('binds inclusive dates and search and top-N for %s',async name=>{
  auth();data();
  const search="x' OR 1=1 --";
  const res=await signed(name).query({from:'2026-12-01',to:'2026-12-05',limit:'25',search:' '+search+' '});
  expect(res.status).toBe(200);
  const [sql,params]=pool.query.mock.calls.at(-1);
  expect(sql).toContain('salesdate >= $2::date');
  expect(sql).toContain('salesdate <= $3::date');
  expect(sql).toContain('LIMIT $4::int');
  expect(sql).not.toContain(search);
  expect(params.slice(0,4)).toEqual([search,'2026-12-01','2026-12-05',25]);
  expect(res.body.filters).toMatchObject({from:'2026-12-01',to:'2026-12-05',limit:25});
});
test.each([
  {from:'2026-02-29'},{to:'2026-01-01T00:00:00Z'},{from:['2026-01-01','2026-02-01']},
  {from:'2026-12-06',to:'2026-12-05'},{limit:'0'},{limit:'101'},{limit:'1.5'},{limit:'-1'},
  {limit:['1','2']},{limit:'NaN'},{limit:''},{search:'x'.repeat(151)}
])('rejects invalid filters %j before any ranking query',async query=>{
  auth();
  expect((await signed('top-customers').query(query)).status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(2);
});
test('accepts a one-sided date range and a one-day date range',async()=>{
  auth();data();
  expect((await signed('top-sales').query({from:'2026-12-05'})).status).toBe(200);
  expect(pool.query.mock.calls.at(-1)[1]).toEqual(['','2026-12-05',null,10]);
  auth();data();
  expect((await signed('top-products').query({from:'2026-12-05',to:'2026-12-05',limit:'100'})).status).toBe(200);
  expect(pool.query.mock.calls.at(-1)[1]).toEqual(['','2026-12-05','2026-12-05',100,'quantity']);
});
test('customer ranks use numeric recorded sales, grouped by customer without duplicate payments',async()=>{
  auth();data();
  await signed('top-customers');
  const sql=pool.query.mock.calls.at(-1)[0];
  expect(sql).toContain('ORDER BY SUM(s.total_amount) DESC, s.custno');
  expect(sql).toContain('GROUP BY s.custno, c.custname');
  expect(sql).toContain('COUNT(*)::int AS transaction_count');
});
test.each(['quantity','amount'])('product ranking supports %s',async rank_by=>{
  auth();data();
  const response=await signed('top-products').query({rank_by});
  expect(response.status).toBe(200);
  expect(response.body.filters.rank_by).toBe(rank_by);
  const [sql,params]=pool.query.mock.calls.at(-1);
  expect(sql).toContain("CASE WHEN $5 = 'quantity' THEN quantity_sold ELSE total_amount END DESC");
  expect(sql).toContain('SUM(d.quantity)');
  expect(sql).toContain('JOIN public.vw_sales_line_amounts');
  expect(sql).toContain('GROUP BY d.prodcode, p.description, p.unit');
  expect(params[4]).toBe(rank_by);
});
test('rejects arbitrary ranking SQL',async()=>{
  auth();
  expect((await signed('top-products').query({rank_by:'total_amount; DROP TABLE sales'})).status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(2);
});
test('top transaction ranking orders by transaction total then stable date/code',async()=>{
  auth();data();
  const res=await signed('top-sales');
  expect(res.body.filters.group).toBe('transaction');
  const sql=pool.query.mock.calls.at(-1)[0];
  expect(sql).toContain('ORDER BY s.total_amount DESC, s.salesdate DESC, s.transno');
  expect(sql).toContain('s.item_count');
});
test('top sales employee ranking groups by employee, not by transaction',async()=>{
  auth();data();
  const res=await signed('top-sales').query({group:'employee'});
  expect(res.body.filters.group).toBe('employee');
  const sql=pool.query.mock.calls.at(-1)[0];
  expect(sql).toContain('ORDER BY SUM(s.total_amount) DESC, s.empno');
  expect(sql).toContain('GROUP BY s.empno, e.firstname, e.lastname');
  expect(sql).not.toMatch(/\bsalary\b/);
});
test('rejects unsupported sales group',async()=>{
  auth();
  expect((await signed('top-sales').query({group:'customer'})).status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(2);
});
test('returns an empty ranking with the warning count when all transactions are incomplete',async()=>{
  auth();pool.query.mockResolvedValueOnce({rows:[{rows:[],excluded_incomplete_count:3}]});
  const res=await signed('top-sales');
  expect(res.status).toBe(200);expect(res.body.rows).toEqual([]);expect(res.body.excluded_incomplete_count).toBe(3);
});
test('superadmin can run ranking without assigned rights',async()=>{
  auth([],'superadmin');data();
  expect((await signed('top-products')).status).toBe(200);expect(pool.query).toHaveBeenCalledTimes(2);
});
