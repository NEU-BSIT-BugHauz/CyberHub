const request = require('supertest');
const express = require('express');

jest.mock('../config/db', () => ({ pool: { query: jest.fn() } }));
const { pool } = require('../config/db');
const employeesRoutes = require('../routes/employees');

const app = express();
app.use((req, _res, next) => {
  req.session = req.headers['x-user-id']
    ? { user: { user_id: 1 }, destroy(callback) { callback(null); } }
    : {};
  next();
});
app.use('/api/employees', employeesRoutes);
app.use((err, _req, res, _next) => res.status(500).json({ error: err.message }));

const employee = {
  empno: 'EMP01', firstname: 'Ana', lastname: 'Reyes', gender: 'F',
  hiredate: '2026-01-01', sepdate: null, status: 'active',
  jobcode: 'DEV1', jobdesc: 'Software Developer',
  deptcode: 'IT', deptname: 'Information Tech'
};
const signed = (query = '') => request(app).get('/api/employees' + query).set('x-user-id', '1');

function authenticate(role = 'superadmin', modulePermissions = []) {
  pool.query.mockResolvedValueOnce({ rows: [{ user_id: 1, role }] });
  if (role !== 'superadmin') pool.query.mockResolvedValueOnce({ rows: modulePermissions });
}

beforeEach(() => jest.resetAllMocks());

test('rejects unauthenticated employee list requests', async () => {
  expect((await request(app).get('/api/employees')).status).toBe(401);
  expect(pool.query).not.toHaveBeenCalled();
});

test('rejects users from an expired or invalid session', async () => {
  pool.query.mockResolvedValueOnce({ rows: [] });
  expect((await signed()).status).toBe(401);
  expect(pool.query).toHaveBeenCalledTimes(1);
});

test('requires the Human Resources view right', async () => {
  authenticate('user', [{ module_name: 'Human Resources', can_create: true }]);
  expect((await signed()).status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
});

test('rejects a user with only another module view right', async () => {
  authenticate('admin', [{ module_name: 'Customer', can_view: true }]);
  expect((await signed()).status).toBe(403);
});

test('returns employee list to a user with HR view only', async () => {
  authenticate('user', [{ module_name: 'Human Resources', can_view: true }]);
  pool.query.mockResolvedValueOnce({ rows: [employee] });
  const res = await signed();
  expect(res.status).toBe(200);
  expect(res.body.employees).toEqual([employee]);
  expect(pool.query).toHaveBeenLastCalledWith(expect.stringContaining('FROM employee e'), ['', '', '', '', '']);
});

test('allows superadmins and combines every filter using parameters', async () => {
  authenticate();
  pool.query.mockResolvedValueOnce({ rows: [employee] });
  const res = await signed('?search=%20Ana%20Reyes%20&department=IT&job=DEV1&status=ACTIVE&gender=f');
  expect(res.status).toBe(200);
  expect(pool.query).toHaveBeenLastCalledWith(expect.stringContaining('assignment.deptcode = $2'),
    ['Ana Reyes', 'IT', 'DEV1', 'active', 'F']);
});

test.each([
  ['?search=EMP01', ['EMP01', '', '', '', '']],
  ['?department=IT', ['', 'IT', '', '', '']],
  ['?job=DEV1', ['', '', 'DEV1', '', '']],
  ['?status=separated', ['', '', '', 'separated', '']],
  ['?gender=M', ['', '', '', '', 'M']],
])('accepts individual employee filter %s', async (query, params) => {
  authenticate();
  pool.query.mockResolvedValueOnce({ rows: [] });
  expect((await signed(query)).status).toBe(200);
  expect(pool.query).toHaveBeenLastCalledWith(expect.any(String), params);
});

test.each([
  '?search=' + 'x'.repeat(101),
  '?department=LONG',
  '?department=%24IT',
  '?job=LONG1',
  '?status=unknown',
  '?gender=X',
  '?search=EMP01&search=EMP02',
  '?status=active&status=separated',
])('rejects invalid or repeated employee filters: %s', async query => {
  authenticate();
  const res = await signed(query);
  expect(res.status).toBe(400);
  expect(res.body.error).toBeTruthy();
  expect(pool.query).toHaveBeenCalledTimes(1);
});

test('selects only basic employee fields and the latest effective assignment', async () => {
  authenticate();
  pool.query.mockResolvedValueOnce({ rows: [employee] });
  await signed();
  const [sql] = pool.query.mock.calls.at(-1);
  expect(sql).toContain('LEFT JOIN LATERAL');
  expect(sql).toContain('h.effdate <= LEAST(CURRENT_DATE, COALESCE(e.sepdate, CURRENT_DATE))');
  expect(sql).toContain('ORDER BY h.effdate DESC, h.jobcode DESC');
  expect(sql).toContain('LIMIT 1');
  expect(sql).toContain('e.is_deleted = FALSE');
  expect(sql).toContain('e.sepdate IS NULL');
  expect(sql).toContain('e.sepdate IS NOT NULL');
  expect(sql).not.toMatch(/salary|birthdate|SELECT \*/i);
});

test('keeps SQL-like search text in a parameter rather than interpolating it', async () => {
  authenticate();
  pool.query.mockResolvedValueOnce({ rows: [] });
  const search = "' OR 1=1 --";
  await signed('?search=' + encodeURIComponent(search));
  const [sql, params] = pool.query.mock.calls.at(-1);
  expect(sql).not.toContain(search);
  expect(params[0]).toBe(search);
});

test('includes employees who do not have a job assignment', async () => {
  authenticate();
  const unassigned = { ...employee, jobcode: null, jobdesc: null, deptcode: null, deptname: null };
  pool.query.mockResolvedValueOnce({ rows: [unassigned] });
  const res = await signed();
  expect(res.body.employees).toEqual([unassigned]);
});

test('returns an empty list when no employees match', async () => {
  authenticate();
  pool.query.mockResolvedValueOnce({ rows: [] });
  const res = await signed();
  expect(res.body).toEqual({ employees: [] });
});

test('passes database errors to the error handler', async () => {
  authenticate();
  pool.query.mockRejectedValueOnce(new Error('DB unavailable'));
  expect((await signed()).status).toBe(500);
});
