# S4-SM-03: Release Checklist and Demo Script

**Project:** HOPE, Inc. ERP (`NEU-BSIT-BugHauz/CyberHub`)  
**Sprint:** Sprint 4 — Final Release Preparation (Project Week 8 / Sprint Day 8)  
**Role:** Scrum Master  

---

## Part A: Pre-Release Verification Checklist

### 1. Database & Environment Readiness (`S4-DBA-06`)
* [x] Fresh database builds cleanly from migration scripts without Docker (`S1-DBA-01`–`05`).
* [x] Seeded superadmin accounts, 5 modules (`Customer`, `Product`, `Human Resources`, `Sales`, `Reports`), and 36-right catalogue verified (`S1-DBA-05`).
* [x] Referential integrity and child-record delete blocks verified across Customer, Product, Employee, Department, Job, and Sales (`S2-DBA-04`, `S3-DBA-04`, `S4-DBA-05`).
* [x] Backup/restore script tested and documented (`S3-DBA-06`, `S4-DBA-06`).

### 2. Core Functional & Security Checks
* [x] Auth flow: user registration (pending state), superadmin approval, first-login set-password, password reset token expiry/reuse, and blocked-user login prevention (`S1-DEV-02`–`06`).
* [x] Per-action rights (`36` rights) enforced on both UI (sidebar/buttons) and server endpoints, with changes logged to `audit_log` (`S1-DEV-07`–`08`, `S2-DEV-08`, `S3-DEV-08`, `S4-DEV-07`).
* [ ] Superadmin Audit Log viewer (`S4-DEV-08`) merged and verified against `S4-DBA-04` filters.
* [ ] Full end-to-end and regression test sign-off completed (`S4-TST-04`–`06`).

### 3. Repository & Grading Tracker Hygiene
* [ ] All feature/doc/test branches merged into `main` with clean build status.
* [ ] `BUGHAWS of HOPE_Sprint_Task_Plan_revised.xlsx` updated:
  * [ ] All 120 rows have team member names in **Column E (`Assigned to (name)`)**.
  * [ ] Completed tasks marked **`Merged`** in **Column H (`Status`)**.
  * [ ] Valid GitHub PR/commit links pasted in **Column I (`PR link`)**.

---

## Part B: Final Live Demo Script (10–12 Minutes)

1. **Authentication, User Approval & Per-Action Rights (2 mins) — `Developer / Tester`**
   * Register a new user account -> show `pending` status blocking login.
   * Log in as `Superadmin` -> approve the user, assign selective per-action rights in the Rights dialog, and show the corresponding entry in `audit_log` (`S1-DEV-05`–`07`, `S4-DEV-08`).
   * Log in as the restricted user -> demonstrate dynamic sidebar/module tiles and server-side permission enforcement (`S1-DEV-08`).
2. **Customer, Product & Effective-Dated Price History (2.5 mins) — `Developer / DB Admin`**
   * Create/edit a Customer (`payTerms` validation) and attempt deleting a customer with active sales to demonstrate child-record protection (`S2-DEV-01`–`03`, `S2-DBA-04`).
   * Open a Product -> add/edit price history entries with different effective dates and show automatic current-price resolution (`S2-DEV-07`–`08`).
3. **Human Resources & Job Timeline Visibility (2.5 mins) — `Developer / UI/UX`**
   * Show Department/Job CRUD and an Employee Profile with chronological promotion/transfer timeline (`S3-DEV-01`–`07`).
   * Switch to a user lacking `View Job History` -> verify salary and job history details are hidden on both UI and server (`S3-DEV-08`).
4. **Sales Transactions, Payments & Soft Delete/Restore (2.5 mins) — `Developer`**
   * Create a New Sale -> add line items and show unit prices auto-filling from price history **as of the sales date** (`S4-DEV-01`–`02`).
   * Record a partial payment -> show real-time balance update per transaction and per customer (`S4-DEV-03`, `S4-DEV-06`).
   * Soft-delete a sale transaction, display its deleted status/stamp, and restore it (`S4-DEV-07`).
5. **Seven Analytical Reports & Print / Save as PDF (2 mins) — `Developer / Scrum Master`**
   * Run `Product Master List`, `Active Employees`, `All Employees`, and `Employee Job History` (`S4-DEV-04`).
   * Run `Top Customers`, `Top Products`, and `Top Sales` with custom date range and `Top N` filters, demonstrate per-report permission gating, and trigger **Print / Save as PDF** (`S4-DEV-05`).