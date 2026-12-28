const request = require('supertest');
const express = require('express');

jest.mock('../config/db', () => ({
  pool: { query: jest.fn(), connect: jest.fn() },
}));

const { pool } = require('../config/db');
const jobs = require('../routes/jobs');
const app = express();
app.use(express.json());
app.use((req, _res, next) => {
  req.session = req.headers['x-user-id']
    ? { user: { user_id: 1 }, destroy(callback) { callback(null); } } : {};
  next();
});
app.use('/api/jobs', jobs);
app.use((err, _req, res, _next) => res.status(500).json({ error: err.message }));

const job = { jobcode: 'DEV1', jobdesc: 'Software Developer' };
let client;
const superadmin = () => pool.query.mockResolvedValueOnce({ rows: [{ user_id: 1, role: 'superadmin' }] });
const userRights = overrides => pool.query
  .mockResolvedValueOnce({ rows: [{ user_id: 1, role: 'user' }] })
  .mockResolvedValueOnce({ rows: [{ module_name: 'Human Resources', ...overrides }] });
const authenticated = (method, url = '') => request(app)[method]('/api/jobs' + url).set('x-user-id', '1');

beforeEach(() => {
  jest.resetAllMocks();
  client = { query: jest.fn().mockResolvedValue({ rows: [] }), release: jest.fn() };
  pool.connect.mockResolvedValue(client);
});

test('requires authentication', async () => {
  const res = await request(app).get('/api/jobs');
  expect(res.status).toBe(401);
  expect(pool.query).not.toHaveBeenCalled();
});

test('requires HR view permission', async () => {
  userRights({ can_view: false });
  expect((await authenticated('get')).status).toBe(403);
});

test('lists jobs with parameterized search', async () => {
  userRights({ can_view: true });
  pool.query.mockResolvedValueOnce({ rows: [job] });
  const res = await authenticated('get', '?search=DEV1');
  expect(res.status).toBe(200);
  expect(res.body.jobs).toEqual([job]);
  expect(pool.query).toHaveBeenLastCalledWith(expect.stringContaining('FROM job'), ['DEV1', false]);
});

test('rejects invalid search length', async () => {
  superadmin();
  expect((await authenticated('get', '?search=' + 'a'.repeat(21))).status).toBe(400);
});

test.each([
  ['post', '', { can_view: true }, { jobcode: 'DEV1', jobdesc: 'DEV1' }],
  ['put', '/DEV1', { can_view: true }, { jobdesc: 'New name' }],
  ['delete', '/DEV1', { can_view: true }, {}],
])('denies %s without its own right', async (method, url, rights, body) => {
  userRights(rights);
  const res = await authenticated(method, url).send(body);
  expect(res.status).toBe(403);
  expect(pool.connect).not.toHaveBeenCalled();
});

test.each([
  { jobcode: 'LONG1', jobdesc: 'DEV1' },
  { jobcode: 'DEV1', jobdesc: ' ' },
  { jobcode: 'DEV1', jobdesc: 'a'.repeat(21) },
  { jobcode: 1, jobdesc: 'DEV1' },
])('rejects invalid create data: %j', async body => {
  superadmin();
  expect((await authenticated('post').send(body)).status).toBe(400);
  expect(pool.connect).not.toHaveBeenCalled();
});

test('creates a job and scopes the audit actor', async () => {
  superadmin();
  client.query.mockResolvedValueOnce({}).mockResolvedValueOnce({}).mockResolvedValueOnce({ rows: [job] });
  const res = await authenticated('post').send({ jobcode: ' dev1 ', jobdesc: ' Software Developer ' });
  expect(res.status).toBe(201);
  expect(res.body.job).toEqual(job);
  expect(client.query).toHaveBeenNthCalledWith(1, 'BEGIN');
  expect(client.query).toHaveBeenNthCalledWith(2, expect.stringContaining('set_config'), ['1']);
  expect(client.query).toHaveBeenNthCalledWith(3, expect.stringContaining('INSERT INTO job'), ['DEV1', 'Software Developer']);
  expect(client.query).toHaveBeenLastCalledWith('COMMIT');
  expect(client.release).toHaveBeenCalled();
});

test('returns conflict and rolls back a duplicate job', async () => {
  superadmin();
  client.query.mockResolvedValueOnce({}).mockResolvedValueOnce({}).mockRejectedValueOnce({ code: '23505' });
  expect((await authenticated('post').send(job)).status).toBe(409);
  expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
  expect(client.release).toHaveBeenCalled();
});

test('updates the description but not the code', async () => {
  superadmin();
  client.query.mockResolvedValueOnce({}).mockResolvedValueOnce({}).mockResolvedValueOnce({ rows: [job] });
  const res = await authenticated('put', '/DEV1').send(job);
  expect(res.status).toBe(200);
  expect(client.query).toHaveBeenNthCalledWith(3, expect.stringContaining('UPDATE job'), ['DEV1', 'Software Developer']);
});

test('rejects a job code change', async () => {
  superadmin();
  expect((await authenticated('put', '/DEV1').send({ jobcode: 'HR', jobdesc: 'HR' })).status).toBe(400);
  expect(pool.connect).not.toHaveBeenCalled();
});

test('returns 404 for a missing job when editing', async () => {
  superadmin();
  expect((await authenticated('put', '/DEV1').send({ jobdesc: 'DEV1' })).status).toBe(404);
});

test('deletes an unused job', async () => {
  superadmin();
  client.query.mockResolvedValueOnce({}).mockResolvedValueOnce({}).mockResolvedValueOnce({ rows: [job] });
  expect((await authenticated('delete', '/DEV1')).status).toBe(200);
  expect(client.query).toHaveBeenNthCalledWith(3, expect.stringContaining('UPDATE job'), ['DEV1', 1]);
});

test('blocks deletion of a job used by job history', async () => {
  superadmin();
  client.query.mockResolvedValueOnce({}).mockResolvedValueOnce({}).mockRejectedValueOnce({ code: '23503' });
  expect((await authenticated('delete', '/DEV1')).status).toBe(409);
  expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
});

test('returns 404 for a missing job when deleting', async () => {
  superadmin();
  expect((await authenticated('delete', '/DEV1')).status).toBe(404);
});



test('returns deleted jobs only to users with delete permission', async () => {
  userRights({ can_view: true, can_delete: true });
  pool.query.mockResolvedValueOnce({ rows: [{ ...job, is_deleted: true }] });
  const res = await authenticated('get', '?status=deleted');
  expect(res.status).toBe(200);
  expect(res.body.jobs[0].is_deleted).toBe(true);
  expect(pool.query).toHaveBeenLastCalledWith(expect.stringContaining('is_deleted = $2'), ['', true]);
});

test('denies deleted job listing without delete permission', async () => {
  userRights({ can_view: true, can_delete: false });
  expect((await authenticated('get', '?status=deleted')).status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
});

test('restores a soft-deleted job', async () => {
  superadmin();
  client.query.mockResolvedValueOnce({}).mockResolvedValueOnce({}).mockResolvedValueOnce({
    rows: [{ ...job, is_deleted: false }]
  });
  const res = await authenticated('patch', '/DEV1/restore');
  expect(res.status).toBe(200);
  expect(res.body.job.is_deleted).toBe(false);
  expect(client.query).toHaveBeenNthCalledWith(3, expect.stringContaining('SET is_deleted = FALSE'),
    ['DEV1']);
  expect(client.query).toHaveBeenLastCalledWith('COMMIT');
});

test('does not restore an already-active job', async () => {
  superadmin();
  expect((await authenticated('patch', '/DEV1/restore')).status).toBe(404);
});
