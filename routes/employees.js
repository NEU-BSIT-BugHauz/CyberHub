const express = require('express');
const { pool } = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { requireModulePermission, hasPermission, JOB_HISTORY_RIGHT } = require('../services/permissionService');
const { withAuditTransaction } = require('../services/auditTransaction');
const { getJobHistory, buildTimeline } = require('../services/jobHistoryService');

const router = express.Router();
const requireView = requireModulePermission('Human Resources', 'can_view');
const requireCreate = requireModulePermission('Human Resources', 'can_create');
const requireEdit = requireModulePermission('Human Resources', 'can_edit');
const requireDelete = requireModulePermission('Human Resources', 'can_delete');
const EMPNO_PATTERN = /^[A-Za-z0-9]{5}$/;
const EDITABLE_FIELDS = new Set(['empno', 'firstname', 'lastname', 'gender', 'birthdate', 'hiredate']);
const EMPLOYEE_FIELDS = `empno, firstname, lastname, gender,
  to_char(birthdate, 'YYYY-MM-DD') AS birthdate,
  to_char(hiredate, 'YYYY-MM-DD') AS hiredate`;

function validateEmployeeNumber(req, res, next) {
  if (!EMPNO_PATTERN.test(req.params.empno)) {
    return res.status(400).json({ error: 'Employee number must be exactly five letters or numbers.' });
  }
  next();
}

// Reject invalid calendar dates rather than allowing JavaScript's date rollover.
function validDate(value) {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function employeeInput(body, existingNumber = null) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Invalid employee data.' };
  }
  if (Object.keys(body).some(key => !EDITABLE_FIELDS.has(key))) {
    return { error: 'Only employee number, name, gender, birth date and hire date may be submitted.' };
  }
  if (!existingNumber && (typeof body.empno !== 'string' || !EMPNO_PATTERN.test(body.empno.trim()))) {
    return { error: 'Employee number must be exactly five letters or numbers.' };
  }
  if (existingNumber && body.empno !== undefined && body.empno !== existingNumber) {
    return { error: 'Employee number cannot be changed.' };
  }
  for (const [key, label] of [['firstname', 'First name'], ['lastname', 'Last name']]) {
    if (typeof body[key] !== 'string' || !body[key].trim() || body[key].trim().length > 15) {
      return { error: label + ' must be 1–15 characters.' };
    }
  }

  const gender = body.gender == null || body.gender === '' ? null : body.gender;
  if (gender !== null && !['M', 'F'].includes(gender)) return { error: 'Gender must be M or F.' };
  const birthdate = body.birthdate == null || body.birthdate === '' ? null : body.birthdate;
  const hiredate = body.hiredate == null || body.hiredate === '' ? null : body.hiredate;
  if (birthdate !== null && !validDate(birthdate)) return { error: 'Invalid birth date.' };
  if (hiredate !== null && !validDate(hiredate)) return { error: 'Invalid hire date.' };
  if (birthdate && birthdate > new Date().toISOString().slice(0, 10)) {
    return { error: 'Birth date cannot be in the future.' };
  }
  if (birthdate && hiredate && hiredate < birthdate) {
    return { error: 'Hire date cannot be earlier than birth date.' };
  }
  return { employee: {
    empno: existingNumber || body.empno.trim().toUpperCase(),
    firstname: body.firstname.trim(),
    lastname: body.lastname.trim(),
    gender, birthdate, hiredate
  } };
}


function requireDeletedListPermission(req, res, next) {
  const status = req.query.status;
  if (typeof status === 'string' && status.trim().toLowerCase() === 'deleted') {
    return requireDelete(req, res, next);
  }
  next();
}

router.get('/', requireAuth, requireView, requireDeletedListPermission, async (req, res, next) => {
  try {
    const { search = '', department = '', job = '', status = '', gender = '' } = req.query;
    if ([search, department, job, status, gender].some(value => typeof value !== 'string')) {
      return res.status(400).json({ error: 'Invalid employee filter.' });
    }
    const q = search.trim();
    const deptcode = department.trim();
    const jobcode = job.trim();
    const employmentStatus = status.trim().toLowerCase();
    const employeeGender = gender.trim().toUpperCase();

    if (q.length > 100) return res.status(400).json({ error: 'Search must be 100 characters or fewer.' });
    if (deptcode && !/^[A-Za-z0-9]{1,3}$/.test(deptcode)) {
      return res.status(400).json({ error: 'Invalid department code.' });
    }
    if (jobcode && !/^[A-Za-z0-9]{1,4}$/.test(jobcode)) {
      return res.status(400).json({ error: 'Invalid job code.' });
    }
    if (!['', 'active', 'separated', 'deleted'].includes(employmentStatus)) {
      return res.status(400).json({ error: 'Invalid employment status.' });
    }
    if (!['', 'M', 'F'].includes(employeeGender)) {
      return res.status(400).json({ error: 'Invalid gender filter.' });
    }

    // The most recent effective job is the current assignment. No salary or
    // history records are returned by this list, including for superadmins.
    // Include unassigned employees via the LEFT JOIN.
    const deletionPredicate = employmentStatus === 'deleted'
      ? 'e.is_deleted = TRUE' : 'e.is_deleted = FALSE';
    const result = await pool.query(
      `SELECT e.empno, e.firstname, e.lastname, e.gender,
              to_char(e.hiredate, 'YYYY-MM-DD') AS hiredate,
              to_char(e.sepdate, 'YYYY-MM-DD') AS sepdate,
              e.is_deleted,
              CASE WHEN e.is_deleted THEN 'deleted'
                   WHEN e.sepdate IS NULL THEN 'active' ELSE 'separated' END AS status,
              assignment.jobcode, j.jobdesc, assignment.deptcode, d.deptname
       FROM employee e
       LEFT JOIN LATERAL (
         SELECT h.jobcode, h.deptcode
         FROM jobhistory h
         WHERE h.empno = e.empno
           AND h.is_deleted = FALSE
           AND h.effdate <= LEAST(CURRENT_DATE, COALESCE(e.sepdate, CURRENT_DATE))
         ORDER BY h.effdate DESC, h.jobcode DESC
         LIMIT 1
       ) assignment ON TRUE
       LEFT JOIN job j ON j.jobcode = assignment.jobcode
       LEFT JOIN department d ON d.deptcode = assignment.deptcode
       WHERE ${deletionPredicate}
         AND ($1 = '' OR e.empno ILIKE '%' || $1 || '%'
              OR COALESCE(e.firstname, '') ILIKE '%' || $1 || '%'
              OR COALESCE(e.lastname, '') ILIKE '%' || $1 || '%'
              OR CONCAT_WS(' ', e.firstname, e.lastname) ILIKE '%' || $1 || '%'
              OR CONCAT_WS(' ', e.lastname, e.firstname) ILIKE '%' || $1 || '%')
         AND ($2 = '' OR assignment.deptcode = $2)
         AND ($3 = '' OR assignment.jobcode = $3)
         AND ($4 IN ('', 'deleted') OR ($4 = 'active' AND e.sepdate IS NULL)
                      OR ($4 = 'separated' AND e.sepdate IS NOT NULL))
         AND ($5 = '' OR e.gender = $5)
       ORDER BY e.lastname NULLS LAST, e.firstname NULLS LAST, e.empno`,
      [q, deptcode, jobcode, employmentStatus, employeeGender]
    );
    return res.json({ employees: result.rows });
  } catch (error) {
    next(error);
  }
});

// Basic employee details are visible to HR viewers. The timeline and salary
// require the dedicated View Job History right.
router.get('/:empno/profile', requireAuth, requireView, validateEmployeeNumber, async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT e.empno, e.firstname, e.lastname, e.gender,
              to_char(e.birthdate, 'YYYY-MM-DD') AS birthdate,
              to_char(e.hiredate, 'YYYY-MM-DD') AS hiredate,
              to_char(e.sepdate, 'YYYY-MM-DD') AS sepdate,
              CASE WHEN e.sepdate IS NULL THEN 'active' ELSE 'separated' END AS status,
              assignment.jobcode, j.jobdesc, assignment.deptcode, d.deptname,
              to_char(assignment.effdate, 'YYYY-MM-DD') AS current_effdate,
              to_char(CURRENT_DATE, 'YYYY-MM-DD') AS as_of
       FROM employee e
       LEFT JOIN LATERAL (
         SELECT h.jobcode, h.deptcode, h.effdate
         FROM jobhistory h
         WHERE h.empno = e.empno
           AND h.is_deleted = FALSE
           AND h.effdate <= LEAST(CURRENT_DATE, COALESCE(e.sepdate, CURRENT_DATE))
         ORDER BY h.effdate DESC, h.jobcode DESC
         LIMIT 1
       ) assignment ON TRUE
       LEFT JOIN job j ON j.jobcode = assignment.jobcode
       LEFT JOIN department d ON d.deptcode = assignment.deptcode
       WHERE e.empno = $1 AND e.is_deleted = FALSE`, [req.params.empno]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Employee not found.' });
    const { current_effdate, as_of, ...employee } = result.rows[0];
    const canViewJobHistory = req.currentUser.role === 'superadmin' ||
      hasPermission(req.modulePermissions, 'Human Resources', JOB_HISTORY_RIGHT);
    let jobHistory = null;
    if (canViewJobHistory) {
      const records = await getJobHistory(pool, employee.empno);
      jobHistory = buildTimeline(records, employee, current_effdate, as_of);
    }
    res.set('Cache-Control', 'no-store');
    return res.json({ employee, can_view_job_history: canViewJobHistory, job_history: jobHistory });
  } catch (error) { next(error); }
});

// Editor data is only available to users who may both view and edit employees.
router.get('/:empno/edit', requireAuth, requireView, requireEdit, validateEmployeeNumber, async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT ${EMPLOYEE_FIELDS}
       FROM employee WHERE empno = $1 AND is_deleted = FALSE`, [req.params.empno]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Employee not found.' });
    res.json({ employee: result.rows[0] });
  } catch (error) { next(error); }
});

router.post('/', requireAuth, requireCreate, async (req, res, next) => {
  const input = employeeInput(req.body);
  if (input.error) return res.status(400).json({ error: input.error });
  const e = input.employee;
  try {
    const result = await withAuditTransaction(req.currentUser.user_id, client => client.query(
      `INSERT INTO employee (empno, firstname, lastname, gender, birthdate, hiredate)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING ${EMPLOYEE_FIELDS}`,
      [e.empno, e.firstname, e.lastname, e.gender, e.birthdate, e.hiredate]
    ));
    res.status(201).json({ employee: result.rows[0] });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: 'Employee number already exists.' });
    next(error);
  }
});

router.put('/:empno', requireAuth, requireEdit, validateEmployeeNumber, async (req, res, next) => {
  const input = employeeInput(req.body, req.params.empno);
  if (input.error) return res.status(400).json({ error: input.error });
  const e = input.employee;
  try {
    const outcome = await withAuditTransaction(req.currentUser.user_id, async client => {
      // Lock the employee so a concurrent separation or deletion cannot create
      // conflicting dates while this edit is in progress.
      const existing = await client.query(
        `SELECT to_char(sepdate, 'YYYY-MM-DD') AS sepdate
         FROM employee WHERE empno = $1 AND is_deleted = FALSE FOR UPDATE`, [e.empno]
      );
      if (!existing.rows.length) return { status: 404, error: 'Employee not found.' };
      const { sepdate } = existing.rows[0];
      if (sepdate && ((e.hiredate && e.hiredate > sepdate) || (e.birthdate && e.birthdate > sepdate))) {
        return { status: 400, error: 'Birth and hire dates cannot be after the separation date.' };
      }

      const result = await client.query(
        `UPDATE employee
         SET firstname = $2, lastname = $3, gender = $4, birthdate = $5, hiredate = $6
         WHERE empno = $1 AND is_deleted = FALSE
         RETURNING ${EMPLOYEE_FIELDS}`,
        [e.empno, e.firstname, e.lastname, e.gender, e.birthdate, e.hiredate]
      );

      // Keep the linked login display name synchronized without changing its
      // email, role, status, account permissions or password.
      await client.query(
        `UPDATE users SET full_name = $2, updated_at = NOW()
         WHERE empno = $1 AND full_name IS DISTINCT FROM $2`,
        [e.empno, e.firstname + ' ' + e.lastname]
      );
      return { employee: result.rows[0] };
    });
    if (outcome.error) return res.status(outcome.status).json({ error: outcome.error });
    res.json({ employee: outcome.employee });
  } catch (error) { next(error); }
});

// Every employee lifecycle change uses the same transaction and lock ordering.
const LIFECYCLE_FIELDS = `empno, is_deleted, deleted_at, deleted_by,
  to_char(sepdate, 'YYYY-MM-DD') AS sepdate`;

async function changeEmployeeLifecycle(req, res, next, operation, separationDate = null) {
  try {
    const outcome = await withAuditTransaction(req.currentUser.user_id, async client => {
      // Serialize lifecycle actions so two administrators cannot deactivate
      // each other at the same time using sessions checked before either change.
      await client.query('SELECT pg_advisory_xact_lock(65200305)');
      const actorResult = await client.query(
        `SELECT u.id AS user_id, u.empno, u.role
         FROM users u JOIN employee e ON e.empno = u.empno
         WHERE u.id = $1 AND u.status = 'active'
           AND e.is_deleted = FALSE AND e.sepdate IS NULL`, [req.currentUser.user_id]
      );
      const actor = actorResult.rows[0];
      if (!actor) return { status: 401, error: 'Your employee account is no longer active.' };

      const targetResult = await client.query(
        `SELECT empno, is_deleted,
                to_char(sepdate, 'YYYY-MM-DD') AS sepdate,
                to_char(hiredate, 'YYYY-MM-DD') AS hiredate,
                to_char(birthdate, 'YYYY-MM-DD') AS birthdate
         FROM employee WHERE empno = $1 FOR UPDATE`, [req.params.empno]
      );
      const target = targetResult.rows[0];
      if (!target || (operation === 'restore' ? !target.is_deleted : target.is_deleted)) {
        return { status: 404, error: operation === 'restore' ? 'Deleted employee not found.' : 'Non-deleted employee not found.' };
      }
      if (operation === 'separation' && separationDate === null && target.sepdate === null) {
        return { status: 409, error: 'Employee is not separated.' };
      }
      const deactivating = operation === 'delete' || (operation === 'separation' && separationDate !== null);
      if (deactivating && actor.empno === target.empno) {
        return { status: 409, error: 'You cannot deactivate your own employee record.' };
      }

      // Password resets lock reset tokens before their user account. Take
      // these locks in the same order to avoid a deadlock while revoking access.
      const linkedAccount = (await client.query(
        'SELECT id AS user_id, role FROM users WHERE empno = $1',
        [target.empno]
      )).rows[0];
      if (linkedAccount && ['admin', 'superadmin'].includes(linkedAccount.role) && actor.role !== 'superadmin') {
        return { status: 403, error: 'Only a superadmin may change the employment status of an administrator.' };
      }
      if (linkedAccount) {
        await client.query(
          'SELECT id FROM password_resets WHERE user_id = $1 AND used_at IS NULL ORDER BY id FOR UPDATE',
          [linkedAccount.user_id]
        );
      }
      const linked = linkedAccount && (await client.query(
        'SELECT id AS user_id, role FROM users WHERE id = $1 FOR UPDATE',
        [linkedAccount.user_id]
      )).rows[0];
      if (linked && ['admin', 'superadmin'].includes(linked.role) && actor.role !== 'superadmin') {
        return { status: 403, error: 'Only a superadmin may change the employment status of an administrator.' };
      }
      if (operation === 'separation' && separationDate &&
          ((target.hiredate && separationDate < target.hiredate) ||
           (target.birthdate && separationDate < target.birthdate))) {
        return { status: 400, error: 'Separation date cannot precede birth or hire date.' };
      }

      let result;
      if (operation === 'delete') {
        result = await client.query(
          `UPDATE employee SET is_deleted = TRUE, deleted_at = NOW(), deleted_by = $2
           WHERE empno = $1 AND is_deleted = FALSE RETURNING ${LIFECYCLE_FIELDS}`,
          [target.empno, actor.user_id]
        );
      } else if (operation === 'restore') {
        result = await client.query(
          `UPDATE employee SET is_deleted = FALSE, deleted_at = NULL, deleted_by = NULL
           WHERE empno = $1 AND is_deleted = TRUE RETURNING ${LIFECYCLE_FIELDS}`, [target.empno]
        );
      } else {
        result = await client.query(
          `UPDATE employee SET sepdate = $2
           WHERE empno = $1 AND is_deleted = FALSE RETURNING ${LIFECYCLE_FIELDS}`,
          [target.empno, separationDate]
        );
      }
      // Keep the user account and its existing status/role intact. Revoke
      // credentials on every lifecycle transition, including restoration,
      // so a token/session created by an overlapping request cannot survive
      // reinstatement.
      if (linked) {
        await client.query(
          `DELETE FROM user_sessions WHERE sess -> 'user' ->> 'user_id' = $1`, [String(linked.user_id)]
        );
        await client.query(
          `UPDATE password_resets SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL`, [linked.user_id]
        );
      }
      return { employee: result.rows[0] };
    });
    if (outcome.error) return res.status(outcome.status).json({ error: outcome.error });
    res.json({ employee: outcome.employee });
  } catch (error) {
    if (error.code === '23503') {
      return res.status(409).json({
        error: 'Deactivate this employee only after their active job history and sales have been handled.'
      });
    }
    next(error);
  }
}

router.delete('/:empno', requireAuth, requireDelete, validateEmployeeNumber, (req, res, next) =>
  changeEmployeeLifecycle(req, res, next, 'delete')
);

router.patch('/:empno/restore', requireAuth, requireDelete, validateEmployeeNumber, (req, res, next) =>
  changeEmployeeLifecycle(req, res, next, 'restore')
);

router.patch('/:empno/separation', requireAuth, requireEdit, validateEmployeeNumber, (req, res, next) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      !Object.prototype.hasOwnProperty.call(body, 'sepdate') || Object.keys(body).length !== 1) {
    return res.status(400).json({ error: 'Provide a separation date or null to clear it.' });
  }
  const { sepdate } = body;
  // Existing authentication treats any non-null separation date as ineligible.
  // Reject future dates instead of unexpectedly revoking access early.
  if (sepdate !== null && (!validDate(sepdate) || sepdate > new Date().toISOString().slice(0, 10))) {
    return res.status(400).json({ error: 'Separation date must be a valid date on or before today.' });
  }
  return changeEmployeeLifecycle(req, res, next, 'separation', sepdate);
});

module.exports = router;
