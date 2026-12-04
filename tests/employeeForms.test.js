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

const employee = {
  empno: 'EMP11', firstname: 'Ana', lastname: 'Reyes', gender: 'F',
  birthdate: '2000-02-29', hiredate: '2025-01-01'
};
const signed = (method, path = '') => request(app)[method]('/api/employees' + path).set('x-user-id', '1');
let client;
function authenticate(role = 'superadmin', rights = {}) {
  pool.query.mockResolvedValueOnce({ rows: [{ user_id: 1, role }] });
  if (role !== 'superadmin') {
    pool.query.mockResolvedValue({ rows: [{ module_name: 'Human Resources', ...rights }] });
  }
}
function txResult(...results) {
  client.query.mockResolvedValueOnce({}).mockResolvedValueOnce({});
  for (const result of results) client.query.mockResolvedValueOnce(result);
}
beforeEach(() => {
  jest.resetAllMocks();
  client = { query: jest.fn().mockResolvedValue({ rows: [] }), release: jest.fn() };
  pool.connect.mockResolvedValue(client);
});

test.each([
  ['post', '', employee], ['put', '/EMP11', employee], ['get', '/EMP11/edit', {}]
])('requires authentication for %s employee form', async (method, path, body) => {
  const response = await request(app)[method]('/api/employees' + path).send(body);
  expect(response.status).toBe(401);
  expect(pool.query).not.toHaveBeenCalled();
});

test('requires HR create permission for employee creation', async () => {
  authenticate('user', { can_view: true });
  expect((await signed('post').send(employee)).status).toBe(403);
  expect(pool.connect).not.toHaveBeenCalled();
});

test('requires HR edit permission for updates', async () => {
  authenticate('user', { can_view: true, can_create: true });
  expect((await signed('put', '/EMP11').send(employee)).status).toBe(403);
  expect(pool.connect).not.toHaveBeenCalled();
});

test.each([{ can_view: true }, { can_edit: true }])('requires both view and edit for editor data', async rights => {
  authenticate('user', rights);
  expect((await signed('get', '/EMP11/edit')).status).toBe(403);
});

test('returns editor data without salary or history', async () => {
  authenticate();
  pool.query.mockResolvedValueOnce({ rows: [employee] });
  const response = await signed('get', '/EMP11/edit');
  expect(response.status).toBe(200);
  expect(response.body.employee).toEqual(employee);
  expect(pool.query).toHaveBeenLastCalledWith(expect.stringContaining('is_deleted = FALSE'), ['EMP11']);
  expect(pool.query.mock.calls.at(-1)[0]).not.toMatch(/salary|jobhistory/i);
});

test('does not return editor data for missing or deleted employee', async () => {
  authenticate();
  pool.query.mockResolvedValueOnce({ rows: [] });
  expect((await signed('get', '/EMP11/edit')).status).toBe(404);
});

test('rejects invalid employee code in the path', async () => {
  authenticate();
  expect((await signed('get', '/LONGCODE/edit')).status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(1);
});

test.each([
  { empno: '123' },
  { empno: 'E-111' },
  { empno: 12345 },
  { firstname: ' ' },
  { lastname: 'x'.repeat(16) },
  { gender: 'X' },
  { birthdate: '2001-02-29' },
  { birthdate: '2099-01-01' },
  { birthdate: 123 },
  { hiredate: '2025-13-01' },
  { hiredate: '1999-01-01' },
  { hiredate: '2025-01-01T00:00:00Z' },
  { sepdate: '2025-01-02' },
  { is_deleted: true },
  { salary: 25000 }
])('rejects invalid or out-of-scope employee data: %j', async override => {
  authenticate();
  const response = await signed('post').send({ ...employee, ...override });
  expect(response.status).toBe(400);
  expect(response.body.error).toBeTruthy();
  expect(pool.connect).not.toHaveBeenCalled();
});

test('creates an employee with normalized names and scoped audit actor', async () => {
  authenticate();
  txResult({ rows: [employee] });
  const response = await signed('post').send({ ...employee, empno: ' emp11 ', firstname: ' Ana ' });
  expect(response.status).toBe(201);
  expect(response.body.employee).toEqual(employee);
  expect(client.query).toHaveBeenNthCalledWith(1, 'BEGIN');
  expect(client.query).toHaveBeenNthCalledWith(2, expect.stringContaining('set_config'), ['1']);
  expect(client.query).toHaveBeenNthCalledWith(3, expect.stringContaining('INSERT INTO employee'),
    ['EMP11', 'Ana', 'Reyes', 'F', '2000-02-29', '2025-01-01']);
  expect(client.query).toHaveBeenLastCalledWith('COMMIT');
  expect(client.release).toHaveBeenCalled();
});

test('accepts optional gender and dates as null', async () => {
  authenticate();
  txResult({ rows: [{ ...employee, gender: null, birthdate: null, hiredate: null }] });
  const response = await signed('post').send({ empno: 'EMP11', firstname: 'Ana', lastname: 'Reyes' });
  expect(response.status).toBe(201);
  expect(client.query).toHaveBeenNthCalledWith(3, expect.any(String), ['EMP11', 'Ana', 'Reyes', null, null, null]);
});

test('preserves duplicate employee number and rolls back', async () => {
  authenticate();
  client.query.mockResolvedValueOnce({}).mockResolvedValueOnce({}).mockRejectedValueOnce({ code: '23505' });
  expect((await signed('post').send(employee)).status).toBe(409);
  expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
});

test('rejects a changed employee number', async () => {
  authenticate();
  expect((await signed('put', '/EMP11').send({ ...employee, empno: 'EMP12' })).status).toBe(400);
  expect(pool.connect).not.toHaveBeenCalled();
});

test('locks and updates employee and associated login name in one transaction', async () => {
  authenticate();
  txResult({ rows: [{ sepdate: null }] }, { rows: [employee] }, { rows: [] });
  const response = await signed('put', '/EMP11').send(employee);
  expect(response.status).toBe(200);
  expect(response.body.employee).toEqual(employee);
  expect(client.query).toHaveBeenNthCalledWith(3, expect.stringContaining('FOR UPDATE'), ['EMP11']);
  expect(client.query).toHaveBeenNthCalledWith(4, expect.stringContaining('UPDATE employee'),
    ['EMP11', 'Ana', 'Reyes', 'F', '2000-02-29', '2025-01-01']);
  expect(client.query).toHaveBeenNthCalledWith(5, expect.stringContaining('UPDATE users'), ['EMP11', 'Ana Reyes']);
  expect(client.query).toHaveBeenLastCalledWith('COMMIT');
  expect(client.release).toHaveBeenCalled();
});

test('cannot edit an employee deleted or missing at the time of saving', async () => {
  authenticate();
  txResult({ rows: [] });
  expect((await signed('put', '/EMP11').send(employee)).status).toBe(404);
  expect(client.query.mock.calls.some(([sql]) => sql.includes('UPDATE employee'))).toBe(false);
});

test('does not allow hire date after existing separation date', async () => {
  authenticate();
  txResult({ rows: [{ sepdate: '2024-12-31' }] });
  expect((await signed('put', '/EMP11').send(employee)).status).toBe(400);
  expect(client.query.mock.calls.some(([sql]) => sql.includes('UPDATE employee'))).toBe(false);
});

test('allows editing a separated employee when dates are consistent', async () => {
  authenticate();
  txResult({ rows: [{ sepdate: '2025-06-30' }] }, { rows: [employee] }, { rows: [] });
  expect((await signed('put', '/EMP11').send(employee)).status).toBe(200);
});

test('rolls back employee update if associated login name update fails', async () => {
  authenticate();
  txResult({ rows: [{ sepdate: null }] }, { rows: [employee] });
  client.query.mockRejectedValueOnce(new Error('User update failed'));
  expect((await signed('put', '/EMP11').send(employee)).status).toBe(500);
  expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
  expect(client.release).toHaveBeenCalled();
});
