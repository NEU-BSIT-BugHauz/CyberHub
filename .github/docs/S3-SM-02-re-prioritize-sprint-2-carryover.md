# S3-SM-02: Re-Prioritize Sprint 2 Carryover

**Project:** HOPE, Inc. ERP (`NEU-BSIT-BugHauz/CyberHub`)  
**Sprint:** Sprint 3 (Day 3 Carryover Triage)  
**Role:** Scrum Master  

---

## Sprint 2 Carryover Inventory & Re-Prioritization

| Carryover Task ID | Role | Task Description | Priority | Target Closure | Sprint 3 Integration Plan |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **S2-TST-04** | Tester | Per-right permission tests for customer and product (Add/Edit/Delete, price rights) | **P1 (Critical)** | Sprint 3 Day 2 | Execute immediately against merged `S2-DEV-08` before starting HR permission tests (`S3-TST-04`). |
| **S2-TST-05** | Tester | Regression test of Sprint 1 | **P1 (Critical)** | Sprint 3 Day 3 | Combine with remaining `S1-TST-04`–`06` verification in a single smoke/regression pass so auth & user rights are signed off. |
| **S2-TST-06** | Tester | Bug reports and fix verification (Sprint 2) | **P2 (High)** | Sprint 3 Day 4 | Log any Customer/Product defects found during `S2-TST-04`/`05` and verify fixes before Week 6 HR testing begins. |
| **S2-UIX-01 to S2-UIX-05** | UI/UX Designer | Customer & Product wireframes, hi-fi mockups, empty/error states, usability review | **P2 (High)** | Sprint 3 Day 2 | Batch-submit design handoff/review PRs into `.github/uix/` so board statuses match already-built screens. |
| **S1-TST-04 to S1-TST-06** | Tester | Sprint 1 permission matrix tests, automated smoke test, bug verification | **P1 (Critical)** | Sprint 3 Day 2 | Close out legacy Sprint 1 `In progress` items alongside `S2-TST-05` to eliminate multi-sprint QA debt. |

---

## Scheduling Adjustments for Sprint 3
* **QA Sequencing:** Tester will dedicate Days 1–3 to closing `S2-TST-04`–`06` (and legacy `S1-TST-04`–`06`), then pivot immediately to `S3-TST-01` (Department/Job) and `S3-TST-02` (Employee) on Days 4–5.
* **Engineering Isolation:** Developers and DB Admin remain 100% focused on Sprint 3 HR deliverables (`S3-DEV-01`–`08`, `S3-DBA-01`–`06`) unless a P1 regression defect is raised from `S2-TST-04`/`05`.