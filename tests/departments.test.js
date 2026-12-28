const request = require('supertest');
const express = require('express');

jest.mock('../config/db', () => ({
  pool: { query: jest.fn(), connect: jest.fn() },
}));

const { pool } = require('../config/db');
const departments = require('../routes/departments');
const app = express();
app.use(express.json());
app.use((req, _res, next) => {
  req.session = req.headers['x-user-id']
    ? { user: { user_id: 1 }, destroy(callback) { callback(null); } } : {};
  next();
});
app.use('/api/departments', departments);
app.use((err, _req, res, _next) => res.status(500).json({ error: err.message }));

const department = { deptcode: 'IT', deptname: 'Information Tech' };
let client;
const superadmin = () => pool.query.mockResolvedValueOnce({ rows: [{ user_id: 1, role: 'superadmin' }] });
const userRights = overrides => pool.query
  .mockResolvedValueOnce({ rows: [{ user_id: 1, role: 'user' }] })
  .mockResolvedValueOnce({ rows: [{ module_name: 'Human Resources', ...overrides }] });
const authenticated = (method, url = '') => request(app)[method]('/api/departments' + url).set('x-user-id', '1');

beforeEach(() => {
  jest.resetAllMocks();
  client = { query: jest.fn().mockResolvedValue({ rows: [] }), release: jest.fn() };
  pool.connect.mockResolvedValue(client);
});

test('requires authentication', async () => {
  const res = await request(app).get('/api/departments');
  expect(res.status).toBe(401);
  expect(pool.query).not.toHaveBeenCalled();
});

test('requires HR view permission', async () => {
  userRights({ can_view: false });
  expect((await authenticated('get')).status).toBe(403);
});

test('lists departments with parameterized search', async () => {
  userRights({ can_view: true });
  pool.query.mockResolvedValueOnce({ rows: [department] });
  const res = await authenticated('get', '?search=IT');
  expect(res.status).toBe(200);
  expect(res.body.departments).toEqual([department]);
  expect(pool.query).toHaveBeenLastCalledWith(expect.stringContaining('FROM department'), ['IT', false]);
});

test('rejects invalid search length', async () => {
  superadmin();
  expect((await authenticated('get', '?search=' + 'a'.repeat(21))).status).toBe(400);
});

test.each([
  ['post', '', { can_view: true }, { deptcode: 'IT', deptname: 'IT' }],
  ['put', '/IT', { can_view: true }, { deptname: 'New name' }],
  ['delete', '/IT', { can_view: true }, {}],
])('denies %s without its own right', async (method, url, rights, body) => {
  userRights(rights);
  const res = await authenticated(method, url).send(body);
  expect(res.status).toBe(403);
  expect(pool.connect).not.toHaveBeenCalled();
});

test.each([
  { deptcode: 'LONG', deptname: 'IT' },
  { deptcode: 'IT', deptname: ' ' },
  { deptcode: 'IT', deptname: 'a'.repeat(21) },
  { deptcode: 1, deptname: 'IT' },
])('rejects invalid create data: %j', async body => {
  superadmin();
  expect((await authenticated('post').send(body)).status).toBe(400);
  expect(pool.connect).not.toHaveBeenCalled();
});

test('creates a department and scopes the audit actor', async () => {
  superadmin();
  client.query.mockResolvedValueOnce({}).mockResolvedValueOnce({}).mockResolvedValueOnce({ rows: [department] });
  const res = await authenticated('post').send({ deptcode: ' it ', deptname: ' Information Tech ' });
  expect(res.status).toBe(201);
  expect(res.body.department).toEqual(department);
  expect(client.query).toHaveBeenNthCalledWith(1, 'BEGIN');
  expect(client.query).toHaveBeenNthCalledWith(2, expect.stringContaining('set_config'), ['1']);
  expect(client.query).toHaveBeenNthCalledWith(3, expect.stringContaining('INSERT INTO department'), ['IT', 'Information Tech']);
  expect(client.query).toHaveBeenLastCalledWith('COMMIT');
  expect(client.release).toHaveBeenCalled();
});

test('returns conflict and rolls back a duplicate department', async () => {
  superadmin();
  client.query.mockResolvedValueOnce({}).mockResolvedValueOnce({}).mockRejectedValueOnce({ code: '23505' });
  expect((await authenticated('post').send(department)).status).toBe(409);
  expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
  expect(client.release).toHaveBeenCalled();
});

test('updates the name but not the code', async () => {
  superadmin();
  client.query.mockResolvedValueOnce({}).mockResolvedValueOnce({}).mockResolvedValueOnce({ rows: [department] });
  const res = await authenticated('put', '/IT').send(department);
  expect(res.status).toBe(200);
  expect(client.query).toHaveBeenNthCalledWith(3, expect.stringContaining('UPDATE department'), ['IT', 'Information Tech']);
});

test('rejects a department code change', async () => {
  superadmin();
  expect((await authenticated('put', '/IT').send({ deptcode: 'HR', deptname: 'HR' })).status).toBe(400);
  expect(pool.connect).not.toHaveBeenCalled();
});

test('returns 404 for a missing department when editing', async () => {
  superadmin();
  expect((await authenticated('put', '/IT').send({ deptname: 'IT' })).status).toBe(404);
});

test('deletes an unused department', async () => {
  superadmin();
  client.query.mockResolvedValueOnce({}).mockResolvedValueOnce({}).mockResolvedValueOnce({ rows: [department] });
  expect((await authenticated('delete', '/IT')).status).toBe(200);
  expect(client.query).toHaveBeenNthCalledWith(3, expect.stringContaining('UPDATE department'), ['IT', 1]);
});

test('blocks deletion of a department used by job history', async () => {
  superadmin();
  client.query.mockResolvedValueOnce({}).mockResolvedValueOnce({}).mockRejectedValueOnce({ code: '23503' });
  expect((await authenticated('delete', '/IT')).status).toBe(409);
  expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
});

test('returns 404 for a missing department when deleting', async () => {
  superadmin();
  expect((await authenticated('delete', '/IT')).status).toBe(404);
});



test('returns deleted departments only to users with delete permission', async () => {
  userRights({ can_view: true, can_delete: true });
  pool.query.mockResolvedValueOnce({ rows: [{ ...department, is_deleted: true }] });
  const res = await authenticated('get', '?status=deleted');
  expect(res.status).toBe(200);
  expect(res.body.departments[0].is_deleted).toBe(true);
  expect(pool.query).toHaveBeenLastCalledWith(expect.stringContaining('is_deleted = $2'), ['', true]);
});

test('denies deleted department listing without delete permission', async () => {
  userRights({ can_view: true, can_delete: false });
  expect((await authenticated('get', '?status=deleted')).status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
});

test('restores a soft-deleted department', async () => {
  superadmin();
  client.query.mockResolvedValueOnce({}).mockResolvedValueOnce({}).mockResolvedValueOnce({
    rows: [{ ...department, is_deleted: false }]
  });
  const res = await authenticated('patch', '/IT/restore');
  expect(res.status).toBe(200);
  expect(res.body.department.is_deleted).toBe(false);
  expect(client.query).toHaveBeenNthCalledWith(3, expect.stringContaining('SET is_deleted = FALSE'),
    ['IT']);
  expect(client.query).toHaveBeenLastCalledWith('COMMIT');
});

test('does not restore an already-active department', async () => {
  superadmin();
  expect((await authenticated('patch', '/IT/restore')).status).toBe(404);
});
