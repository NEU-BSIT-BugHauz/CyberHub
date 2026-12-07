# S3-SM-03: Mid-Sprint Check and Impediment Log

**Project:** HOPE, Inc. ERP (`NEU-BSIT-BugHauz/CyberHub`)  
**Sprint:** Sprint 3 (Mid-Sprint Review — End of Week 5 / Sprint Day 5)  
**Role:** Scrum Master  

---

## Mid-Sprint Health Check
* **Sprint Goal Confidence:** **Green / Yellow** — Engineering (`S3-DEV-01`–`04`) and Database (`S3-DBA-01`–`03`) hit all Week 5 milestones on schedule, delivering Department, Job, Employee CRUD, and `app_user.empno` linking.
* **Mid-Sprint Scope Changes:** None during execution (Change Log updates to `S3-DEV-06`, `S3-DEV-08`, and `S3-TST-04` were baselined prior to Sprint 3 kickoff).
* **Immediate Focus for Week 6:** Unblock QA execution (`S3-TST-01`–`06`), finalize UI/UX job timeline components (`S3-UIX-03`–`05`), and verify salary/job-history permission boundaries (`S3-DEV-08`).

---

## Active Impediment Log

| ID | Date Raised | Blocker / Impediment Description | Impacted Tasks | Owner | Mitigation / Resolution Plan | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **IMP-S3-01** | Sprint 3 Day 1 | **Cumulative QA Backlog:** Six QA tasks across Sprints 1–2 (`S1-TST-04`–`06`, `S2-TST-04`–`06`) remained unmerged entering Sprint 3, delaying the start of `S3-TST-01` through `S3-TST-06` (all `Not started`). | `S3-TST-01`–`06` | Tester / Scrum Master | Consolidate permission & regression test runs using `S3-DBA-05` HR demo data and seeded roles so QA executes test suites in batches during Week 6. | **Open** |
| **IMP-S3-02** | Sprint 3 Day 4 | **UI/UX Design & PR Lag:** `S3-UIX-01` and `S3-UIX-02` remain `In progress` while `S3-UIX-03`–`05` are `Not started`, even though `S3-DEV-01`–`08` are already merged. | `S3-UIX-01`–`05` | UI/UX Designer / Scrum Master | Have UI/UX Designer perform a combined usability/design pass (`S3-UIX-05`) on the built HR screens and commit design artifacts to `.github/uix/`. | **Open** |
| **IMP-S3-03** | Sprint 3 Day 5 | **Tracker Completeness Risk Ahead of Final Sprint:** Missing assignee names (`Column E`) and missing PR links for DBA, QA, and UI/UX rows across Sprints 1–3 threaten final grading audit. | All Non-Dev Rows | Scrum Master / All Roles | Conduct a mandatory tracker audit during Sprint 3 Review (`S3-SM-05`) before Sprint 4 begins. | **Mitigated** |