# S3-SM-01: Sprint 3 Planning Notes and Board

**Project:** HOPE, Inc. ERP (`NEU-BSIT-BugHauz/CyberHub`)  
**Sprint:** Sprint 3 (Project Weeks 5–6 / Sprint Days 1–10)  
**Role:** Scrum Master  

---

## Sprint Goal
Deliver the complete Human Resources module—including Department and Job CRUD, Employee management with soft delete/restore and separation dates, effective-dated Job History (promotions/transfers), Employee Profile timeline, and strict salary/job-history visibility enforcement via the `View Job History` right—within Weeks 5–6 of the 8-week schedule.

---

## Sprint Capacity & Baseline
* **Sprint Duration:** 2 Weeks (10 working days)
* **Sprint 3 Planned Scope:** 30 PRs total across 5 roles (`Developer`: 8, `DB Admin`: 6, `Tester`: 6, `UI/UX Designer`: 5, `Scrum Master`: 5)
* **Velocity Reference:**
  * Sprint 1: 27 / 30 PRs merged (90.0%)
  * Sprint 2: 17 / 30 PRs merged in sheet snapshot (22 / 30 including Scrum Master PRs; 100% Engineering & DB completion)

---

## Planning Notes & Scope Revisions (Change Log Alignment)
* **Job History Full CRUD (`S3-DEV-06`):** Expanded scope to support **Add, Edit, and Delete** promotion or transfer entries (with effective date and salary) to align with the guide's per-action rights.
* **Salary & Job History Visibility (`S3-DEV-08` & `S3-TST-04`):** Standardized permission enforcement around the **`View Job History`** right so unauthorized users cannot view sensitive compensation or career timeline records via UI or API.
* **Key Dependencies & Risks:**
  * DB views and validation rules (`S3-DBA-01`–`03`, including linking `app_user.empno` to `employee`) must merge by Days 2–5 to support employee profile and job timeline queries.
  * Unfinished Sprint 2 QA tasks (`S2-TST-04`–`06`) and UI/UX PRs (`S2-UIX-01`–`05`) must be cleared early so Sprint 3 testing is not compressed.

---

## Sprint 3 Board Snapshot

| Role | Planned PRs | Merged (Done) | In Progress | Not Started | Notes |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Developer** | 8 | 8 | 0 | 0 | `S3-DEV-01` through `S3-DEV-08` merged |
| **DB Admin** | 6 | 6 | 0 | 0 | `S3-DBA-01` through `S3-DBA-06` merged |
| **Tester** | 6 | 0 | 0 | 6 | `S3-TST-01` through `S3-TST-06` queued |
| **UI/UX Designer** | 5 | 0 | 2 | 3 | `S3-UIX-01`–`02` in progress; `03`–`05` queued |
| **Scrum Master** | 5 | 0 | 0 | 5 | `S3-SM-01` through `S3-SM-05` tracked in `.github/docs/` |
| **Team Total** | **30** | **14** | **2** | **14** | **46.7% merged** (rises to 63.3% upon SM PR merge) |