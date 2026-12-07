# S2-SM-05: Sprint 2 Review and Retrospective Report

**Project:** HOPE, Inc. ERP (`NEU-BSIT-BugHauz/CyberHub`)  
**Sprint:** Sprint 2 Close (Project Week 4 / Sprint Day 10)  
**Role:** Scrum Master  

---

## Part A: Sprint 2 Review Summary

### Sprint Goal Achievement
**Status: Functionally Complete (Pending Final QA Sign-Off & Board Link Updates)**  
100% of Developer PRs (`S2-DEV-01`–`08`) and DB Admin PRs (`S2-DBA-01`–`06`) for the Customer and Product modules have been merged into `main`.

### Completed & Demoed Deliverables
* **Customer Module (`S2-DEV-01`–`03`, `S2-DBA-01`, `S2-DBA-03`–`04`):**
  * Permission-checked customer list with search and filtering.
  * Customer create/edit forms with database-level `payTerms` validation constraints.
  * Soft delete and restore workflow with active child-record protection.
* **Product & Price History Module (`S2-DEV-04`–`08`, `S2-DBA-02`, `S2-DBA-05`–`06`):**
  * Product CRUD with unit validation and indexed search performance tuning.
  * Effective-dated price history management (add, edit, and delete price records).
  * Automated current-price display on product pages and per-action permission enforcement (`Add`/`Edit`/`Delete`) across both modules.
* **Core QA Test Suites (`S2-TST-01`–`03`):**
  * Functional test cases merged for Customer, Product/Price History, and soft-delete referential integrity rules.

### Carryover & Action Watchlist for Sprint 3 (`S3-SM-02`)
* **QA Verification (`S2-TST-04`, `S2-TST-05`, `S2-TST-06`):** Per-right permission testing, Sprint 1 regression, and bug fix verification remain `Not started` and must close early in Sprint 3.
* **Board Hygiene:** Populate Column E (`Assigned to (name)`) and paste GitHub PR URLs for all non-developer roles in `BUGHAWS of HOPE_Sprint_Task_Plan_revised.xlsx`.

---

## Part B: Sprint 2 Retrospective Report

### What Went Well (Keep)
* **100% Engineering & Database Delivery:** All 8 Developer PRs and 6 DB Admin PRs merged on schedule with full commit traceability on GitHub.
* **Proactive Change Log Alignment:** Updating `S2-DEV-07`, `S2-DEV-08`, and `S2-TST-04` before kickoff eliminated mid-sprint rework on per-action rights and price history editing.

### What Didn't Go Well (Stop / Fix)
* **QA Carryover Accumulation:** Entering Sprint 2 with 3 `In progress` QA tasks from Sprint 1 (`S1-TST-04`–`06`) caused Sprint 2's end-of-sprint test tasks (`S2-TST-04`–`06`) to remain `Not started`.
* **Delayed Board Updates for Non-Dev Roles:** UI/UX tasks (`S2-UIX-01`–`05`) stayed `In progress` even after developers built the screens, skewing burndown visibility.

### Action Items for Sprint 3 (Start)
1. **Clear QA Backlog by Sprint 3 Day 2 (`Owner: Tester + Scrum Master`):** Use Sprint 3 Days 1–2 (`S3-SM-02`) to close `S1-TST-04`–`06` and `S2-TST-04`–`06` before starting HR module test cases (`S3-TST-01`).
2. **Enforce Same-Day PR Link & Status Updates (`Owner: Scrum Master`):** Require every role to paste their GitHub PR link and update `Status` to `Merged` on the task due date, and ensure all member names are filled in Column E.
3. **Front-Load HR UI/UX & Permission Specs (`Owner: UI/UX Designer + Developer`):** Merge `S3-UIX-01`–`03` (Department, Job, Employee, and Job Timeline wireframes) by Day 4 so HR salary and job history visibility rules (`S3-DEV-08`) are clear prior to implementation.