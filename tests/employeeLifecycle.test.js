const request = require('supertest');
const express = require('express');
jest.mock('../config/db', () => ({ pool: { query: jest.fn(), connect: jest.fn() } }));
const { pool } = require('../config/db');
const employeesRoutes = require('../routes/employees');

const app = express();
app.use(express.json());
app.use((req, _res, next) => {
  req.session = req.headers['x-user-id']
    ? { user: { user_id: 1 }, destroy(callback) { callback(null); } }
    : {};
  next();
});
app.use('/api/employees', employeesRoutes);
app.use((err, _req, res, _next) => res.status(500).json({ error: err.message }));

const actor = { user_id: 1, empno: 'EMP01', role: 'superadmin' };
const employee = { empno: 'EMP11', is_deleted: false, hiredate: '2020-01-01', birthdate: '2000-01-01', sepdate: null };
const account = { user_id: 11, role: 'user' };
const signed = (method, path = '') => request(app)[method]('/api/employees' + path).set('x-user-id', '1');

let client;
function authenticate(role = 'superadmin', rights = {}) {
  pool.query.mockResolvedValueOnce({ rows: [{ ...actor, role }] });
  if (role !== 'superadmin') {
    pool.query.mockResolvedValue({ rows: [{ module_name: 'Human Resources', ...rights }] });
  }
}

function lifecycle({ acting = actor, target = employee, linked = account, lockedAccount = linked, result, fail = false } = {}) {
  // Use the actual query structure rather than fragile fixed call positions.
  client.query.mockImplementation(async (sql) => {
    if (sql.includes('FROM users u JOIN employee')) return { rows: acting ? [acting] : [] };
    if (sql.includes('FROM employee WHERE empno = $1 FOR UPDATE')) return { rows: target ? [target] : [] };
    if (sql.includes('FROM users WHERE empno')) return { rows: linked ? [linked] : [] };
    if (sql.includes('FROM users WHERE id')) return { rows: lockedAccount ? [lockedAccount] : [] };
    if (sql.includes('UPDATE employee')) return { rows: [result || target] };
    if (fail && sql.includes('UPDATE password_resets')) throw new Error('Token revocation failed');
    return { rows: [] };
  });
}
beforeEach(() => {
  jest.resetAllMocks();
  client = { query: jest.fn().mockResolvedValue({ rows: [] }), release: jest.fn() };
  pool.connect.mockResolvedValue(client);
});
const employeeWrites = () => client.query.mock.calls.filter(([sql]) => sql.includes('UPDATE employee'));

test.each([
  ['delete', '/EMP11', {}],
  ['patch', '/EMP11/restore', {}],
  ['patch', '/EMP11/separation', { sepdate: '2024-01-01' }],
])('requires authentication for %s employee lifecycle', async (method, path, body) => {
  expect((await request(app)[method]('/api/employees' + path).send(body)).status).toBe(401);
  expect(pool.connect).not.toHaveBeenCalled();
});

test.each([
  ['delete', '/EMP11', { can_edit: true }],
  ['patch', '/EMP11/restore', { can_edit: true }],
  ['patch', '/EMP11/separation', { can_delete: true }]
])('requires the correct action permission for %s %s', async (method, path, rights) => {
  authenticate('user', { can_view: true, ...rights });
  expect((await signed(method, path).send({ sepdate: '2024-01-01' })).status).toBe(403);
  expect(pool.connect).not.toHaveBeenCalled();
});

test('deleted listing requires view and delete permissions', async () => {
  authenticate('user', { can_view: true });
  expect((await signed('get', '?status=deleted')).status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(3);
});

test('deleted list returns deleted employees to superadmins', async () => {
  authenticate();
  const deleted = { ...employee, is_deleted: true, status: 'deleted' };
  pool.query.mockResolvedValueOnce({ rows: [deleted] });
  const response = await signed('get', '?status=DELETED');
  expect(response.status).toBe(200);
  expect(response.body.employees).toEqual([deleted]);
  expect(pool.query).toHaveBeenLastCalledWith(expect.stringContaining('e.is_deleted = TRUE'), ['', '', '', 'deleted', '']);
});

test('validates the employee number before opening a transaction', async () => {
  authenticate();
  expect((await signed('delete', '/bad')).status).toBe(400);
  expect(pool.connect).not.toHaveBeenCalled();
});

test('soft deletion adds audit metadata, preserves record, revokes sessions and reset tokens', async () => {
  authenticate();
  const deleted = { ...employee, is_deleted: true, deleted_by: 1 };
  lifecycle({ result: deleted });
  const response = await signed('delete', '/EMP11');
  expect(response.status).toBe(200);
  expect(response.body.employee).toEqual(deleted);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('pg_advisory_xact_lock'));
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('set_config'), ['1']);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('is_deleted = TRUE, deleted_at = NOW(), deleted_by = $2'), ['EMP11', 1]);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('DELETE FROM user_sessions'), ['11']);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('UPDATE password_resets'), [11]);
  expect(client.query).toHaveBeenLastCalledWith('COMMIT');
  expect(client.query.mock.calls.some(([sql]) => sql.includes('DELETE FROM employee') || sql.includes('UPDATE users'))).toBe(false);
});

test('soft deletes an employee with no linked account', async () => {
  authenticate();
  lifecycle({ linked: null, result: { ...employee, is_deleted: true } });
  expect((await signed('delete', '/EMP11')).status).toBe(200);
  expect(client.query.mock.calls.some(([sql]) => sql.includes('DELETE FROM user_sessions'))).toBe(false);
});

test('restore clears deletion metadata but preserves separation date and account status', async () => {
  authenticate();
  lifecycle({ target: { ...employee, is_deleted: true, sepdate: '2024-01-01' }, result: { ...employee, sepdate: '2024-01-01' } });
  const response = await signed('patch', '/EMP11/restore');
  expect(response.status).toBe(200);
  expect(response.body.employee.sepdate).toBe('2024-01-01');
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('is_deleted = FALSE, deleted_at = NULL, deleted_by = NULL'), ['EMP11']);
  expect(client.query.mock.calls.some(([sql]) => sql.includes('UPDATE users'))).toBe(false);
});

test.each([
  ['delete', employee, 200],
  ['delete', { ...employee, is_deleted: true }, 404],
  ['restore', employee, 404],
  ['restore', null, 404]
])('checks correct existing record state for %s', async (action, target, status) => {
  authenticate();
  lifecycle({ target });
  const res = action === 'restore' ? await signed('patch', '/EMP11/restore') : await signed('delete','/EMP11');
  expect(res.status).toBe(status);
  if (status !== 200) expect(employeeWrites()).toHaveLength(0);
});

test('rejects deleting your own employee record', async () => {
  authenticate();
  lifecycle({ target: { ...employee, empno: actor.empno } });
  expect((await signed('delete', '/EMP01')).status).toBe(409);
  expect(employeeWrites()).toHaveLength(0);
});

test('rejects separating your own employee record', async () => {
  authenticate();
  lifecycle({ target: { ...employee, empno: actor.empno } });
  expect((await signed('patch', '/EMP01/separation').send({ sepdate: '2024-01-01' })).status).toBe(409);
  expect(employeeWrites()).toHaveLength(0);
});

test.each(['admin', 'superadmin'])('protects employee linked to %s account', async role => {
  authenticate('user', { can_view: true, can_delete: true });
  lifecycle({ acting: { ...actor, role: 'user' }, linked: { ...account, role } });
  expect((await signed('delete', '/EMP11')).status).toBe(403);
  expect(employeeWrites()).toHaveLength(0);
});

test('rechecks protection after locking linked account', async () => {
  authenticate('user', { can_delete: true });
  lifecycle({ acting: { ...actor, role: 'user' }, lockedAccount: { ...account, role: 'admin' } });
  expect((await signed('delete', '/EMP11')).status).toBe(403);
  expect(employeeWrites()).toHaveLength(0);
});

test('allows another superadmin to manage administrator employment status', async () => {
  authenticate();
  lifecycle({ linked: { ...account, role: 'superadmin' } });
  expect((await signed('delete', '/EMP11')).status).toBe(200);
});

test('revalidates actor after acquiring lifecycle lock', async () => {
  authenticate();
  lifecycle({ acting: null });
  expect((await signed('delete', '/EMP11')).status).toBe(401);
  expect(employeeWrites()).toHaveLength(0);
});

test.each([
  {}, { sepdate: '' }, { sepdate: '2024-02-30' }, { sepdate: '2099-01-01' },
  { sepdate: 20240101 }, { sepdate: null, is_deleted: true }
])('rejects invalid separation input %j', async body => {
  authenticate();
  expect((await signed('patch', '/EMP11/separation').send(body)).status).toBe(400);
  expect(pool.connect).not.toHaveBeenCalled();
});

test('rejects separation date before hire date', async () => {
  authenticate();
  lifecycle();
  expect((await signed('patch', '/EMP11/separation').send({ sepdate: '2019-12-31' })).status).toBe(400);
  expect(employeeWrites()).toHaveLength(0);
});

test('separates employee, invalidating account access and tokens', async () => {
  authenticate();
  lifecycle({ result: { ...employee, sepdate: '2024-01-01' } });
  const response = await signed('patch', '/EMP11/separation').send({ sepdate: '2024-01-01' });
  expect(response.status).toBe(200);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('SET sepdate = $2'), ['EMP11', '2024-01-01']);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('DELETE FROM user_sessions'), ['11']);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('UPDATE password_resets'), [11]);
});

test('clears separation date without changing the linked account status', async () => {
  authenticate();
  lifecycle({ target: { ...employee, sepdate: '2024-01-01' } });
  expect((await signed('patch', '/EMP11/separation').send({ sepdate: null })).status).toBe(200);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('SET sepdate = $2'), ['EMP11', null]);
  expect(client.query.mock.calls.some(([sql]) => sql.includes('UPDATE users'))).toBe(false);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('DELETE FROM user_sessions'), ['11']);
  expect(client.query).toHaveBeenCalledWith(expect.stringContaining('UPDATE password_resets'), [11]);
});

test('rejects a clear request for an employee who is not separated', async () => {
  authenticate();
  lifecycle();
  expect((await signed('patch', '/EMP11/separation').send({ sepdate: null })).status).toBe(409);
  expect(employeeWrites()).toHaveLength(0);
});

test('rolls back if token revocation fails', async () => {
  authenticate();
  lifecycle({ fail: true });
  expect((await signed('delete', '/EMP11')).status).toBe(500);
  expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
  expect(client.release).toHaveBeenCalled();
});
