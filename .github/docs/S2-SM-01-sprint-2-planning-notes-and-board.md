# S2-SM-01: Sprint 2 Planning Notes and Board

**Project:** HOPE, Inc. ERP (`NEU-BSIT-BugHauz/CyberHub`)  
**Sprint:** Sprint 2 (Project Weeks 3–4 / Sprint Days 1–10)  
**Role:** Scrum Master  

---

## Sprint Goal
Deliver complete Customer and Product management modules—including search/filtering, soft delete/restore with child-record checks, effective-dated price history, and per-action permission enforcement—within Weeks 3–4 of the 8-week schedule.

---

## Sprint Capacity & Baseline
* **Sprint Duration:** 2 Weeks (10 working days)
* **Sprint 2 Planned Scope:** 30 PRs total across 5 roles (`Developer`: 8, `DB Admin`: 6, `Tester`: 6, `UI/UX Designer`: 5, `Scrum Master`: 5)
* **Sprint 1 Baseline Velocity:** 27 / 30 PRs merged (90.0% completion rate)

---

## Planning Notes & Scope Revisions (Change Log Alignment)
* **Price History CRUD (`S2-DEV-07`):** Expanded scope to support **Add, Edit, and Delete** price entries with effective dates per the project guide.
* **Per-Action Rights Enforcement (`S2-DEV-08` & `S2-TST-04`):** Aligned permission checks and QA test suites to **per-action rights** (`Add` / `Edit` / `Delete` + price rights) rather than module-level permissions.
* **Key Dependencies & Risks:**
  * UI/UX wireframes (`S2-UIX-01`, `S2-UIX-02`) and DB active views/queries (`S2-DBA-01`, `S2-DBA-02`) are scheduled for Days 2–4 to unblock front-end development and QA.
  * Three Sprint 1 QA tasks (`S1-TST-04`, `S1-TST-05`, `S1-TST-06`) carried over in `In progress` status and require early closure in Sprint 2.

---

## Sprint 2 Board Snapshot

| Role | Planned PRs | Merged (Done) | In Progress | Not Started | Notes |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Developer** | 8 | 8 | 0 | 0 | `S2-DEV-01` through `S2-DEV-08` merged with commit traceability |
| **DB Admin** | 6 | 6 | 0 | 0 | `S2-DBA-01` through `S2-DBA-06` merged |
| **Tester** | 6 | 3 | 0 | 3 | `S2-TST-01`–`03` merged; `S2-TST-04`–`06` queued |
| **UI/UX Designer** | 5 | 0 | 5 | 0 | `S2-UIX-01` through `S2-UIX-05` active |
| **Scrum Master** | 5 | 0 | 5 | 0 | `S2-SM-01` through `S2-SM-05` tracked in `.github/docs/` |
| **Team Total** | **30** | **17** | **10** | **3** | **56.7% merged** (rises to 90.0% upon UI/UX & SM PR merges) |