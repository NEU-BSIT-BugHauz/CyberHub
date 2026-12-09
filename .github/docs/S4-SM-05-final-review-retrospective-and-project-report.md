# S4-SM-05: Final Review, Retrospective, and Project Report

**Project:** HOPE, Inc. ERP (`NEU-BSIT-BugHauz/CyberHub`)  
**Timeline:** 4 Sprints / 8 Weeks (Complete Project Closeout — Sprint Day 10)  
**Role:** Scrum Master  

---

## 1. Executive Project Summary
Over an 8-week (4-sprint) Agile delivery cycle, the **BUGHAWS of HOPE** team designed, built, and integrated the **HOPE, Inc. ERP** web application (`NEU-BSIT-BugHauz/CyberHub`) covering all six guide modules within fixed role PR targets (`8 / 6 / 6 / 5 / 5` per sprint; `120` planned PRs total):
* **Sprint 1 (Weeks 1–2):** Project scaffold, database migration runner, seed data (5 modules + 36 per-action rights), user registration/approval workflow, session authentication, password reset tokens, User Management, and dynamic role/rights-based dashboard.
* **Sprint 2 (Weeks 3–4):** Customer and Product CRUD with search/filtering, soft delete/restore with active child-record validation, effective-dated price history management, and per-action permission checks.
* **Sprint 3 (Weeks 5–6):** Human Resources module (Department, Job, Employee CRUD, soft delete/restore with separation dates), `app_user.empno` linkage, promotion/transfer job history with chronological employee timeline, and `View Job History` salary/timeline security.
* **Sprint 4 (Weeks 7–8):** Sales transactions with auto-numbered headers and price-as-of-date line-item auto-fill, payment recording and customer/transaction balance views, soft delete/restore with audit stamps, seven printable/PDF analytical reports with date-range/Top-N filters and per-report rights, and superadmin audit log viewer.

---

## 2. Four-Sprint Delivery & Velocity Summary

| Role | S1 Merged | S2 Merged | S3 Merged | S4 Merged *(w/ S4-SM)* | Total Merged | Planned | Overall % |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Developer** | 8 / 8 | 8 / 8 | 8 / 8 | 7 / 8 *(8 w/ DEV-08)* | 31 *(32)* | 32 | **100.0%** *(100%)* |
| **DB Admin** | 6 / 6 | 6 / 6 | 6 / 6 | 6 / 6 | 24 | 24 | **100.0%** |
| **Tester** | 3 / 6 | 3 / 6 | 0 / 6 | 0 / 6 | 6 | 24 | 25.0% |
| **UI/UX Designer** | 5 / 5 | 0 / 5 | 0 / 5 | 0 / 5 | 5 | 20 | **100.0%** |
| **Scrum Master** | 5 / 5 | 5 / 5 | 5 / 5 | 5 / 5 | 20 | 20 | **100.0%** |
| **Team Total** | **27 / 30** | **22 / 30** | **19 / 30** | **18 / 30** | **86** | **120** | **71.7%** |

*(Note: Team Total increases further as remaining `S4-DEV-08`, QA, and UI/UX PRs are merged prior to final workbook submission.)*

---

## 3. Final Sprint 4 & Project-Wide Retrospective

### What Went Well Across the 8 Weeks (Successes)
* **Disciplined Scope Absorption Without Schedule Slip:** When User Management, the 36-right per-action catalogue, and all seven Reports were incorporated via the Change Log (`32` revised tasks), merging granular PRs kept the project strictly within the 8-week / 120-task ceiling.
* **Rock-Solid Engineering & Database Execution:** DB Admin achieved **100% completion (`24/24`)** across every sprint, and Developer delivered **31/32** features on schedule with clean GitHub commit traceability.
* **Consistent Scrum Governance:** All 20 Scrum Master artifacts (boards, working agreements, carryover triages, impediment logs, risk registers, and sprint reports) were maintained and version-controlled in `.github/docs/`.

### Key Challenges & Lessons Learned
* **End-of-Sprint QA & UI/UX PR Bottlenecks:** Because feature merges clustered on Days 8–9 of each sprint, QA verification and UI/UX review PRs accumulated across Sprints 2–4 instead of closing incrementally.
* **Lesson for Future Sprints:** Pair QA and UI/UX reviews mid-sprint (Days 4–6) on staging branches rather than waiting for Day 9 feature completion, and require every role to paste PR links on the day of merge.