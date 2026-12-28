const request = require('supertest');
const express = require('express');
jest.mock('../config/db', () => ({ pool: { query: jest.fn(), connect: jest.fn() } }));
const { pool } = require('../config/db');
const jobHistoryRoutes = require('../routes/jobHistory');
const app = express();
app.use(express.json());
app.use((req, _res, next) => {
  req.session = req.headers['x-user-id']
    ? { user: { user_id: 1 }, destroy(callback) { callback(null); } }
    : {};
  next();
});
app.use('/api/employees/:empno/job-history', jobHistoryRoutes);
app.use((err, _req, res, _next) => res.status(500).json({ error: err.message }));

const employee = { empno: 'EMP11', birthdate: '2000-01-01', hiredate: '2020-01-01', sepdate: null };
const record = { jobcode: 'DEV1', deptcode: 'IT', effdate: '2024-01-01', salary: '25000.00' };
const signed = (method, suffix = '', empno = 'EMP11') =>
  request(app)[method]('/api/employees/' + empno + '/job-history' + suffix).set('x-user-id', '1');
let client;
function auth(role = 'superadmin', rights = {}) {
  pool.query.mockResolvedValueOnce({ rows: [{ user_id: 1, role }] });
  if (role !== 'superadmin') pool.query.mockResolvedValueOnce({ rows: [{ module_name: 'Human Resources', ...rights }] });
}
function transaction({ target = employee, existing = true, duplicate = false, result = { empno: employee.empno, ...record }, error = null } = {}) {
  client.query.mockImplementation(async sql => {
    if (sql.includes('SELECT EXISTS (SELECT 1 FROM public.job')) return { rows: [{ job_active: true, department_active: true }] };
    if (sql.includes('FROM employee WHERE')) return { rows: target ? [target] : [] };
    if (sql.includes('SELECT 1 FROM jobhistory')) {
      if (sql.includes('AND jobcode = $2')) return { rows: existing ? [{ exists: true }] : [] };
      return { rows: duplicate ? [{ exists: true }] : [] };
    }
    if (/INSERT INTO jobhistory|UPDATE jobhistory|DELETE FROM jobhistory/.test(sql)) {
      if (error) throw error;
      return { rows: result ? [result] : [] };
    }
    return { rows: [] };
  });
}
beforeEach(() => {
  jest.resetAllMocks();
  client = { query: jest.fn().mockResolvedValue({ rows: [] }), release: jest.fn() };
  pool.connect.mockResolvedValue(client);
});
const writes = () => client.query.mock.calls.filter(([sql]) => /INSERT INTO jobhistory|UPDATE jobhistory|DELETE FROM jobhistory/.test(sql));

test.each([
  ['get', ''], ['post', ''], ['put', '/DEV1/2024-01-01'], ['delete', '/DEV1/2024-01-01']
])('requires authentication for job history %s', async (method, url) => {
  expect((await request(app)[method]('/api/employees/EMP11/job-history' + url).send(record)).status).toBe(401);
  expect(pool.query).not.toHaveBeenCalled();
});

test.each([
  ['user', 'get', ''], ['admin', 'get', ''], ['admin', 'post', ''],
  ['admin', 'put', '/DEV1/2024-01-01'], ['admin', 'delete', '/DEV1/2024-01-01']
])('denies %s job history %s without dedicated right', async (role, method, url) => {
  auth(role, { can_view: true, can_create: true, can_edit: true, can_delete: true });
  expect((await signed(method, url).send(record)).status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
  expect(pool.connect).not.toHaveBeenCalled();
});

test('lists effective-dated history with job, department, and salary for superadmin', async () => {
  auth();
  pool.query.mockResolvedValueOnce({ rows: [employee] }).mockResolvedValueOnce({ rows: [{ ...record, empno: 'EMP11' }] });
  const res = await signed('get');
  expect(res.status).toBe(200);
  expect(res.body.history).toEqual([{ ...record, empno: 'EMP11' }]);
  const [sql, params] = pool.query.mock.calls.at(-1);
  expect(sql).toContain('ORDER BY h.effdate DESC');
  expect(sql).toContain('h.salary::text AS salary');
  expect(params).toEqual(['EMP11', false]);
});

test('does not list history for a deleted or nonexistent employee', async () => {
  auth();
  pool.query.mockResolvedValueOnce({ rows: [] });
  expect((await signed('get')).status).toBe(404);
  expect(pool.query).toHaveBeenLastCalledWith(expect.stringContaining('is_deleted = FALSE'), ['EMP11']);
});

test('rejects invalid employee number', async () => {
  auth();
  expect((await signed('get', '', 'BAD')).status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(1);
});

test.each([
  { jobcode: '' }, { jobcode: 'TOOLONG' }, { deptcode: 'LONG' }, { deptcode: '' },
  { effdate: '2023-02-29' }, { effdate: '2024-01-01T00:00:00Z' },
  { salary: '-1' }, { salary: '100000000' }, { salary: '100.123' },
  { salary: '' }, { salary: null }, { salary: ['1.20'] }, { salary: '1e5' },
  { empno: 'EMP12' }
])('rejects invalid job history input %j', async override => {
  auth();
  expect((await signed('post').send({ ...record, ...override })).status).toBe(400);
  expect(pool.connect).not.toHaveBeenCalled();
});

test('rejects invalid original history key', async () => {
  auth();
  expect((await signed('put', '/TOOLONG/2024-01-01').send(record)).status).toBe(400);
  expect(pool.connect).not.toHaveBeenCalled();
});

test('accepts zero salary, locks employee, and records audit actor', async () => {
  auth();
  transaction({ result: { ...record, empno: 'EMP11', salary: '0.00' } });
  const res = await signed('post').send({ ...record, salary: 0 });
  expect(res.status).toBe(201);
  expect(res.body.history.salary).toBe('0.00');
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('set_config'), ['1']);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('FOR UPDATE'), ['EMP11']);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO jobhistory'),
    ['EMP11', 'DEV1', 'IT', '2024-01-01', '0']);
  expect(client.query).toHaveBeenLastCalledWith('COMMIT');
  expect(client.release).toHaveBeenCalled();
});

test('creates a planned future assignment when employee is not separated', async () => {
  auth();
  transaction({ result: { ...record, effdate: '2099-01-01' } });
  expect((await signed('post').send({ ...record, effdate: '2099-01-01' })).status).toBe(201);
});

test('rejects a new assignment on an occupied effective date even with another job', async () => {
  auth();
  transaction({ duplicate: true });
  expect((await signed('post').send(record)).status).toBe(409);
  expect(writes()).toHaveLength(0);
});

test.each([
  { target: employee, effdate: '2019-12-31' },
  { target: { ...employee, sepdate: '2023-12-31' }, effdate: '2024-01-01' }
])('validates effective date against employment dates', async ({target, effdate}) => {
  auth();
  transaction({ target });
  expect((await signed('post').send({ ...record, effdate })).status).toBe(400);
  expect(writes()).toHaveLength(0);
});

test('rejects creation for a deleted or missing employee', async () => {
  auth();
  transaction({ target: null });
  expect((await signed('post').send(record)).status).toBe(404);
  expect(writes()).toHaveLength(0);
});

test('returns a user-friendly foreign key error and rolls back', async () => {
  auth();
  transaction({ error: { code: '23503' } });
  expect((await signed('post').send(record)).status).toBe(400);
  expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
});

test('returns conflict on database duplicate and rolls back', async () => {
  auth();
  transaction({ error: { code: '23505' } });
  expect((await signed('post').send(record)).status).toBe(409);
  expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
});

test('edits a job history record using its original composite key', async () => {
  auth();
  const updated = { ...record, jobcode: 'LEAD', deptcode: 'HR', effdate: '2024-06-01', salary: '30000.50' };
  transaction({ result: { empno: 'EMP11', ...updated } });
  const res = await signed('put', '/DEV1/2024-01-01').send(updated);
  expect(res.status).toBe(200);
  expect(res.body.history).toEqual({ empno: 'EMP11', ...updated });
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('UPDATE jobhistory'),
    ['EMP11', 'DEV1', '2024-01-01', 'LEAD', 'HR', '2024-06-01', '30000.50']);
});

test('rejects editing a record that does not exist', async () => {
  auth();
  transaction({ existing: false });
  expect((await signed('put', '/DEV1/2024-01-01').send(record)).status).toBe(404);
  expect(writes()).toHaveLength(0);
});

test('rejects moving an event to another occupied date', async () => {
  auth();
  transaction({ duplicate: true });
  expect((await signed('put', '/DEV1/2024-01-01').send({ ...record, effdate: '2024-02-01' })).status).toBe(409);
  expect(writes()).toHaveLength(0);
});

test('deletes only the selected event while preserving employee record', async () => {
  auth();
  transaction();
  expect((await signed('delete', '/DEV1/2024-01-01')).status).toBe(200);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('UPDATE jobhistory'),
    ['EMP11', 'DEV1', '2024-01-01', 1]);
  expect(client.query.mock.calls.some(([sql]) => sql.includes('DELETE FROM employee'))).toBe(false);
  expect(client.query).toHaveBeenLastCalledWith('COMMIT');
});

test('returns 404 when deleting a nonexistent history record', async () => {
  auth();
  transaction({ result: null });
  expect((await signed('delete', '/DEV1/2024-01-01')).status).toBe(404);
});

test('does not delete history belonging to a deleted employee', async () => {
  auth();
  transaction({ target: null });
  expect((await signed('delete', '/DEV1/2024-01-01')).status).toBe(404);
  expect(writes()).toHaveLength(0);
});

const fullHistoryRights = { can_view: true, can_view_job_history: true, can_create: true, can_edit: true, can_delete: true };
test.each(['user', 'admin'])('allows %s to view history only with the explicit right', async role => {
  auth(role, { can_view: true, can_view_job_history: true });
  pool.query.mockResolvedValueOnce({ rows: [employee] }).mockResolvedValueOnce({ rows: [record] });
  const response = await signed('get');
  expect(response.status).toBe(200);
  expect(response.body.history[0].salary).toBe('25000.00');
  expect(response.headers['cache-control']).toBe('no-store');
  expect(pool.query).toHaveBeenCalledTimes(4);
});

test.each([
  ['get', ''], ['post', ''], ['put', '/DEV1/2024-01-01'], ['delete', '/DEV1/2024-01-01']
])('denies %s when HR view is revoked despite other rights', async (method, suffix) => {
  auth('admin', { ...fullHistoryRights, can_view: false });
  const response = await signed(method, suffix).send(record);
  expect(response.status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
  expect(pool.connect).not.toHaveBeenCalled();
});

test.each([
  ['post', '', 'can_create', 201],
  ['put', '/DEV1/2024-01-01', 'can_edit', 200],
  ['delete', '/DEV1/2024-01-01', 'can_delete', 200],
])('checks the independent %s permission before returning salary-bearing writes', async (method, suffix, action, status) => {
  auth('user', { ...fullHistoryRights, [action]: false });
  expect((await signed(method, suffix).send(record)).status).toBe(403);
  expect(pool.connect).not.toHaveBeenCalled();
  auth('user', { can_view: true, can_view_job_history: true, [action]: true });
  transaction();
  const response = await signed(method, suffix).send(record);
  expect(response.status).toBe(status);
  expect(response.headers['cache-control']).toBe('no-store');
  expect(response.body.history.salary).toBe(record.salary);
  expect(writes()).toHaveLength(1);
});

test('revocation is enforced on the next request even in the same session', async () => {
  auth('admin', fullHistoryRights);
  pool.query.mockResolvedValueOnce({ rows: [employee] }).mockResolvedValueOnce({ rows: [record] });
  expect((await signed('get')).status).toBe(200);
  auth('admin', { ...fullHistoryRights, can_view_job_history: false });
  const response = await signed('get');
  expect(response.status).toBe(403);
  expect(response.body.history).toBeUndefined();
  expect(pool.query).toHaveBeenCalledTimes(6);
});

test('a history right on any non-HR module cannot authorize salary access', async () => {
  pool.query.mockResolvedValueOnce({ rows: [{ user_id: 1, role: 'admin' }] })
    .mockResolvedValueOnce({ rows: [
      { module_name: 'Sales', ...fullHistoryRights },
      { module_name: 'Human Resources', can_view: true }
    ] });
  expect((await signed('get')).status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
});



test('lists deleted history only for users with the HR delete right', async () => {
  auth('admin', { can_view: true, can_view_job_history: true, can_delete: true });
  pool.query.mockResolvedValueOnce({ rows: [employee] }).mockResolvedValueOnce({ rows: [{ ...record, is_deleted: true }] });
  const res = await signed('get', '?status=deleted');
  expect(res.status).toBe(200);
  expect(res.body.history[0].is_deleted).toBe(true);
  expect(pool.query).toHaveBeenLastCalledWith(expect.stringContaining('h.is_deleted = $2'), ['EMP11', true]);
});

test('denies deleted history listing when HR delete right is missing', async () => {
  auth('admin', { can_view: true, can_view_job_history: true, can_delete: false });
  expect((await signed('get', '?status=deleted')).status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
});

test('restores a deleted job history assignment when its parents are active', async () => {
  auth();
  transaction({ result: { empno: 'EMP11', ...record, is_deleted: false } });
  client.query.mockImplementation(async sql => {
    if (sql === 'BEGIN' || sql === 'COMMIT') return { rows: [] };
    if (sql.includes('set_config')) return { rows: [] };
    if (sql.includes('FROM employee WHERE')) return { rows: [employee] };
    if (sql.includes('SELECT jobcode, deptcode FROM jobhistory')) return { rows: [{ jobcode: 'DEV1', deptcode: 'IT' }] };
    if (sql.includes('SELECT EXISTS (SELECT 1 FROM public.job')) return { rows: [{ job_active: true, department_active: true }] };
    if (sql.includes('UPDATE jobhistory')) return { rows: [{ empno: 'EMP11', ...record, is_deleted: false }] };
    return { rows: [] };
  });
  const res = await signed('patch', '/DEV1/2024-01-01/restore');
  expect(res.status).toBe(200);
  expect(res.body.history.is_deleted).toBe(false);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('SET is_deleted = FALSE'),
    ['EMP11', 'DEV1', '2024-01-01']);
});

test('does not restore a job history assignment when its parent job or department is deleted', async () => {
  auth();
  client.query.mockImplementation(async sql => {
    if (sql === 'BEGIN' || sql === 'COMMIT') return { rows: [] };
    if (sql.includes('set_config')) return { rows: [] };
    if (sql.includes('FROM employee WHERE')) return { rows: [employee] };
    if (sql.includes('SELECT jobcode, deptcode FROM jobhistory')) return { rows: [{ jobcode: 'DEV1', deptcode: 'IT' }] };
    if (sql.includes('SELECT EXISTS (SELECT 1 FROM public.job')) return { rows: [{ job_active: false, department_active: true }] };
    return { rows: [] };
  });
  const res = await signed('patch', '/DEV1/2024-01-01/restore');
  expect(res.status).toBe(409);
  expect(writes()).toHaveLength(0);
});
