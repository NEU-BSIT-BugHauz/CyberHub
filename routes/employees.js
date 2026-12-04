const express = require('express');
const { pool } = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { requireModulePermission } = require('../services/permissionService');

const router = express.Router();
const requireView = requireModulePermission('Human Resources', 'can_view');

router.get('/', requireAuth, requireView, async (req, res, next) => {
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
    if (!['', 'active', 'separated'].includes(employmentStatus)) {
      return res.status(400).json({ error: 'Invalid employment status.' });
    }
    if (!['', 'M', 'F'].includes(employeeGender)) {
      return res.status(400).json({ error: 'Invalid gender filter.' });
    }

    // The most recent effective job is the current assignment. No salary or
    // history records are returned by this list, including for superadmins.
    // Include unassigned employees via the LEFT JOIN.
    const result = await pool.query(
      `SELECT e.empno, e.firstname, e.lastname, e.gender,
              to_char(e.hiredate, 'YYYY-MM-DD') AS hiredate,
              to_char(e.sepdate, 'YYYY-MM-DD') AS sepdate,
              CASE WHEN e.sepdate IS NULL THEN 'active' ELSE 'separated' END AS status,
              assignment.jobcode, j.jobdesc, assignment.deptcode, d.deptname
       FROM employee e
       LEFT JOIN LATERAL (
         SELECT h.jobcode, h.deptcode
         FROM jobhistory h
         WHERE h.empno = e.empno
           AND h.effdate <= LEAST(CURRENT_DATE, COALESCE(e.sepdate, CURRENT_DATE))
         ORDER BY h.effdate DESC, h.jobcode DESC
         LIMIT 1
       ) assignment ON TRUE
       LEFT JOIN job j ON j.jobcode = assignment.jobcode
       LEFT JOIN department d ON d.deptcode = assignment.deptcode
       WHERE e.is_deleted = FALSE
         AND ($1 = '' OR e.empno ILIKE '%' || $1 || '%'
              OR COALESCE(e.firstname, '') ILIKE '%' || $1 || '%'
              OR COALESCE(e.lastname, '') ILIKE '%' || $1 || '%'
              OR CONCAT_WS(' ', e.firstname, e.lastname) ILIKE '%' || $1 || '%'
              OR CONCAT_WS(' ', e.lastname, e.firstname) ILIKE '%' || $1 || '%')
         AND ($2 = '' OR assignment.deptcode = $2)
         AND ($3 = '' OR assignment.jobcode = $3)
         AND ($4 = '' OR ($4 = 'active' AND e.sepdate IS NULL)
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

module.exports = router;
