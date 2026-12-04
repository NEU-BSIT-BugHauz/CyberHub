const request = require('supertest');
const express = require('express');
jest.mock('../config/db', () => ({ pool: { query: jest.fn() } }));
const { pool } = require('../config/db');
const employeesRoutes = require('../routes/employees');
const { buildTimeline } = require('../services/jobHistoryService');
const app = express();
app.use((req, _res, next) => {
  req.session = req.headers['x-user-id'] ? {
    user: { user_id: 1 }, destroy(callback) { callback(null); }
  } : {};
  next();
});
app.use('/api/employees', employeesRoutes);
app.use((err, _req, res, _next) => res.status(500).json({ error: err.message }));

const employee = {
  empno: 'EMP11', firstname: 'Ana', lastname: 'Reyes', gender: 'F',
  birthdate: '2000-01-01', hiredate: '2020-01-01', sepdate: null, status: 'active',
  jobcode: 'LEAD', jobdesc: 'Team Lead', deptcode: 'HR', deptname: 'Human Resources'
};
const profile = { ...employee, current_effdate: '2025-01-01', as_of: '2026-12-05' };
// Same order as the SQL result: newest first.
const history = [
  { empno: 'EMP11', jobcode: 'LEAD', deptcode: 'HR', effdate: '2099-01-01', salary: '35000.00' },
  { empno: 'EMP11', jobcode: 'LEAD', deptcode: 'HR', effdate: '2025-01-01', salary: '32000.00' },
  { empno: 'EMP11', jobcode: 'LEAD', deptcode: 'IT', effdate: '2024-01-01', salary: '30000.00' },
  { empno: 'EMP11', jobcode: 'DEV1', deptcode: 'IT', effdate: '2020-01-01', salary: '20000.00' }
];
const signed = (empno = 'EMP11') => request(app).get('/api/employees/' + empno + '/profile').set('x-user-id', '1');

function authenticate(role = 'superadmin', rights = {}) {
  pool.query.mockResolvedValueOnce({ rows: [{ user_id: 1, role }] });
  if (role !== 'superadmin') pool.query.mockResolvedValueOnce({ rows: [{ module_name: 'Human Resources', ...rights }] });
}
beforeEach(() => jest.resetAllMocks());

test('requires employee authentication', async () => {
  expect((await request(app).get('/api/employees/EMP11/profile')).status).toBe(401);
  expect(pool.query).not.toHaveBeenCalled();
});

test('requires the Human Resources view right', async () => {
  authenticate('user', { can_edit: true });
  expect((await signed()).status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
});

test('validates employee number before the profile query', async () => {
  authenticate();
  expect((await signed('BAD')).status).toBe(400);
  expect(pool.query).toHaveBeenCalledTimes(1);
});

test('returns a basic employee profile to authorized HR viewers without any job history or salary', async () => {
  authenticate('user', { can_view: true, can_create: true, can_edit: true, can_delete: true });
  pool.query.mockResolvedValueOnce({ rows: [profile] });
  const response = await signed();
  expect(response.status).toBe(200);
  expect(response.headers['cache-control']).toBe('no-store');
  expect(response.body).toEqual({ employee, can_view_job_history: false, job_history: null });
  expect(pool.query).toHaveBeenCalledTimes(3);
  expect(pool.query.mock.calls.at(-1)[0]).not.toMatch(/h\.salary|SELECT \*/i);
  expect(JSON.stringify(response.body)).not.toMatch(/salary|current_effdate|as_of/);
});

test('does not grant timeline access merely because the viewer is an admin', async () => {
  authenticate('admin', { can_view: true });
  pool.query.mockResolvedValueOnce({ rows: [profile] });
  expect((await signed()).body.can_view_job_history).toBe(false);
  expect(pool.query).toHaveBeenCalledTimes(3);
});

test('returns timeline with salary and newest-first ordering to superadmin', async () => {
  authenticate();
  pool.query.mockResolvedValueOnce({ rows: [profile] }).mockResolvedValueOnce({ rows: history });
  const response = await signed();
  expect(response.status).toBe(200);
  expect(response.headers['cache-control']).toBe('no-store');
  expect(response.body.employee).toEqual(employee);
  expect(response.body.can_view_job_history).toBe(true);
  expect(response.body.job_history.map(row => row.effdate)).toEqual(history.map(row => row.effdate));
  expect(response.body.job_history.map(row => row.event_type)).toEqual([
    'salary_adjustment', 'transfer', 'job_change', 'initial_assignment'
  ]);
  expect(response.body.job_history.map(row => row.timeline_status)).toEqual([
    'scheduled', 'current', 'historical', 'historical'
  ]);
  expect(response.body.job_history[1].salary).toBe('32000.00');
  expect(pool.query).toHaveBeenLastCalledWith(expect.stringContaining('ORDER BY h.effdate DESC'), ['EMP11']);
});

test('returns 404 for deleted or missing employee without reading job history', async () => {
  authenticate();
  pool.query.mockResolvedValueOnce({ rows: [] });
  expect((await signed()).status).toBe(404);
  expect(pool.query).toHaveBeenCalledTimes(2);
  expect(pool.query.mock.calls.at(-1)[0]).toContain('e.is_deleted = FALSE');
});

test('identifies the current job only from an already effective assignment', async () => {
  authenticate();
  pool.query.mockResolvedValueOnce({ rows: [profile] }).mockResolvedValueOnce({ rows: history });
  await signed();
  const query = pool.query.mock.calls[1][0];
  expect(query).toContain('LEFT JOIN LATERAL');
  expect(query).toContain('h.effdate <= LEAST(CURRENT_DATE, COALESCE(e.sepdate, CURRENT_DATE))');
  expect(query).toContain('ORDER BY h.effdate DESC, h.jobcode DESC');
  expect(query).toContain('LIMIT 1');
});

test('shows last assignment for separated employee and distinguishes post-separation events', async () => {
  authenticate();
  const separated = { ...profile, sepdate: '2024-06-30', status: 'separated', current_effdate: '2024-01-01', deptcode: 'IT' };
  pool.query.mockResolvedValueOnce({ rows: [separated] }).mockResolvedValueOnce({ rows: history });
  const data = (await signed()).body;
  expect(data.employee.status).toBe('separated');
  expect(data.job_history.map(row => row.timeline_status)).toEqual([
    'after_separation', 'after_separation', 'last_assignment', 'historical'
  ]);
});

test('supports an unassigned employee and empty timeline', async () => {
  authenticate();
  const unassigned = { ...profile, jobcode: null, deptcode: null, jobdesc: null, deptname: null, current_effdate: null };
  pool.query.mockResolvedValueOnce({ rows: [unassigned] }).mockResolvedValueOnce({ rows: [] });
  const response = await signed();
  expect(response.status).toBe(200);
  expect(response.body.employee.jobcode).toBeNull();
  expect(response.body.job_history).toEqual([]);
});

test('describes simultaneous job and department changes without assuming promotion level', () => {
  const result = buildTimeline([
    { ...history[0], effdate: '2025-01-01' },
    history[3]
  ], employee, '2025-01-01', '2026-12-05');
  expect(result[0].event_type).toBe('job_department_change');
  expect(result[0].timeline_status).toBe('current');
});

test('describes a repeated assignment accurately rather than claiming a salary adjustment', () => {
  const result = buildTimeline([
    { ...history[3], effdate: '2025-01-01' }, history[3]
  ], { ...employee, jobcode: 'DEV1' }, '2025-01-01', '2026-12-05');
  expect(result[0].event_type).toBe('assignment');
  expect(result[1].event_type).toBe('initial_assignment');
});

test('does not mutate the original history records', () => {
  const original = JSON.stringify(history);
  buildTimeline(history, employee, '2025-01-01', '2026-12-05');
  expect(JSON.stringify(history)).toBe(original);
});

test('handles a database failure via the error handler', async () => {
  authenticate();
  pool.query.mockRejectedValueOnce(new Error('Database unavailable'));
  expect((await signed()).status).toBe(500);
});

test.each(['user', 'admin'])('returns full timeline to %s given the dedicated HR view right', async role => {
  authenticate(role, { can_view: true, can_view_job_history: true });
  pool.query.mockResolvedValueOnce({ rows: [profile] }).mockResolvedValueOnce({ rows: history });
  const response = await signed();
  expect(response.status).toBe(200);
  expect(response.body.can_view_job_history).toBe(true);
  expect(response.body.job_history[1].salary).toBe('32000.00');
});

test('revoked View Job History removes all salary and history on the next profile request', async () => {
  authenticate('admin', { can_view: true, can_view_job_history: true });
  pool.query.mockResolvedValueOnce({ rows: [profile] }).mockResolvedValueOnce({ rows: history });
  expect((await signed()).body.job_history).toHaveLength(4);
  authenticate('admin', { can_view: true, can_view_job_history: false });
  pool.query.mockResolvedValueOnce({ rows: [profile] });
  expect((await signed()).body).toEqual({ employee, can_view_job_history: false, job_history: null });
  expect(pool.query).toHaveBeenCalledTimes(7);
});

test('cannot get profile when only View Job History is granted without HR view', async () => {
  authenticate('user', { can_view_job_history: true });
  expect((await signed()).status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(2);
});
