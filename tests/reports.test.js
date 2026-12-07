const fs = require('fs');
const path = require('path');
const migration = name => fs.readFileSync(path.join(__dirname, '../db/migrations', name), 'utf8');
const assignmentView = migration('028_hr_employee_current_assignment_views.sql');
const reportViews = migration('035_hr_report_views.sql');
const request = require('supertest');
const express = require('express');
jest.mock('../config/db', () => ({ pool: { query: jest.fn() } }));
const { pool } = require('../config/db');
const routes = require('../routes/reports');
const app = express();
app.use((req, _res, next) => {
  req.session = req.headers['x-user-id'] ? { user: { user_id: 1 }, destroy(cb) { cb(null); } } : {};
  next();
});
app.use('/api/reports', routes);
app.use((error, _req, res, _next) => res.status(500).json({ error: error.message }));

const names = ['product-master-list','active-employees','all-employees','employee-job-history'];
const signed = name => request(app).get('/api/reports/' + name).set('x-user-id','1');
function auth(rights = [], role = 'user') {
  pool.query.mockResolvedValueOnce({ rows:[{ user_id:1, role }] });
  if (role !== 'superadmin') pool.query.mockResolvedValueOnce({ rows:rights });
}
const reportView = {module_name:'Reports',can_view:true};
const historyRight = {module_name:'Human Resources',can_view:true,can_view_job_history:true};
beforeEach(() => jest.resetAllMocks());

test.each(names)('requires authentication for %s', async name => {
  expect((await request(app).get('/api/reports/' + name)).status).toBe(401);
  expect(pool.query).not.toHaveBeenCalled();
});
test.each(names)('requires Reports view permission for %s', async name => {
  auth([{module_name:'Reports',can_create:true},historyRight]);
  const response=await signed(name);
  expect(response.status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
});
test('returns the product master list with current prices and unpriced products', async () => {
  auth([reportView]);
  const rows=[{prodcode:'P00001',description:'Test',unit:'pc',current_price:'100.00',price_effdate:'2026-01-01'},
    {prodcode:'P00002',description:'Unpriced',unit:'ea',current_price:null,price_effdate:null}];
  pool.query.mockResolvedValueOnce({rows});
  const response=await signed('product-master-list');
  expect(response.status).toBe(200);
  expect(response.body).toMatchObject({report:'product-master-list',title:'Product Master List',rows});
  expect(new Date(response.body.generated_at).toISOString()).toBe(response.body.generated_at);
  expect(response.headers['cache-control']).toBe('no-store');
  const [sql,params]=pool.query.mock.calls.at(-1);
  expect(sql).toContain('FROM public.vw_report_product_master_list');
  expect(reportViews).toContain('LEFT JOIN LATERAL');
  expect(reportViews).toContain('NOT ph.is_deleted');
  expect(reportViews).toContain("ph.effdate <= (NOW() AT TIME ZONE 'Asia/Manila')::date");
  expect(reportViews).toContain('WHERE NOT p.is_deleted');
  expect(reportViews).toContain('ORDER BY ph.effdate DESC LIMIT 1');
  expect(params).toEqual(['']);
});
test.each(['active-employees','all-employees'])('returns %s with current/last assignment but not salary or history', async name => {
  auth([reportView]);
  const rows=[{empno:'EMP01',firstname:'Sample',lastname:'Employee',jobcode:'DEV1',status:'active'}];
  pool.query.mockResolvedValueOnce({rows});
  const response=await signed(name);
  expect(response.status).toBe(200);
  expect(response.body.rows).toEqual(rows);
  const query=pool.query.mock.calls.at(-1)[0];
  expect(reportViews).toContain('WHERE e.is_deleted = FALSE');
  expect(assignmentView).toContain('LEFT JOIN LATERAL');
  expect(assignmentView).toContain('h.effdate <= LEAST(CURRENT_DATE, COALESCE(e.sepdate, CURRENT_DATE))');
  expect(assignmentView).toContain('LIMIT 1');
  expect(query).not.toMatch(/\bsalary\b|SELECT \*/i);
  if(name==='active-employees') expect(query).toContain('FROM public.vw_report_active_employees');
  else expect(query).toContain('FROM public.vw_report_all_employees');
  expect(reportViews).toContain('WHERE sepdate IS NULL');
});
test.each([
  {extra:[]}, {extra:[{module_name:'Human Resources',can_view:true}]},
  {extra:[{module_name:'Human Resources',can_view_job_history:true}]},
  {extra:[{module_name:'Human Resources',can_view:true,can_view_job_history:false}]}
])('never queries salary for missing dedicated HR right %j', async ({extra}) => {
  auth([reportView,...extra],'admin');
  const response=await signed('employee-job-history');
  expect(response.status).toBe(403);
  expect(response.headers['cache-control']).toBe('no-store');
  expect(pool.query).toHaveBeenCalledTimes(2);
  expect(response.body.rows).toBeUndefined();
});
test.each(['admin','user'])('allows %s to run salary-bearing report with both rights', async role => {
  auth([reportView,historyRight],role);
  const rows=[{empno:'EMP11',jobcode:'DEV1',deptcode:'HR',salary:'25000.00',effdate:'2026-01-01'}];
  pool.query.mockResolvedValueOnce({rows});
  const response=await signed('employee-job-history');
  expect(response.status).toBe(200);
  expect(response.body.rows).toEqual(rows);
  const query=pool.query.mock.calls.at(-1)[0];
  expect(query).toContain('e.salary::text AS salary');
  expect(query).toContain('FROM public.vw_report_employee_job_history');
  expect(reportViews).toContain('WHERE e.is_deleted = FALSE');
  expect(query).toContain('e.effdate DESC');
  expect(response.headers['cache-control']).toBe('no-store');
});
test('superadmin can run history without assigned rights', async () => {
  auth([],'superadmin');
  pool.query.mockResolvedValueOnce({rows:[]});
  expect((await signed('employee-job-history')).status).toBe(200);
  expect(pool.query).toHaveBeenCalledTimes(2);
});
test('revoked salary access fails on the next report request', async () => {
  auth([reportView,historyRight]);
  pool.query.mockResolvedValueOnce({rows:[{salary:'99999.99'}]});
  expect((await signed('employee-job-history')).status).toBe(200);
  auth([reportView,{...historyRight,can_view_job_history:false}]);
  const response=await signed('employee-job-history');
  expect(response.status).toBe(403);
  expect(JSON.stringify(response.body)).not.toContain('99999.99');
});
test.each(names)('search values for %s are trimmed and parameterized', async name => {
  auth([reportView,historyRight]);
  pool.query.mockResolvedValueOnce({rows:[]});
  const search="x' OR 1=1; --";
  expect((await signed(name).query({search:' '+search+' '})).status).toBe(200);
  const [sql,params]=pool.query.mock.calls.at(-1);
  expect(sql).not.toContain(search);
  expect(params).toEqual([search]);
});
test.each([['a','b'],'x'.repeat(151)])('invalid search parameter %j is rejected', async search => {
  auth([reportView]);
  expect((await signed('product-master-list').query({search})).status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(2);
});
test.each(['missing','constructor','__proto__','top-inventory'])('unsupported report %s returns 404 without data query', async name => {
  auth([reportView]);
  expect((await signed(name)).status).toBe(404);
  expect(pool.query).toHaveBeenCalledTimes(2);
});
test('handles a database error without producing a report', async () => {
  auth([reportView]);
  pool.query.mockRejectedValueOnce(new Error('DB unavailable'));
  const res=await signed('all-employees');
  expect(res.status).toBe(500);
  expect(res.body.rows).toBeUndefined();
});
