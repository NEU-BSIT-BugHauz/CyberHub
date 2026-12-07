# S4-SM-02: Mid-Sprint Check and Impediment Log

**Project:** HOPE, Inc. ERP (`NEU-BSIT-BugHauz/CyberHub`)  
**Sprint:** Sprint 4 — Final Sprint (Mid-Sprint Review — End of Week 7 / Sprint Day 5)  
**Role:** Scrum Master  

---

## Mid-Sprint Health Check
* **Sprint Goal Confidence:** **Yellow** — Core engineering (`S4-DEV-01`–`07`) and all six database tasks (`S4-DBA-01`–`06`) are merged, keeping Sales, Payments, Balances, and all 7 Reports functionally ready. However, `S4-DEV-08` (Audit log viewer) plus QA (`S4-TST-01`–`06`) and UI/UX (`S4-UIX-01`–`05`) deliverables require strict Week 8 execution before the hard project cutoff.
* **Mid-Sprint Scope Changes:** None during Sprint 4 execution (all Change Log adjustments were baselined prior to Day 1).
* **Immediate Focus for Week 8:** Finish `S4-DEV-08`, execute end-to-end and regression testing (`S4-TST-01`–`06`), close UI/UX consistency reviews (`S4-UIX-01`–`05`), and complete final tracker audit.

---

## Active Impediment Log

| ID | Date Raised | Blocker / Impediment Description | Impacted Tasks | Owner | Mitigation / Resolution Plan | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **IMP-S4-01** | Sprint 4 Day 3 | **Final Unmerged Code Feature (`S4-DEV-08`):** Audit log viewer for superadmin is the only remaining `Not started` Developer task across the entire 4-sprint plan. | `S4-DEV-08`, `S4-TST-04`, `S4-TST-05` | Developer | Prioritize `S4-DEV-08` using already-merged `S4-DBA-04` (`Audit log query with filters`) so it merges on or before Day 9. | **Open** |
| **IMP-S4-02** | Sprint 4 Day 4 | **Cumulative QA Backlog Entering Week 8:** 21 QA tasks across Sprints 1–4 (`3` in S1, `3` in S2, `6` in S3, `6` in S4) remain unmerged (`18 Not started`, `3 In progress`), risking an incomplete `Summary` score if test evidence is not merged. | `S1-TST-04`–`06`, `S2-TST-04`–`06`, `S3-TST-01`–`06`, `S4-TST-01`–`06` | Tester / Scrum Master | Run consolidated end-to-end and regression test suites (`S4-TST-04`, `S4-TST-05`) and commit structured test case/result reports to GitHub by Day 9. | **Open** |
| **IMP-S4-03** | Sprint 4 Day 5 | **UI/UX PR Closure & Excel Tracker Hygiene:** `S2-UIX-01`–`05`, `S3-UIX-01`–`05`, and `S4-UIX-01`–`05` lack merged PRs, and `Column E` (`Assigned to`) is blank across all 120 rows while `Column I` (`PR link`) only has 18 populated entries. | All Non-Dev Rows & `Summary` Sheet | Scrum Master / All Roles | Enforce a mandatory Day 9 pre-submission freeze (`S4-SM-03`) to fill all member names, paste PR links, and update statuses before final export. | **Open** |