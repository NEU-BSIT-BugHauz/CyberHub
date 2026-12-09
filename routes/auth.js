
const crypto = require('crypto');
const { promisify } = require('util');
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { pool } = require('../config/db');

const {
  requireAuth,
  requireAdmin,
} = require('../middleware/auth');

const {
  getUserPermissions,
} = require('../services/permissionService');

const router = express.Router();
const scrypt = promisify(crypto.scrypt);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await scrypt(password, salt, 64);

  return `${salt}:${derived.toString('hex')}`;
}

async function verifyPassword(password, storedHash) {
  const [salt, originalHash] = String(storedHash || '').split(':');

  if (!salt || !originalHash || !/^[a-f0-9]{128}$/i.test(originalHash)) {
    return false;
  }

  const originalBuffer = Buffer.from(originalHash, 'hex');
  const derived = await scrypt(password, salt, 64);

  return crypto.timingSafeEqual(originalBuffer, derived);
}

function sanitizeUser(user) {
  return {
    user_id: user.user_id,
    empno: user.empno,
    full_name: user.full_name ||
      `${user.firstname || ''} ${user.lastname || ''}`.trim(),
    email: user.email,
    role: user.role,
    status: user.status,
    must_set_password: user.must_set_password,
  };
}

async function getEmployee(empno) {
  const result = await pool.query(
    `SELECT empno, firstname, lastname, sepdate, is_deleted
     FROM employee
     WHERE empno = $1`,
    [empno]
  );

  return result.rows[0] || null;
}

const registrationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many registration attempts. Please try again later.' },
});

// REGISTER
router.post('/register', registrationLimiter, async (req, res, next) => {
  try {
    const empno = String(req.body.empno || '').trim().toUpperCase();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!/^[A-Za-z0-9]{5}$/.test(empno)) {
      return res.status(400).json({
        error: 'A valid 5-character employee number is required.',
      });
    }

    if (!EMAIL_REGEX.test(email) || email.length > 190) {
      return res.status(400).json({
        error: 'Please provide a valid email address.',
      });
    }

    if (password.length < 8 || password.length > 128 || !password.trim()) {
      return res.status(400).json({
        error: 'Password must be 8 to 128 characters and not blank.',
      });
    }

    const employee = await getEmployee(empno);
    if (employee && (employee.sepdate || employee.is_deleted)) {
      return res.status(404).json({
        error: 'Employee not found or no longer eligible for registration.',
      });
    }

    // Existing employees keep their authoritative HR name. New employee
    // requests are staged on a pending user, not inserted into HR until approval.
    const firstname = typeof req.body.firstname === 'string' ? req.body.firstname.trim() : '';
    const lastname = typeof req.body.lastname === 'string' ? req.body.lastname.trim() : '';
    if (!employee && (!firstname || firstname.length > 15 || !lastname || lastname.length > 15)) {
      return res.status(400).json({
        error: 'New employees must enter first and last names (1–15 characters each).',
      });
    }
    const fullName = employee
      ? [employee.firstname, employee.lastname].filter(Boolean).join(' ').trim()
      : firstname + ' ' + lastname;
    if (!fullName) {
      return res.status(400).json({ error: 'Employee name is incomplete.' });
    }
    const passwordHash = await hashPassword(password);

    const result = employee
      ? await pool.query(
        `INSERT INTO users
          (full_name, empno, email, password_hash, role, status, must_set_password, registration_requires_approval)
         VALUES ($1, $2, $3, $4, 'user', 'pending', FALSE, TRUE)
         RETURNING id AS user_id, empno, full_name, email,
                   role, status, must_set_password`,
        [fullName, employee.empno, email, passwordHash]
      )
      : await pool.query(
        `INSERT INTO users
          (full_name, email, password_hash, role, status, must_set_password,
           requested_empno, requested_firstname, requested_lastname, registration_requires_approval)
         VALUES ($1, $2, $3, 'user', 'pending', FALSE, $4, $5, $6, TRUE)
         RETURNING id AS user_id, requested_empno AS empno, full_name, email,
                   role, status, must_set_password`,
        [fullName, email, passwordHash, empno, firstname, lastname]
      );
    if (!result.rows[0]) {
      return res.status(409).json({
        error: 'This email address or employee number is already registered.',
      });
    }

    const user = result.rows[0];

    return res.status(201).json({
      message:
        'Registration submitted. Your account is pending superadmin approval.',
      user: sanitizeUser(user),
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        error: 'This email address or employee number is already registered.',
      });
    }

    return next(err);
  }
});

// LOGIN
router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({
        error: 'Email and password are required.',
      });
    }

    const result = await pool.query(
      `SELECT
          u.id AS user_id,
          u.empno,
          u.full_name,
          u.email,
          u.password_hash,
          u.role,
          u.status,
          u.must_set_password,
          e.firstname,
          e.lastname
       FROM users u
       LEFT JOIN employee e ON e.empno = u.empno
       WHERE LOWER(u.email) = $1
         AND ((e.empno IS NOT NULL AND e.sepdate IS NULL AND e.is_deleted = FALSE)
              OR (u.empno IS NULL AND u.requested_empno IS NOT NULL
                  AND u.status IN ('pending', 'blocked')))`,
      [email]
    );

    const user = result.rows[0];

    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return res.status(401).json({
        error: 'Invalid email or password.',
      });
    }

    if (user.status !== 'active') {
      return res.status(403).json({
        error: user.status === 'pending'
          ? 'Your account is awaiting superadmin approval.'
          : 'Your account is blocked.',
      });
    }

    await new Promise((resolve, reject) => {
      req.session.regenerate((err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    req.session.user = sanitizeUser(user);

    return res.json({
      message: 'Login successful.',
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
});

// CURRENT USER AND MODULE PERMISSIONS
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = req.currentUser
      ? sanitizeUser(req.currentUser)
      : req.session.user;

    const permissions = await getUserPermissions(
      user.user_id,
      user.role
    );

    return res.json({
      user,
      permissions,
    });
  } catch (err) {
    return next(err);
  }
});

// LOGOUT
router.post('/logout', requireAuth, (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);

    res.clearCookie('sid', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    });

    return res.json({
      message: 'Logout successful.',
    });
  });
});

// PROTECTED PENDING ACCOUNTS
router.get('/pending', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT
          u.id AS user_id,
          COALESCE(u.empno, u.requested_empno) AS empno,
          u.full_name,
          u.email,
          u.role,
          u.status,
          u.created_at,
          u.must_set_password
       FROM users u
       WHERE u.status = 'pending'
       ORDER BY u.created_at ASC`
    );

    const users = result.rows.map(sanitizeUser);

    return res.json({
      count: users.length,
      users,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
