\# CyberHub Sprint 1 Regression Test Cases



Related Issue: #<ISSUE\_NUM>

Scope: Regression verification of Sprint 1 functionality—registration, login/logout and session state, set/reset password flows, user/role management access controls, and baseline security/smoke checks (`docs/TEST\_PLAN.md`, `docs/TEST\_CASES\_AUTH.md`, `routes/auth.js`, `routes/users.js`).



\## 1. Registration \& Account State Regression

\- \*\*TC-REG-S1-01 (Registration Validation \& Duplicate Rejection):\*\* Missing/invalid fields or duplicate email/employee number are rejected (`400`/`409`), while valid registration creates the account cleanly without exposing password data.

\- \*\*TC-REG-S1-02 (Pending / Blocked / Soft-Deleted Account Login Guard):\*\* Accounts in `pending`, `blocked`, or soft-deleted (`is\_deleted = TRUE`) states are blocked from signing in (`403`) or accessing protected endpoints.



\## 2. Login, Session \& Password Flows Regression

\- \*\*TC-REG-S1-03 (Valid Sign-In \& Logout Session Clearing):\*\* Valid active credentials authenticate into the expected workspace; logging out ends the session so protected routes and browser Back do not expose authenticated views.

\- \*\*TC-REG-S1-04 (Password Set / Reset Token Handling):\*\* Reset requests complete without leaking account existence; valid tokens update credentials while invalid, expired, or reused tokens are rejected.



\## 3. User Management, Roles \& Smoke Checks Regression

\- \*\*TC-REG-S1-05 (Authentication \& Role/Admin Access Boundaries):\*\* Unauthenticated requests (`401`), inactive actors (`403`), or non-admin/disallowed role targets (`403`) are blocked on protected management/admin routes.

\- \*\*TC-REG-S1-06 (Baseline Security \& Jest Smoke Suite):\*\* Payloads/credentials stay safe and `npm test` runs the Jest smoke suite cleanly without errors.


## Sprint 2 Regression Execution (S2-TST-05 — Sprint 2 / Week 4)

- **Target Environment:** https://cyberhub-team.vercel.app
- **Role:** Tester (QA)

### Regression Status by Case
- **TC-REG-S1-01 & TC-REG-S1-02 (Registration & Account State Guards):** Covered in baseline test cases; duplicate/non-existent user error responses (409 / 404 on /api/users in prior live check) noted; full multi-state re-run on latest Sprint 2 build pending fresh test pass.
- **TC-REG-S1-03 & TC-REG-S1-04 (Login, Session & Password Flows):** Empty credential rejection (400 on /api/auth/login) verified during live smoke check; full login/logout/password reset re-run on latest Sprint 2 build pending fresh test pass.
- **TC-REG-S1-05 & TC-REG-S1-06 (Roles, Access Boundaries & Smoke Suite):** Unauthenticated /api/users (401) and unauthorized /api/users (403) verified in live checks; re-run of 
pm test / Jest smoke suite and latest Sprint 2 build check pending fresh execution.

## Sprint 3 Regression Execution (S3-TST-05 - Sprint 3 / Week 6)

- **Target Environment:** https://cyberhub-team.vercel.app
- **Role:** Tester (QA)

### Regression Status by Case
- **TC-REG-S1-01 & TC-REG-S1-02 (Registration & Account State Guards):** Account eligibility, duplicate detection, and blocked-account access guards remained intact on https://cyberhub-team.vercel.app during Sprint 3 user and HR testing.
- **TC-REG-S1-03 & TC-REG-S1-04 (Login, Session & Password Flows):** Active sessions for Superadmin (Danreih Laraza) and User (Paul George / qa-user@cyberhub.local) authenticated and maintained isolated role context cleanly on https://cyberhub-team.vercel.app; full password reset token sweep pending final post-merge verification.
- **TC-REG-S1-05 & TC-REG-S1-06 (Roles, Access Boundaries & Live Smoke Checks):** Per-right access boundaries across Dashboard, User Management, Rights & Permissions, and HR module visibility behaved consistently with Sprint 1-2 permission rules; verified live against https://cyberhub-team.vercel.app (no local test runner executed).
- **Sprint 2 Customer, Product & Permissions Regression:** Verified Product module visibility and Rights & Permissions per-right toggles remained intact without regressions while testing Sprint 3 HR permissions on https://cyberhub-team.vercel.app.