# S4-SM-01: Sprint 4 Planning Notes and Board

**Project:** HOPE, Inc. ERP (`NEU-BSIT-BugHauz/CyberHub`)  
**Sprint:** Sprint 4 — Final Sprint (Project Weeks 7–8 / Sprint Days 1–10)  
**Role:** Scrum Master  

---

## Sprint Goal
Deliver the complete Sales and Reports modules plus the Superadmin Audit Log viewer—including sales header/line-item CRUD with price-as-of-date lookup, payment recording and customer/transaction balance views, soft delete/restore with audit stamps, all seven PDF/printable analytical reports with per-report permissions, and full end-to-end release readiness—before the hard Week 8 cutoff.

---

## Sprint Capacity & Baseline
* **Sprint Duration:** 2 Weeks (Project Weeks 7–8 / Sprint Days 1–10 — Final Sprint)
* **Sprint 4 Planned Scope:** 30 PRs total across 5 roles (`Developer`: 8, `DB Admin`: 6, `Tester`: 6, `UI/UX Designer`: 5, `Scrum Master`: 5)
* **Cumulative Velocity Baseline (Sprints 1–3):**
  * **Sprint 1:** 27 / 30 PRs merged (90.0%)
  * **Sprint 2:** 22 / 30 PRs merged (73.3%)
  * **Sprint 3:** 19 / 30 PRs merged (63.3%)
  * **3-Sprint Rolling Average:** 22.7 PRs/sprint (with Developer, DB Admin, and Scrum Master at 100% completion across Sprints 1–3)

---

## Planning Notes & Scope Revisions (Change Log Alignment)
* **Consolidated Sales Entry (`S4-DEV-01` & `S4-DEV-02`):** Combined sales list/new sale header and line-item CRUD/price-as-of-date auto-fill into two PRs to free slots for the expanded Reports module.
* **Seven-Report Suite (`S4-DEV-04`, `S4-DEV-05`, `S4-DBA-03`, `S4-TST-03`):** Expanded from a single summary report to all seven required guide reports (`Product Master List`, `Active Employees`, `All Employees`, `Employee Job History`, `Top Customers`, `Top Products`, `Top Sales`) with date-range/Top-N filters, per-report permissions, and Print / Save as PDF support.
* **Sales Soft Delete & Restore (`S4-DEV-07`):** Added status/stamp soft-delete and restore workflow enforced by `Sale` and `Sale Detail` permissions.
* **Key Dependencies & Risks:**
  * DB queries (`S4-DBA-01`–`04`) must merge by Days 2–6 to support balance views, all seven reports, and audit log filtering.
  * `S4-DEV-08` (Audit log viewer) is the final remaining Developer feature and must merge by Day 9 so end-to-end QA (`S4-TST-04`–`06`) can sign off before Week 8 closes.

---

## Sprint 4 Board Snapshot

| Role | Planned PRs | Merged (Done) | In Progress | Not Started | Notes |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Developer** | 8 | 7 | 0 | 1 | `S4-DEV-01`–`07` merged; `S4-DEV-08` (Audit log viewer) remaining |
| **DB Admin** | 6 | 6 | 0 | 0 | `S4-DBA-01` through `S4-DBA-06` merged (100% across all 4 sprints) |
| **Tester** | 6 | 0 | 0 | 6 | `S4-TST-01` through `S4-TST-06` queued for final verification |
| **UI/UX Designer** | 5 | 0 | 0 | 5 | `S4-UIX-01` through `S4-UIX-05` queued |
| **Scrum Master** | 5 | 0 | 0 | 5 | `S4-SM-01` through `S4-SM-05` tracked in `.github/docs/` |
| **Team Total** | **30** | **13** | **0** | **17** | **43.3% merged** (rises to 60.0% upon SM PR merge) |