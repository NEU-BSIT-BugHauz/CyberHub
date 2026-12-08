# Test Cases: Employee Module (S3-TST-02)

- **Target Environment:** https://cyberhub-team.vercel.app
- **Sprint / Week:** Sprint 3 / Week 5
- **Role:** Tester (QA)

## 1. Employee List, Search & Profile Test Cases
- **TC-EMP-01 (Employee List & Count):** Opening Human Resources (Superadmin) fetches employee records and renders the **Employee Records** table/count (11 employees observed initially) with filters (Search employees, Department, Job, Employment status, Gender) and Search / Reset / Refresh controls.
- **TC-EMP-02 (Search & Filter Employees):** Searching or filtering employees by employee number, name, department, job, employment status, or gender narrows matching rows cleanly and restores the full list via Reset / Refresh.
- **TC-EMP-03 (Employee Profile & Job Timeline View):** Clicking **View Profile** displays the **Employee Profile** card (Employee information plus **Job Timeline**, Manage Job History, Refresh, and Close) without broken fields or console errors.

## 2. Create, Update, Separation, Soft Delete & Job History Test Cases
- **TC-EMP-04 (Create Employee — Valid Input):** Clicking **Add Employee** with valid required fields (Employee number, First name, Last name, Gender, Birth date, Hire date) creates the employee (200/201) and updates **Employee Records**.
- **TC-EMP-05 (Create Employee — Required & Duplicate Validation):** Submitting blank required fields or duplicate employee numbers is rejected cleanly without server errors or partial records.
- **TC-EMP-06 (Edit Employee & Account Link):** Clicking **Edit** opens the inline edit form focused on **First name**; saving updates employee details and pp_user (empno) account linkage (EMP11 on Paul George in **User Management**) cleanly.
- **TC-EMP-07 (Separation Date & Soft Delete Behavior):** Clicking **Separation Date** opens a dd/mm/yyyy input warning that login access ends immediately; clicking **Delete** prompts Soft-delete employee <ID>? Their login access will end, but their records will be preserved. and preserves historical records on confirmation, while restricted rows (such as EMP07 where **Delete** is omitted) or child records behave cleanly without 500 errors.
- **TC-EMP-08 (Employee Job History Drawer / Panel):** Clicking **Job History** opens **Employee Job History** (Add Assignment, Refresh, Close, table with EFFECTIVE DATE, JOB, DEPARTMENT, SALARY, ACTIONS, and inline **Add Assignment** form with Effective date, Job, Department, Salary, Save Assignment, Cancel).

## Live Verification Notes (S3-TST-02 — Sprint 3 / Week 5)
- **Target Environment:** https://cyberhub-team.vercel.app (Danreih Laraza — Superadmin)
- **Verified Live:**
  - **Employee Records (11 employees):** Observed rows EMP02, EMP06, EMP03, EMP09, EMP01, EMP10, EMP11, EMP07, EMP05, EMP04, EMP08, filter controls, and row actions (View Profile, Edit, Separation Date, Delete, Job History—noting EMP07 omits Delete).
  - **Employee Profile (EMP02 — Elias Asne):** Verified profile card (Active, Manage Job History, Refresh, Close), fields (EMP02, Elias, Asne, Male, 2003-01-01, 2026-11-23, —, Unassigned, Unassigned), and **Job Timeline** (No job history has been recorded.).
  - **Edit Form Behavior:** Confirmed clicking **Edit** opens the inline edit form and focuses **First name** (Employee number, First name, Last name, Gender, Birth date, Hire date, Save Employee, Cancel).
  - **Separation Date & Soft Delete Prompts:** Confirmed **Separation Date** (EMP08) opens a dd/mm/yyyy field noting login access ends immediately (Save Separation Date, Cancel), and **Delete** (EMP10) prompts Soft-delete employee EMP10? Their login access will end, but their records will be preserved..
  - **Employee Job History (EMP02 — Elias Asne):** Confirmed empty state (No job history records yet.) and inline **Add Assignment** form (Effective date dd/mm/yyyy, Job, Department, Salary, Save Assignment, Cancel).
  - **User Management (4 manageable accounts):** Verified EMP11 (Paul George) alongside N/A accounts, **Edit User** fields, block prompt, and User blocked successfully. status update to Blocked (Unblock shown).
- **Pending Live Checks:** Saving **Edit** / **Separation Date** / **Add Assignment** changes, confirming soft-delete persistence, checking child-record delete guards, and restoring Paul George (EMP11) to Active if needed.
