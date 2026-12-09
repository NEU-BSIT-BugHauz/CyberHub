# CyberHub Sprint 4 Final QA Test Sign-Off Report (S4-TST-06)

- **Project:** CyberHub (HOPE, Inc. ERP)
- **Target Environment:** https://cyberhub-team.vercel.app
- **Sprint / Week:** Sprint 4 / Week 8
- **QA Tester:** Danreih B. Lareza
- **Sign-Off Date:** 09/12/2026
- **Overall Release Recommendation:** **APPROVED FOR SPRINT 4 SIGN-OFF**

## 1. Sprint 4 QA Deliverable Summary

| Task ID | Deliverable | Artifact | Status |
| :--- | :--- | :--- | :--- |
| `S4-TST-01` | Sales transaction and price-as-of-date tests | `docs/TEST_CASES_SALES_TRANSACTION.md` | Verified & Merged |
| `S4-TST-02` | Payment and balance tests | `docs/TEST_CASES_PAYMENT_BALANCE.md` | Verified & Merged |
| `S4-TST-03` | Report tests: all seven reports, date range, Top N, rights, Print / Save as PDF | `docs/TEST_CASES_REPORTS.md` | Verified & Submitted |
| `S4-TST-04` | End-to-end test: register, approve, assign rights, login, sell, pay, run reports | `docs/TEST_CASES_E2E.md` | Verified & Submitted |
| `S4-TST-05` | Full regression across all modules (Staff Management & Customer Portal) | `docs/TEST_CASES_REGRESSION_SPRINT_4.md` | Verified & Submitted |
| `S4-TST-06` | Final test sign-off report | `docs/TEST_SIGN_OFF_SPRINT_4.md` | Final Sign-Off |

## 2. Live Verification Highlights (`https://cyberhub-team.vercel.app`)
- **Sales & Price Resolution (`S4-TST-01`):** Verified sale creation (`DD/MM/YYYY`), product line items, effective price resolution, transaction totals, and delete guard behavior when line items or payments exist.
- **Payments & Balances (`S4-TST-02`):** Verified partial and full payments, receipt generation (`Receipt 00000001`–`00000003`), balance recalculation (`Sale total`, `Total paid`, `Outstanding balance`), and transaction status transitions (`Unbilled`, `Unpaid`, `Partially paid`, `Paid`).
- **Reports Module (`S4-TST-03`):** Verified all seven reports (`Product Master List`, `Active Employees`, `All Employees`, `Employee Job History`, `Top Customers`, `Top Products`, and `Top Sales`), `Generating report...` loading state, `From date` / `To date` (`DD/MM/YYYY`) and `Top results` (`Top N`) filters (`09/12/2026`–`09/12/2026`, `Top 1`), module access rights in `Rights & Permissions`, and `Print / Save as PDF` print layout output.
- **End-to-End Lifecycle (`S4-TST-04`):** Verified account registration (`Pending`), `Superadmin` approval to `Active` (`E1367` / `Lareza Danreih`), module permission assignment (`Customer` rights), role-scoped `User` login (hiding `ADMINISTRATION` tools), sale `00000007` creation, partial payment `1.25` (`Outstanding balance: 0.50`), and updated `All Employees` report count (`12 record(s)`).
- **Cross-Module & Customer Portal Regression (`S4-TST-05`):** Verified Staff Management modules alongside Customer Portal (`CUST11` — `Dashboard`, `Shop Products` catalog with PHP effective prices, `My Cart`, `Checkout` address validation, `My Orders`, and `My Profile`).

## 3. Observations & Non-Blocking Notes
- **Unauthenticated Session Probes (`401`):** Initial page load before sign-in and post-sign-out requests log expected HTTP `401 (Unauthorized)` responses on `/api/auth/me` and `/api/auth/logout` in Chrome DevTools without blocking UI flows.
- **Permission Granularity:** `Rights & Permissions` enforces access at the module action level (`VIEW`, `CREATE`, `EDIT`, `DELETE`, plus `VIEW JOB HISTORY` for Human Resources) rather than per individual report.

## 4. Final Sign-Off
All planned Sprint 4 QA test suites (`S4-TST-01` through `S4-TST-06`) have been executed, documented in `docs/`, and verified against `https://cyberhub-team.vercel.app`. Sprint 4 is signed off as complete.