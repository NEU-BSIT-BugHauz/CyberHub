# Test Cases: Department & Job Modules (S3-TST-01)

- **Target Environment:** https://cyberhub-team.vercel.app
- **Sprint / Week:** Sprint 3 / Week 5
- **Role:** Tester (QA)

## 1. Departments Module Test Cases
- **TC-DEP-01 (List & Empty State):** Opening Human Resources (Superadmin) fetches /api/departments (departments?search= and departments) and displays No departments found. cleanly when no rows exist.
- **TC-DEP-02 (Create Department — Valid Input):** Clicking **Add Department**, entering valid code and name, and clicking **Save Department** creates the record, shows confirmation, and renders the row under CODE / NAME with **Edit** and **Delete** actions.
- **TC-DEP-03 (Create Department — Required & Duplicate Validation):** Leaving required fields blank triggers validation (Please fill out this field.), and duplicate department codes/names are rejected cleanly without server errors.
- **TC-DEP-04 (Search & Reset Departments):** Filtering via **Search departments** (Department code or name) + **Search** narrows results accurately, and **Reset** restores the full list.
- **TC-DEP-05 (Edit & Delete / Child-Record Guard):** **Edit** updates department details cleanly; **Delete** removes/deactivates unreferenced departments and blocks deleting departments referenced by employees or dependent records.

## 2. Jobs Module Test Cases
- **TC-JOB-01 (List & Empty State):** Opening Human Resources (Superadmin) fetches /api/jobs (jobs?search= and jobs) and displays No jobs found. cleanly when no rows exist.
- **TC-JOB-02 (Create Job — Valid Input):** Clicking **Add Job**, entering valid code and description, and clicking **Save Job** creates the record, resets the inline form, and renders the row under CODE / DESCRIPTION with row actions.
- **TC-JOB-03 (Create Job — Required & Duplicate Validation):** Leaving required fields blank triggers validation, and duplicate job codes/descriptions are rejected cleanly without server errors.
- **TC-JOB-04 (Search & Reset Jobs):** Filtering via **Search jobs** (Job code or description) + **Search** narrows results accurately, and **Reset** restores the full list.
- **TC-JOB-05 (Edit & Delete / Child-Record Guard):** Editing a job updates its details cleanly; deleting an unreferenced job succeeds while deleting a job referenced by employees or job history is blocked cleanly.

## Live Verification Notes (S3-TST-01 — Sprint 3 / Week 5)
- **Target Environment:** https://cyberhub-team.vercel.app (Chrome DevTools: Network & Console)
- **Verified Live (Danreih Laraza — Superadmin):**
  - Signed in (login 200, me 200) and opened **Human Resources** with **Module Access** (View, Create, Edit, Delete, View Job History) all Allowed.
  - Observed initial empty states (No departments found. and No jobs found.) alongside network calls for departments?search=, jobs?search=, departments, jobs, and employees?search=&departme... (304) with zero console errors.
  - Verified required-field validation (Please fill out this field.) when submitting empty **Department code**.
  - Verified valid creation flow on **Departments** (Department created. banner and row 123 / Lux rendered with **Edit** and **Delete** buttons) and on **Jobs** (create flow succeeded and returned the inline form to **Add Job**).
- **Pending Live Checks:** Duplicate-code rejection, **Search** / **Reset**, **Edit**, and **Delete** (including child-record delete guards) on both **Departments** and **Jobs**.
