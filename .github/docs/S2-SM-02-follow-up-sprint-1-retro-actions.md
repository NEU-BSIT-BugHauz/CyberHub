# S2-SM-02: Follow Up Sprint 1 Retrospective Actions

**Project:** HOPE, Inc. ERP (`NEU-BSIT-BugHauz/CyberHub`)  
**Sprint:** Sprint 2 (Day 3 Check-In)  
**Role:** Scrum Master  

---

## Sprint 1 Action Items Review

| Sprint 1 Finding / Carryover Item | Action Taken in Sprint 2 | Owner | Status | Verification & Evidence |
| :--- | :--- | :--- | :--- | :--- |
| **Late QA Bottleneck (`S1-TST-04` to `S1-TST-06`):** Three Sprint 1 test tasks remained `In progress` at Sprint 1 close because permission matrix and smoke tests clustered on Day 9. | Front-loaded Sprint 2 test case PRs (`S2-TST-01` on Day 3, `S2-TST-02` on Day 5, `S2-TST-03` on Day 7) alongside development milestones rather than waiting until Day 9. | Tester / Scrum Master | **Partially Resolved** | `S2-TST-01`–`03` merged on schedule; `S1-TST-04`–`06` and `S2-TST-04`–`06` remain queued for final sign-off. |
| **Scope Alignment with Project Guide (3.8):** User Management and the 36-right per-action catalogue required late Sprint 1 adjustments. | Baselined revised Sprint 2 tasks (`S2-DEV-07`, `S2-DEV-08`, `S2-TST-04`) prior to kickoff so per-action rights (`Add`/`Edit`/`Delete`) and price CRUD were built into initial PRs. | Scrum Master / Developer | **Done** | Verified in merged commits `e16539f` (`S2-DEV-07`) and `1243afb` (`S2-DEV-08`). |
| **Missing PR Links & Assignee Names in Tracker:** Several Sprint 1 non-developer rows lacked member names and PR URLs. | Enforced commit/PR link logging on Developer tasks and audited board completeness during Sprint 2. | Scrum Master | **In Progress** | 100% of `S2-DEV-01`–`08` include commit URLs; DB Admin, UI/UX, Tester, and SM rows are being updated with PR links. |