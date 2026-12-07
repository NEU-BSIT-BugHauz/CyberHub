# S3-SM-05: Sprint 3 Review and Retrospective Report

**Project:** HOPE, Inc. ERP (`NEU-BSIT-BugHauz/CyberHub`)  
**Sprint:** Sprint 3 Close (Project Week 6 / Sprint Day 10)  
**Role:** Scrum Master  

---

## Part A: Sprint 3 Review Summary

### Sprint Goal Achievement
**Status: Functionally Complete (Pending Final QA Sign-Off & UI/UX PR Merges)**  
100% of Developer PRs (`S3-DEV-01`–`08`) and DB Admin PRs (`S3-DBA-01`–`06`) for the Human Resources module have been merged into `main`.

### Completed & Demoed Deliverables
* **Organization & Employee Management (`S3-DEV-01`–`05`, `S3-DBA-01`, `S3-DBA-03`–`05`):**
  * Department and Job list views with full CRUD and active child-record deletion guards.
  * Employee directory with search/filtering, create/edit forms, soft delete/restore, and separation date tracking.
  * Database linkage between `app_user.empno` and `employee` records plus seeded HR demo data.
* **Job History & Compensation Security (`S3-DEV-06`–`08`, `S3-DBA-02`, `S3-DBA-06`):**
  * Promotion and transfer management (add, edit, delete with effective date and salary) with duplicate effective-date validation.
  * Employee profile view featuring a chronological job timeline.
  * Server-side and UI restriction of job history and salary data gated behind the `View Job History` permission.

### Carryover & Focus Entering Sprint 4
* **QA Verification (`S3-TST-01`–`06` & prior QA backlog):** Functional HR tests, salary visibility checks, and cross-sprint regression must be executed alongside Sprint 4 Sales/Reports verification.
* **UI/UX PR Closure (`S3-UIX-01`–`05`):** Merge remaining HR wireframe, timeline component, and usability review files in `.github/uix/`.

---

## Part B: Sprint 3 Retrospective Report

### What Went Well (Keep)
* **Consistent 100% Engineering & DB Delivery:** Developers and DB Admin maintained a spotless 100% on-time merge streak across Sprints 1, 2, and 3 (`42 / 42` combined PRs merged).
* **Zero Mid-Sprint Scope Creep:** Locking Change Log adjustments (`S3-DEV-06`, `S3-DEV-08`) before kickoff kept HR implementation smooth and predictable.

### What Didn't Go Well (Stop / Fix)
* **Growing Non-Dev PR Gap:** While code and database migrations merged on time, Tester (`0/6` merged in Sprint 3) and UI/UX (`0/5` merged in Sprint 3) fell behind on closing out PRs in GitHub.
* **Tracker Maintenance Lag:** Commit/PR links are still missing on DB Admin, Tester, and UI/UX rows in the Excel workbook.

### Action Items for Sprint 4 (Start — Final Sprint)
1. **Complete `S4-DEV-08` (Audit Log Viewer) by Sprint 4 Day 7 (`Owner: Developer`):** Finish the sole remaining unmerged Developer task (`S4-DEV-08`) early so full end-to-end testing (`S4-TST-04`) is unblocked.
2. **Batch-Close QA & UI/UX PRs (`Owner: Tester + UI/UX Designer`):** Submit consolidated test reports and UI review PRs on GitHub so `Merged` statuses and PR links are recorded before the Week 8 deadline.
3. **Run Full Tracker & Repository Audit on Day 9 (`Owner: Scrum Master`):** Verify all 120 rows in `BUGHAWS of HOPE_Sprint_Task_Plan_revised.xlsx` have assigned member names, accurate statuses, and valid PR links ahead of final submission (`S4-SM-05`).