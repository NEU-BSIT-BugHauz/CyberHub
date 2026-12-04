const express = require('express');
const { pool } = require('../config/db');
const { requireAuth, requireSuperadmin } = require('../middleware/auth');
const { requireModulePermission } = require('../services/permissionService');
const { withAuditTransaction } = require('../services/auditTransaction');

const router = express.Router({ mergeParams: true });
const requireView = requireModulePermission('Human Resources', 'can_view');
const requireCreate = requireModulePermission('Human Resources', 'can_create');
const requireEdit = requireModulePermission('Human Resources', 'can_edit');
const requireDelete = requireModulePermission('Human Resources', 'can_delete');
const EMPNO_PATTERN = /^[A-Za-z0-9]{5}$/;
const JOB_PATTERN = /^[A-Za-z0-9]{1,4}$/;
const DEPT_PATTERN = /^[A-Za-z0-9]{1,3}$/;
const RETURNING = `empno, jobcode, deptcode, to_char(effdate, 'YYYY-MM-DD') AS effdate,
  salary::text AS salary`;

function validDate(value) {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function validateEmployee(req, res, next) {
  if (!EMPNO_PATTERN.test(req.params.empno)) {
    return res.status(400).json({ error: 'Invalid employee number.' });
  }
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
  if (typeof body.jobcode !== 'string' || !JOB_PATTERN.test(body.jobcode.trim())) {
    return { error: 'Select a valid job code.' };
  }
  if (typeof body.deptcode !== 'string' || !DEPT_PATTERN.test(body.deptcode.trim())) {
    return { error: 'Select a valid department code.' };
  }
  if (!validDate(body.effdate)) return { error: 'Invalid effective date.' };
  const salary = ['string', 'number'].includes(typeof body.salary) ? String(body.salary).trim() : '';
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(salary)) {
    return { error: 'Salary must be between 0.00 and 99999999.99, with at most two decimal places.' };
  }
  return { history: { jobcode: body.jobcode.trim(), deptcode: body.deptcode.trim(), effdate: body.effdate, salary } };
}

// Until S3-DEV-08 adds the dedicated View Job History right, fail closed:
// salary-bearing records are available only to superadmins.
router.use(requireAuth, requireSuperadmin, validateEmployee);

router.get('/', requireView, async (req, res, next) => {
  try {
    const employee = await pool.query(
      `SELECT empno FROM employee WHERE empno = $1 AND is_deleted = FALSE`, [req.params.empno]
    );
    if (!employee.rows.length) return res.status(404).json({ error: 'Employee not found.' });
    const result = await pool.query(
      `SELECT h.empno, h.jobcode, j.jobdesc, h.deptcode, d.deptname,
              to_char(h.effdate, 'YYYY-MM-DD') AS effdate, h.salary::text AS salary
       FROM jobhistory h
       JOIN job j ON j.jobcode = h.jobcode
       LEFT JOIN department d ON d.deptcode = h.deptcode
       WHERE h.empno = $1
       ORDER BY h.effdate DESC, h.jobcode DESC`, [req.params.empno]
    );
    res.json({ history: result.rows });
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
  if ((employee.hiredate && date < employee.hiredate) ||
      (employee.birthdate && date < employee.birthdate)) {
    return 'Effective date cannot precede the employee birth or hire date.';
  }
  if (employee.sepdate && date > employee.sepdate) {
    return 'Effective date cannot be after the employee separation date.';
  }
  return null;
}
function handleError(error, res, next) {
  if (error.code === '23505') {
    return res.status(409).json({ error: 'A job history record already exists for this employee and effective date.' });
  }
  if (error.code === '23503') {
    return res.status(400).json({ error: 'Select an existing job and department.' });
  }
  next(error);
}
function sendOutcome(outcome, res, successStatus = 200) {
  if (outcome.error) return res.status(outcome.status).json({ error: outcome.error });
  return res.status(successStatus).json({ history: outcome.history });
}

// Serialize edits for each employee, including against employee lifecycle changes.
// One new assignment per effective date avoids ambiguous promotions or transfers.
router.post('/', requireCreate, async (req, res, next) => {
  const input = validateHistory(req.body);
  if (input.error) return res.status(400).json({ error: input.error });
  const data = input.history;
  const empno = req.params.empno;
  try {
    const outcome = await withAuditTransaction(req.currentUser.user_id, async client => {
      const employee = await lockEmployee(client, empno);
      if (!employee) return { status: 404, error: 'Employee not found.' };
      const invalidDate = dateError(employee, data.effdate);
      if (invalidDate) return { status: 400, error: invalidDate };
      const duplicate = await client.query(
        'SELECT 1 FROM jobhistory WHERE empno = $1 AND effdate = $2', [empno, data.effdate]
      );
      if (duplicate.rows.length) return { status: 409, error: 'An assignment already exists on this effective date.' };
      const result = await client.query(
        `INSERT INTO jobhistory (empno, jobcode, deptcode, effdate, salary)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING ${RETURNING}`,
        [empno, data.jobcode, data.deptcode, data.effdate, data.salary]
      );
      return { history: result.rows[0] };
    });
    return sendOutcome(outcome, res, 201);
  } catch (error) { return handleError(error, res, next); }
});

router.put('/:jobcode/:effdate', requireEdit, validateHistoryKey, async (req, res, next) => {
  const input = validateHistory(req.body);
  if (input.error) return res.status(400).json({ error: input.error });
  const data = input.history;
  const { empno, jobcode, effdate } = req.params;
  try {
    const outcome = await withAuditTransaction(req.currentUser.user_id, async client => {
      const employee = await lockEmployee(client, empno);
      if (!employee) return { status: 404, error: 'Employee not found.' };
      const original = await client.query(
        'SELECT 1 FROM jobhistory WHERE empno = $1 AND jobcode = $2 AND effdate = $3',
        [empno, jobcode, effdate]
      );
      if (!original.rows.length) return { status: 404, error: 'Job history record not found.' };
      const invalidDate = dateError(employee, data.effdate);
      if (invalidDate) return { status: 400, error: invalidDate };
      const duplicate = await client.query(
        `SELECT 1 FROM jobhistory WHERE empno = $1 AND effdate = $2
         AND NOT (jobcode = $3 AND effdate = $4)`,
        [empno, data.effdate, jobcode, effdate]
      );
      if (duplicate.rows.length) return { status: 409, error: 'An assignment already exists on this effective date.' };

      const result = await client.query(
        `UPDATE jobhistory SET jobcode = $4, deptcode = $5, effdate = $6, salary = $7
         WHERE empno = $1 AND jobcode = $2 AND effdate = $3
         RETURNING ${RETURNING}`,
        [empno, jobcode, effdate, data.jobcode, data.deptcode, data.effdate, data.salary]
      );
      if (!result.rows.length) return { status: 404, error: 'Job history record not found.' };
      return { history: result.rows[0] };
    });
    return sendOutcome(outcome, res);
  } catch (error) { return handleError(error, res, next); }
});

router.delete('/:jobcode/:effdate', requireDelete, validateHistoryKey, async (req, res, next) => {
  const { empno, jobcode, effdate } = req.params;
  try {
    const outcome = await withAuditTransaction(req.currentUser.user_id, async client => {
      if (!await lockEmployee(client, empno)) return { status: 404, error: 'Employee not found.' };
      // Only this event is removed. The audit trigger preserves its old data.
      const result = await client.query(
        `DELETE FROM jobhistory WHERE empno = $1 AND jobcode = $2 AND effdate = $3
         RETURNING ${RETURNING}`,
        [empno, jobcode, effdate]
      );
      if (!result.rows.length) return { status: 404, error: 'Job history record not found.' };
      return { history: result.rows[0] };
    });
    return sendOutcome(outcome, res);
  } catch (error) { return handleError(error, res, next); }
});

module.exports = router;
