const express = require('express');
const { pool } = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { requireModulePermission, hasPermission, JOB_HISTORY_RIGHT } = require('../services/permissionService');
const { withAuditTransaction } = require('../services/auditTransaction');
const { getJobHistory } = require('../services/jobHistoryService');

const router = express.Router({ mergeParams: true });
const requireView = requireModulePermission('Human Resources', JOB_HISTORY_RIGHT);
const requireCreate = requireModulePermission('Human Resources', JOB_HISTORY_RIGHT, 'can_create');
const requireEdit = requireModulePermission('Human Resources', JOB_HISTORY_RIGHT, 'can_edit');
const requireDelete = requireModulePermission('Human Resources', JOB_HISTORY_RIGHT, 'can_delete');
const EMPNO_PATTERN = /^[A-Za-z0-9]{5}$/;
const JOB_PATTERN = /^[A-Za-z0-9]{1,4}$/;
const DEPT_PATTERN = /^[A-Za-z0-9]{1,3}$/;
const RETURNING = `empno, jobcode, deptcode, to_char(effdate, 'YYYY-MM-DD') AS effdate,
  salary::text AS salary, is_deleted, stamp,
  to_char(deleted_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS deleted_at, deleted_by`;

function validDate(value) {
  if (typeof value !== 'string' || !/^[1-9]\\d{3}-\\d{2}-\\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
function validateEmployee(req, res, next) {
  if (!EMPNO_PATTERN.test(req.params.empno)) return res.status(400).json({ error: 'Invalid employee number.' });
  next();
}
function validateHistoryKey(req, res, next) {
  if (!JOB_PATTERN.test(req.params.jobcode) || !validDate(req.params.effdate)) {
    return res.status(400).json({ error: 'Invalid job history record.' });
  }
  next();
}
function validateHistory(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).some(key => !['jobcode', 'deptcode', 'effdate', 'salary'].includes(key))) {
    return { error: 'Invalid job history data.' };
  }
  if (typeof body.jobcode !== 'string' || !JOB_PATTERN.test(body.jobcode.trim())) return { error: 'Select a valid job code.' };
  if (typeof body.deptcode !== 'string' || !DEPT_PATTERN.test(body.deptcode.trim())) return { error: 'Select a valid department code.' };
  if (!validDate(body.effdate)) return { error: 'Invalid effective date.' };
  const salary = ['string', 'number'].includes(typeof body.salary) ? String(body.salary).trim() : '';
  if (!/^\\d{1,8}(?:\\.\\d{1,2})?$/.test(salary)) {
    return { error: 'Salary must be between 0.00 and 99999999.99, with at most two decimal places.' };
  }
  return { history: { jobcode: body.jobcode.trim().toUpperCase(), deptcode: body.deptcode.trim().toUpperCase(), effdate: body.effdate, salary } };
}

// Every history endpoint requires HR view access and View Job History.
// Mutations also require the corresponding CRUD permission.
router.use(requireAuth, (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.get('/', requireView, validateEmployee, async (req, res, next) => {
  try {
    const status = req.query.status ?? 'active';
    if (!['active', 'deleted'].includes(status)) return res.status(400).json({ error: 'Invalid job history status.' });
    if (status === 'deleted' && req.currentUser.role !== 'superadmin' &&
        !hasPermission(req.modulePermissions, 'Human Resources', 'can_delete')) {
      return res.status(403).json({ error: 'Delete permission is required to view deleted job history.' });
    }
    const employee = await pool.query(
      'SELECT empno FROM employee WHERE empno = $1 AND is_deleted = FALSE', [req.params.empno]
    );
    if (!employee.rows.length) return res.status(404).json({ error: 'Employee not found.' });
    const history = await getJobHistory(pool, req.params.empno, status === 'deleted');
    res.json({ history, status });
  } catch (error) { next(error); }
});

async function lockEmployee(client, empno) {
  const result = await client.query(
    `SELECT empno, to_char(hiredate, 'YYYY-MM-DD') AS hiredate,
            to_char(birthdate, 'YYYY-MM-DD') AS birthdate,
            to_char(sepdate, 'YYYY-MM-DD') AS sepdate
     FROM employee WHERE empno = $1 AND is_deleted = FALSE FOR UPDATE`, [empno]
  );
  return result.rows[0];
}
function dateError(employee, date) {
  if ((employee.hiredate && date < employee.hiredate) || (employee.birthdate && date < employee.birthdate)) {
    return 'Effective date cannot precede the employee birth or hire date.';
  }
  if (employee.sepdate && date > employee.sepdate) return 'Effective date cannot be after the employee separation date.';
  return null;
}
async function activeAssignmentParents(client, jobcode, deptcode) {
  const result = await client.query(
    `SELECT EXISTS (SELECT 1 FROM public.job WHERE jobcode = $1 AND is_deleted = FALSE) AS job_active,
            EXISTS (SELECT 1 FROM public.department WHERE deptcode = $2 AND is_deleted = FALSE) AS department_active`,
    [jobcode, deptcode]
  );
  return result.rows[0]?.job_active && result.rows[0]?.department_active;
}
function handleError(error, res, next) {
  if (error.code === '23505') return res.status(409).json({ error: 'A job history record already exists for this employee and effective date.' });
  if (error.code === '23503') return res.status(400).json({ error: 'Select an existing active job and department.' });
  next(error);
}
function sendOutcome(outcome, res, successStatus = 200) {
  if (outcome.error) return res.status(outcome.status).json({ error: outcome.error });
  return res.status(successStatus).json({ history: outcome.history });
}

// Serialize edits for each employee. One assignment per effective date avoids
// ambiguous concurrent assignments and preserves the original unique key.
router.post('/', requireCreate, validateEmployee, async (req, res, next) => {
  const input = validateHistory(req.body);
  if (input.error) return res.status(400).json({ error: input.error });
  const data = input.history;
  try {
    const outcome = await withAuditTransaction(req.currentUser.user_id, async client => {
      const employee = await lockEmployee(client, req.params.empno);
      if (!employee) return { status: 404, error: 'Employee not found.' };
      const invalidDate = dateError(employee, data.effdate);
      if (invalidDate) return { status: 400, error: invalidDate };
      if (!await activeAssignmentParents(client, data.jobcode, data.deptcode)) {
        return { status: 409, error: 'Select an active job and active department.' };
      }
      const duplicate = await client.query(
        'SELECT 1 FROM jobhistory WHERE empno = $1 AND effdate = $2', [req.params.empno, data.effdate]
      );
      if (duplicate.rows.length) return { status: 409, error: 'An assignment already exists on this effective date.' };
      const result = await client.query(
        `INSERT INTO jobhistory (empno, jobcode, deptcode, effdate, salary)
         VALUES ($1, $2, $3, $4, $5) RETURNING ${RETURNING}`,
        [req.params.empno, data.jobcode, data.deptcode, data.effdate, data.salary]
      );
      return { history: result.rows[0] };
    });
    return sendOutcome(outcome, res, 201);
  } catch (error) { return handleError(error, res, next); }
});

router.put('/:jobcode/:effdate', requireEdit, validateEmployee, validateHistoryKey, async (req, res, next) => {
  const input = validateHistory(req.body);
  if (input.error) return res.status(400).json({ error: input.error });
  const data = input.history;
  const { empno } = req.params;
  const { jobcode, effdate } = req.params;
  try {
    const outcome = await withAuditTransaction(req.currentUser.user_id, async client => {
      const employee = await lockEmployee(client, empno);
      if (!employee) return { status: 404, error: 'Employee not found.' };
      const original = await client.query(
        'SELECT 1 FROM jobhistory WHERE empno = $1 AND jobcode = $2 AND effdate = $3 AND is_deleted = FALSE',
        [empno, jobcode, effdate]
      );
      if (!original.rows.length) return { status: 404, error: 'Active job history record not found.' };
      const invalidDate = dateError(employee, data.effdate);
      if (invalidDate) return { status: 400, error: invalidDate };
      if (!await activeAssignmentParents(client, data.jobcode, data.deptcode)) {
        return { status: 409, error: 'Select an active job and active department.' };
      }
      const duplicate = await client.query(
        `SELECT 1 FROM jobhistory WHERE empno = $1 AND effdate = $2
         AND NOT (jobcode = $3 AND effdate = $4)`,
        [empno, data.effdate, jobcode, effdate]
      );
      if (duplicate.rows.length) return { status: 409, error: 'An assignment already exists on this effective date.' };
      const result = await client.query(
        `UPDATE jobhistory SET jobcode = $4, deptcode = $5, effdate = $6, salary = $7
         WHERE empno = $1 AND jobcode = $2 AND effdate = $3 AND is_deleted = FALSE
         RETURNING ${RETURNING}`,
        [empno, jobcode, effdate, data.jobcode, data.deptcode, data.effdate, data.salary]
      );
      if (!result.rows.length) return { status: 404, error: 'Active job history record not found.' };
      return { history: result.rows[0] };
    });
    return sendOutcome(outcome, res);
  } catch (error) { return handleError(error, res, next); }
});

router.delete('/:jobcode/:effdate', requireDelete, validateEmployee, validateHistoryKey, async (req, res, next) => {
  const { empno, jobcode, effdate } = req.params;
  try {
    const outcome = await withAuditTransaction(req.currentUser.user_id, async client => {
      if (!await lockEmployee(client, empno)) return { status: 404, error: 'Employee not found.' };
      const result = await client.query(
        `UPDATE jobhistory
         SET is_deleted = TRUE, deleted_at = NOW(), deleted_by = $4
         WHERE empno = $1 AND jobcode = $2 AND effdate = $3 AND is_deleted = FALSE
         RETURNING ${RETURNING}`,
        [empno, jobcode, effdate, req.currentUser.user_id]
      );
      if (!result.rows.length) return { status: 404, error: 'Active job history record not found.' };
      return { history: result.rows[0] };
    });
    return sendOutcome(outcome, res);
  } catch (error) { return handleError(error, res, next); }
});

router.patch('/:jobcode/:effdate/restore', requireDelete, validateEmployee, validateHistoryKey, async (req, res, next) => {
  const { empno, jobcode, effdate } = req.params;
  try {
    const outcome = await withAuditTransaction(req.currentUser.user_id, async client => {
      if (!await lockEmployee(client, empno)) return { status: 404, error: 'Employee not found.' };
      const existing = await client.query(
        `SELECT jobcode, deptcode FROM jobhistory
         WHERE empno = $1 AND jobcode = $2 AND effdate = $3 AND is_deleted = TRUE
         FOR UPDATE`,
        [empno, jobcode, effdate]
      );
      const row = existing.rows[0];
      if (!row) return { status: 404, error: 'Deleted job history record not found.' };
      if (!await activeAssignmentParents(client, row.jobcode, row.deptcode)) {
        return { status: 409, error: 'Restore the related job and department before restoring this assignment.' };
      }
      const result = await client.query(
        `UPDATE jobhistory
         SET is_deleted = FALSE, deleted_at = NULL, deleted_by = NULL
         WHERE empno = $1 AND jobcode = $2 AND effdate = $3 AND is_deleted = TRUE
         RETURNING ${RETURNING}`,
        [empno, jobcode, effdate]
      );
      if (!result.rows.length) return { status: 404, error: 'Deleted job history record not found.' };
      return { history: result.rows[0] };
    });
    return sendOutcome(outcome, res);
  } catch (error) { return handleError(error, res, next); }
});

module.exports = router;
