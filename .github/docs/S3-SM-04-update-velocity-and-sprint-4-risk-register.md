# S3-SM-04: Velocity Update and Sprint 4 Risk Register

**Project:** HOPE, Inc. ERP (`NEU-BSIT-BugHauz/CyberHub`)  
**Sprint:** Sprint 3 (Project Weeks 5–6 / Sprint Day 8)  
**Role:** Scrum Master  

---

## Velocity Update (Measured in Merged PRs)
* **Sprint 1 Velocity:** 27 / 30 PRs merged (90.0%)
* **Sprint 2 Velocity:** 22 / 30 PRs merged (73.3% including SM PRs; 17 / 30 prior to SM merge)
* **Sprint 3 Current Velocity:** **14 / 30 PRs merged (46.7%)** — rises to **19 / 30 (63.3%)** upon merging `S3-SM-01`–`05`
  * **Engineering Velocity (Developer + DB Admin):** **14 / 14 PRs merged (100% across Sprints 1, 2, and 3)**
  * **3-Sprint Rolling Average Velocity:** **22.7 PRs/sprint** (with SM PRs included)

---

## Sprint 4 Risk Register (Final Sprint — Weeks 7–8)

| Risk ID | Risk Description | Likelihood | Impact | Impacted Sprint 4 Tasks | Mitigation & Contingency Plan | Owner |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- |
| **RSK-S4-01** | **Hard 8-Week Deadline (No Sprint 5):** Week 8 is the absolute project cutoff; any unmerged code, missing PR links, or incomplete tests cannot roll over. | High | High | All `S4-*` tasks | Freeze new feature additions after Day 7; reserve Days 8–10 strictly for QA sign-off, bug fixes, and final tracker updates. | Scrum Master |
| **RSK-S4-02** | **Expanded Sprint 4 Scope (Sales + 7 Reports + Audit Viewer):** Change Log merged sales tasks to fit 7 PDF/printable reports (`S4-DEV-04`, `S4-DEV-05`), sales soft-delete/restore (`S4-DEV-07`), and superadmin audit viewer (`S4-DEV-08`). | Medium | High | `S4-DEV-01`–`08`, `S4-DBA-03`–`04` | DB Admin merges report and audit queries (`S4-DBA-03`, `S4-DBA-04`) by Days 5–6; prioritize `S4-DEV-08` (currently `Not started`) early in Week 8. | Developer / DB Admin |
| **RSK-S4-03** | **QA Bottleneck on End-to-End & 7-Report Testing:** Unfinished QA tasks from Sprints 1–3 (`15` cumulative QA PRs still unmerged) risk colliding with Sprint 4's full regression (`S4-TST-04`–`06`). | High | High | `S4-TST-01`–`06` | Triage and execute automated/batch test checklists covering core user flows (register -> approve -> rights -> sell -> pay -> reports) first. | Tester / Scrum Master |
| **RSK-S4-04** | **Incomplete Excel Tracker Audit:** Missing team member names (`Column E`) or PR URLs on DBA, Tester, and UI/UX rows could reduce role scores despite merged work. | Medium | High | `Summary` & `Task Plan` sheets | Enforce a pre-submission checklist on Day 9 (`S4-SM-03`) verifying every row from Sprint 1 to 4 has a name, `Merged` status, and valid GitHub link. | Scrum Master |