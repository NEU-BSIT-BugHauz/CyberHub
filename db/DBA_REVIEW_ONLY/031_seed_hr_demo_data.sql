-- 031_seed_hr_demo_data.sql
-- S3-DBA-05: Seed HR demo data for department, job, employee, and jobhistory

BEGIN;

-- 1. Seed Departments (deptcode VARCHAR(3), deptname VARCHAR(20))
INSERT INTO department (deptcode, deptname)
VALUES
    ('IT',  'Info Technology'),
    ('HR',  'Human Resources'),
    ('FIN', 'Finance & Acctg'),
    ('OPS', 'Store Operations'),
    ('SLS', 'Sales & Marketing')
ON CONFLICT (deptcode) DO UPDATE
SET deptname = EXCLUDED.deptname;

-- 2. Seed Jobs (jobcode VARCHAR(4), jobdesc VARCHAR(20))
INSERT INTO job (jobcode, jobdesc)
VALUES
    ('ADMN', 'System Administrator'),
    ('DEV',  'Software Developer'),
    ('HRSP', 'HR Specialist'),
    ('ACCT', 'Accountant'),
    ('SLSR', 'Sales Representative'),
    ('OPSM', 'Operations Manager')
ON CONFLICT (jobcode) DO UPDATE
SET jobdesc = EXCLUDED.jobdesc;

-- 3. Seed Demo Employees (EMP06..EMP10; EMP01..EMP05 already seeded in 010)
--    Respects empno VARCHAR(5), firstname VARCHAR(15), lastname VARCHAR(15), gender ('M'/'F')
INSERT INTO employee (
    empno,
    firstname,
    lastname,
    gender,
    birthdate,
    hiredate,
    sepdate,
    is_deleted
)
VALUES
    ('EMP06', 'Clarissa', 'Mendoza',   'F', DATE '1996-04-18', DATE '2024-02-01', NULL,              FALSE),
    ('EMP07', 'Rafael',   'Villanueva','M', DATE '1994-09-12', DATE '2023-06-15', NULL,              FALSE),
    ('EMP08', 'Bianca',   'Soriano',   'F', DATE '1998-11-03', DATE '2025-01-10', NULL,              FALSE),
    ('EMP09', 'Gabriel',  'Navarro',   'M', DATE '1992-07-25', DATE '2022-08-01', DATE '2026-08-31', FALSE),
    ('EMP10', ' Katrina', 'Reyes',     'F', DATE '1999-02-14', DATE '2025-03-01', NULL,              FALSE)
ON CONFLICT (empno) DO UPDATE
SET
    firstname  = TRIM(EXCLUDED.firstname),
    lastname   = TRIM(EXCLUDED.lastname),
    gender     = EXCLUDED.gender,
    birthdate  = EXCLUDED.birthdate,
    hiredate   = EXCLUDED.hiredate,
    sepdate    = EXCLUDED.sepdate,
    is_deleted = EXCLUDED.is_deleted;

-- Clean leading space on EMP10 if inserted
UPDATE employee SET firstname = 'Katrina' WHERE empno = 'EMP10';

-- 4. Seed Job History progressions (one assignment per employee per effective date)
INSERT INTO jobhistory (
    empno,
    jobcode,
    deptcode,
    effdate,
    salary
)
VALUES
    -- Superadmin team leads (EMP01..EMP05) initial IT assignments
    ('EMP01', 'ADMN', 'IT',  DATE '2024-01-15', 55000.00),
    ('EMP02', 'DEV',  'IT',  DATE '2024-01-15', 50000.00),
    ('EMP03', 'DEV',  'IT',  DATE '2024-01-15', 50000.00),
    ('EMP04', 'DEV',  'IT',  DATE '2024-01-15', 50000.00),
    ('EMP05', 'DEV',  'IT',  DATE '2024-01-15', 50000.00),

    -- EMP06: Clarissa Mendoza (HR Specialist -> Salary Adjustment)
    ('EMP06', 'HRSP', 'HR',  DATE '2024-02-01', 32000.00),
    ('EMP06', 'HRSP', 'HR',  DATE '2025-02-01', 36000.00),

    -- EMP07: Rafael Villanueva (Sales Rep -> Transfer/Promotion to Operations Manager)
    ('EMP07', 'SLSR', 'SLS', DATE '2023-06-15', 28000.00),
    ('EMP07', 'SLSR', 'SLS', DATE '2024-06-15', 31500.00),
    ('EMP07', 'OPSM', 'OPS', DATE '2025-07-01', 45000.00),

    -- EMP08: Bianca Soriano (Accountant)
    ('EMP08', 'ACCT', 'FIN', DATE '2025-01-10', 34000.00),

    -- EMP09: Gabriel Navarro (Separated employee history)
    ('EMP09', 'SLSR', 'SLS', DATE '2022-08-01', 26000.00),
    ('EMP09', 'SLSR', 'SLS', DATE '2024-01-01', 29500.00)
    -- EMP10 intentionally left with no jobhistory row to test unassigned employee views
ON CONFLICT (empno, effdate) DO UPDATE
SET
    jobcode  = EXCLUDED.jobcode,
    deptcode = EXCLUDED.deptcode,
    salary   = EXCLUDED.salary;

COMMIT;
