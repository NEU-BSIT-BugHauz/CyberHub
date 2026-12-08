# Test Cases: Employee & Job History (S3-TST-02 / S3-TST-03)

- **Target Environment:** https://cyberhub-team.vercel.app
- **Sprint / Week:** Sprint 3 / Weeks 5–6
- **Role:** Tester (QA)

## 1. Employee List, Profile, Create, Edit & Soft-Delete (S3-TST-02)
- **TC-EMP-01 (Employee List & Count):** Opening Human Resources (Superadmin) fetches employee records and renders **Employee Records** (11 employees observed initially) with search/filter controls and Search / Reset / Refresh.
- **TC-EMP-02 (Search & Filter Employees):** Filtering by employee number, name, department, job, employment status, or gender narrows rows cleanly and restores via Reset / Refresh.
- **TC-EMP-03 (Employee Profile & Job Timeline View):** Clicking **View Profile** opens **Employee Profile** (Employee information, **Job Timeline**, Manage Job History, Refresh, Close).
- **TC-EMP-04 (Create Employee — Valid Input):** Clicking **Add Employee** with valid required fields creates the employee (200/201) and updates **Employee Records**.
- **TC-EMP-05 (Create Employee — Required & Duplicate Validation):** Blank required fields or duplicate employee numbers are rejected cleanly without server errors.
- **TC-EMP-06 (Edit Employee & Account Link):** Clicking **Edit** opens the inline edit form focused on **First name**; saving updates employee fields and pp_user (empno) account linkage (EMP11 on Paul George).
- **TC-EMP-07 (Separation Date & Soft Delete Behavior):** **Separation Date** opens a dd/mm/yyyy input noting login access ends immediately; **Delete** prompts Soft-delete employee <ID>? Their login access will end, but their records will be preserved. and preserves historical records, while restricted/child-record rows behave cleanly without 500 errors.

## 2. Job History: Effective Date & Salary (S3-TST-03)
- **TC-JH-01 (Open Job History & Empty State):** Opening **Job History** displays Add Assignment, Refresh, Close, table columns (EFFECTIVE DATE, JOB, DEPARTMENT, SALARY, ACTIONS), and No job history records yet. when empty.
- **TC-JH-02 (Create Valid Job History Assignment):** Entering a valid Effective date (dd/mm/yyyy), Job, Department, and Salary and clicking **Save Assignment** returns 201 on job-history, shows Assignment added., renders the row, and updates **Job Timeline**.
- **TC-JH-03 (Duplicate Effective Date Rejection):** Saving a job history entry with an already-used effective date for the same employee is rejected cleanly without duplicate rows or 500 errors.
- **TC-JH-04 (Missing / Invalid Effective Date Validation):** Submitting an empty or invalid Effective date is blocked cleanly without saving an incomplete record.
- **TC-JH-05 (Salary Validation):** Submitting a blank Salary triggers Please fill out this field. without sending a request; non-numeric, zero, or negative Salary values are validated cleanly without server errors.
- **TC-JH-06 (Edit, Delete & Current Assignment Sync):** Editing or deleting a job history row (Edit and Delete actions) updates **Employee Job History** and **Job Timeline**, and verifies how scheduled vs. effective-dated assignments affect Current job and Current department.

## Live Verification Notes (S3-TST-02 & S3-TST-03)
- **Target Environment:** https://cyberhub-team.vercel.app (Danreih Laraza — Superadmin, Chrome DevTools: Network & Console)
- **Verified Live:**
  - Observed **Employee Records** (11 employees), **Employee Profile** (EMP02 — Elias Asne and EMP07 — Danreih Laraza), inline **Edit** focusing **First name**, **Separation Date** (EMP08), soft-delete prompt (EMP10), and **User Management** (4 manageable accounts, EMP11 block/unblock flow).
  - Created job WORM (Cleaning), tested **Search jobs** (Worm) and inline edit fields, and opened **Employee Job History** on EMP07 — Danreih Laraza.
  - Triggered Please fill out this field. on blank Salary (17/12/2026, WORM — Cleaning, 123 — lux), then saved a valid assignment (1234 -> Assignment added., job-history 201 then 200, profile 200, row 2026-12-17 / Cleaning / lux / 1,234.00 shown with Edit and Delete, and **Job Timeline** showing Initial assignment with Scheduled badge while Current job and Current department stayed Unassigned).
- **Pending Live Checks:** Duplicate effective-date rejection, missing/invalid Effective date, zero/negative Salary, and **Edit** / **Delete** on the EMP07 job history row.
