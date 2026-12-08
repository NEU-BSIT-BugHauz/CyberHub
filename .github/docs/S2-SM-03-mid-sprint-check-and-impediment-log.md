# S2-SM-03: Mid-Sprint Check and Impediment Log

**Project:** HOPE, Inc. ERP (`NEU-BSIT-BugHauz/CyberHub`)  
**Sprint:** Sprint 2 (Mid-Sprint Review — End of Week 3 / Sprint Day 5)  
**Role:** Scrum Master  

---

## Mid-Sprint Health Check
* **Sprint Goal Confidence:** **Green / Yellow** — Core engineering (`S2-DEV-01` through `S2-DEV-04`) and database tasks (`S2-DBA-01` through `S2-DBA-03`) hit their Day 2–5 milestones on time, keeping Customer and Product delivery on track.
* **Mid-Sprint Scope Changes:** None during execution (all Change Log updates to `S2-DEV-07`, `S2-DEV-08`, and `S2-TST-04` were locked prior to Day 1).
* **Immediate Focus for Week 4:** Clear Sprint 1 QA carryover (`S1-TST-04`–`06`), complete per-right permission testing (`S2-TST-04`), and merge UI/UX handoff PRs (`S2-UIX-01`–`05`).

---

## Active Impediment Log

| ID | Date Raised | Blocker / Impediment Description | Impacted Tasks | Owner | Mitigation / Resolution Plan | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **IMP-S2-01** | Sprint 2 Day 1 | **Sprint 1 QA Carryover:** `S1-TST-04` (permission matrix), `S1-TST-05` (smoke test), and `S1-TST-06` (bug verification) entered Sprint 2 still `In progress`, splitting Tester capacity. | `S1-TST-04`–`06`, `S2-TST-04`–`06` | Tester / Scrum Master | Pair Tester with the Developer who implemented `S1-DEV-07`/`08` to batch-verify the 36-right permission matrix before running `S2-TST-04` and `S2-TST-05`. | **Open** |
| **IMP-S2-02** | Sprint 2 Day 5 | **Tracker Status & PR Link Lag:** UI/UX deliverables (`S2-UIX-01`–`05`) remain marked `In progress` despite completed screen builds, and non-dev PR links are missing in the Excel sheet. | `S2-UIX-01`–`05`, `S2-DBA-01`–`06`, `S2-TST-01`–`03` | Scrum Master / All Roles | Require all team members to submit PR links and update `Status` to `Merged` before Sprint 2 Review. | **Open** |
| **IMP-S2-03** | Sprint 2 Day 6 | **Late-Sprint QA Compression:** `S2-DEV-08` (per-action rights checks across Customer/Product) merges on Day 9, leaving a tight window for `S2-TST-04` (Day 8) and `S2-TST-06` (Day 9). | `S2-TST-04`, `S2-TST-05`, `S2-TST-06` | Developer / Tester | Share seeded role test accounts (`S1-DBA-05`) early so QA test scripts are prepared ahead of the `S2-DEV-08` merge. | **Mitigated** |