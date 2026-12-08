const request = require('supertest');
const express = require('express');
jest.mock('../config/db', () => ({ pool: { query: jest.fn() } }));
const { pool } = require('../config/db');
const { safeSnapshot } = require('../services/auditLogService');
const app = express();
app.use((req, _res, next) => {
  req.session = req.headers['x-user-id'] ? { user: { user_id: 1, role: 'superadmin' }, destroy(cb) { cb(null); } } : {};
  next();
});
app.use('/api/audit-logs', require('../routes/auditLogs'));
const base = '/api/audit-logs';
const signed = (method = 'get', suffix = '') => request(app)[method](base + suffix).set('x-user-id', '1');
const modern = ['id','table_name','record_id','action','changed_by','db_user','old_data','new_data','changed_at'];
const legacy = ['audit_id','table_name','record_key','action','action_by','old_values','new_values','action_at'];
const entry = { id:'9223372036854775807', table_name:'sales', record_id:'00000001', action:'UPDATE', event:'Soft delete', changed_by:'1', actor_name:'Elias', changed_at:'2026-12-05T00:00:00Z' };
function auth(role = 'superadmin') { pool.query.mockResolvedValueOnce({rows:[{user_id:1,role,empno:'EMP01'}]}); }
function schema(fields = modern) { pool.query.mockResolvedValueOnce({rows:fields.map(column_name=>({column_name}))}); }
function rows(values) { pool.query.mockResolvedValueOnce({rows:values}); }
beforeEach(()=>jest.resetAllMocks());
test.each(['','/1'])('requires authentication on %s',async suffix=>{
  expect((await request(app).get(base+suffix)).status).toBe(401);expect(pool.query).not.toHaveBeenCalled();
});
test.each([['admin',''],['user',''],['admin','/1'],['user','/1']])('denies %s from %s even if stale session role claims superadmin',async(role,suffix)=>{
  auth(role);const res=await signed('get',suffix);expect(res.status).toBe(403);expect(pool.query).toHaveBeenCalledTimes(1);
});
test('rejects a revoked/blocked account before any audit read',async()=>{
  rows([]); expect((await signed()).status).toBe(401);expect(pool.query).toHaveBeenCalledTimes(1);
});
test('paginates metadata newest first without returning snapshots, no caching',async()=>{
  auth();schema();rows(Array.from({length:26},(_,i)=>({...entry,id:String(100-i)})));
  const res=await signed();expect(res.status).toBe(200);expect(res.headers['cache-control']).toBe('no-store');
  expect(res.body).toMatchObject({page:1,limit:25,has_more:true});expect(res.body.logs).toHaveLength(25);
  const [sql,args]=pool.query.mock.calls.at(-1);
  expect(sql).toContain('ORDER BY a.changed_at DESC NULLS LAST, a.id DESC');
  expect(sql).toContain('FROM public.fn_query_audit_logs');
  expect(sql).not.toContain('AS old_data');expect(sql).not.toContain('AS new_data');
  expect(args.slice(1)).toEqual(['','',[],null,null,26,0]);
});
test('parameterizes search, action, table, inclusive Philippine dates and offset',async()=>{
  auth();schema();rows([entry]);
  const search="x' OR 1=1 --";
  const res=await signed().query({search:' '+search+' ',table:'sales',action:'UPDATE',from:'2026-12-01',to:'2026-12-05',page:'2',limit:'10'});
  expect(res.status).toBe(200);expect(res.body).toMatchObject({page:2,limit:10,has_more:false});
  const [sql,args]=pool.query.mock.calls.at(-1);
  expect(sql).not.toContain(search);expect(args.slice(1)).toEqual([search,'sales',['UPDATE','EDIT','RESTORE'],'2026-12-01','2026-12-05',11,10]);
  expect(sql).toContain("AT TIME ZONE 'Asia/Manila'");expect(sql).toContain('$6::date + 1');
  expect(sql).toContain('LEFT JOIN users u ON u.id = a.changed_by');
});
test('supports original HopeDB column names and legacy add/edit/restore labels',async()=>{
  auth();schema(legacy);rows([entry]);
  expect((await signed().query({action:'INSERT'})).status).toBe(200);
  const [sql,args]=pool.query.mock.calls.at(-1);
  expect(sql).not.toContain('fn_query_audit_logs');
  expect(sql).toContain('a.audit_id::text AS id');expect(sql).toContain('a.record_key');
  expect(sql).toContain('a.action_at AS changed_at');expect(sql).toContain('a.action_by');
  expect(sql).toContain('a.old_values');expect(sql).toContain('a.new_values');expect(sql).not.toContain('a.changed_by');
  expect(args[3]).toEqual(['INSERT','ADD']);
});
test('supports legacy table with columns aligned by migration 011',async()=>{
  auth();schema([...legacy,...modern.filter(c=>c!=='id')]);rows([entry]);
  expect((await signed()).status).toBe(200);
  const sql=pool.query.mock.calls.at(-1)[0];
  expect(sql).toContain('COALESCE(a.record_id, a.record_key)');
  expect(sql).toContain('COALESCE(a.old_data, a.old_values)');
  expect(sql).toContain('COALESCE(a.changed_at, a.action_at)');
});
test('loads detail by exact bigint ID, hides credentials and unknown keys',async()=>{
  auth();schema();rows([{...entry,table_name:'users',old_data:{email:'old@example.com',password_hash:'secret',token_hash:'s',session:'secret',id:'9223372036854775807'},new_data:{email:'new@example.com',password:'secret',nested:{token:'secret'},role:'admin',status:'active',full_name:{bad:'secret'}}}]);
  const res=await signed('get','/'+entry.id);
  expect(res.status).toBe(200);expect(res.body.log.old_data).toEqual({id:entry.id,email:'old@example.com'});
  expect(res.body.log.new_data).toEqual({email:'new@example.com',role:'admin',status:'active'});
  expect(JSON.stringify(res.body)).not.toContain('secret');expect(res.headers['cache-control']).toBe('no-store');
  const [sql,args]=pool.query.mock.calls.at(-1);
  expect(args[1]).toBe(entry.id);expect(sql).toContain('WHERE a.id = $2::bigint');
  expect(sql).toContain("jsonb_typeof(value) = 'number'");
});
test('preserves recognized business fields and null snapshots',()=>{
  expect(safeSnapshot('salesdetail',{transno:'00000001',prodcode:'P00001',quantity:'2.00',unitprice:'12.50',is_deleted:true,stamp:'DELETE',secret:'no'}))
    .toEqual({transno:'00000001',prodcode:'P00001',quantity:'2.00',unitprice:'12.50',is_deleted:true,stamp:'DELETE'});
  expect(safeSnapshot('users',null)).toBeNull();
  expect(safeSnapshot('password_resets',{token_hash:'secret',id:1})).toEqual({});
  expect(safeSnapshot('user_sessions',{sid:'secret',sess:{user:1}})).toEqual({});
  expect(safeSnapshot('__proto__',{password:'x'})).toEqual({});
  expect(safeSnapshot('users',['secret'])).toEqual({});
});
test('record identifiers use known table allowlist, never unknown token tables',async()=>{
  auth();schema();rows([]);
  expect((await signed()).status).toBe(200);
  const [sql,args]=pool.query.mock.calls.at(-1);
  expect(sql).toContain('CASE WHEN a.table_name = ANY($1::text[]) THEN a.record_id END');
  expect(args[0]).toContain('sales');expect(args[0]).not.toContain('password_resets');expect(args[0]).not.toContain('user_sessions');
});
test.each([
  {search:'x'.repeat(151)}, {search:['a','b']}, {table:'sales;DROP TABLE'}, {table:['sales','users']},
  {action:'RESTORE'}, {action:['INSERT','DELETE']}, {from:'2026-02-29'}, {to:'2026-12-01T00:00:00Z'},
  {from:'2026-12-05',to:'2026-12-01'}, {page:'0'}, {page:'10001'}, {page:'1.5'}, {limit:'101'}, {limit:['20','25']}
])('rejects invalid filter %j before schema query',async params=>{
  auth(); const res=await signed().query(params);expect(res.status).toBe(400);expect(pool.query).toHaveBeenCalledTimes(1);
});
test.each(['0','-1','1.5','abc','9223372036854775808','0001'])('rejects invalid id %s',async id=>{
  auth();expect((await signed('get','/'+id)).status).toBe(400);expect(pool.query).toHaveBeenCalledTimes(1);
});
test('returns 404 when requested entry is absent',async()=>{
  auth();schema();rows([]);expect((await signed('get','/1')).status).toBe(404);
});
test.each(['post','put','patch','delete'])('rejects writes even by superadmin: %s',async method=>{
  auth();expect((await signed(method,'/1')).status).toBe(404);expect(pool.query).toHaveBeenCalledTimes(1);
});
test('database failures do not reveal database internals',async()=>{
  auth();schema();pool.query.mockRejectedValueOnce(Object.assign(new Error('secret SQL'),{code:'XX000'}));
  const spy=jest.spyOn(console,'error').mockImplementation(()=>{});
  try { const res=await signed();expect(res.status).toBe(500);expect(res.body.error).toBe('Unable to load audit logs.'); }
  finally { spy.mockRestore(); }
});
