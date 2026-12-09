# CyberHub Full Regression Tests Across All Modules (S4-TST-05)

- **Target Environment:** https://cyberhub-team.vercel.app
- **Sprint / Week:** Sprint 4 / Week 8
- **Role:** Tester (QA)
- **Scope:** Cross-module regression coverage across Staff Management Portal modules (`Dashboard`, `Customer`, `Product`, `Human Resources`, `Sales`, `Reports`, `User Management`, `Customer Accounts`, `Rights & Permissions`, `Superadmin Controls`, and `Audit Log`) and Customer Portal flows (`Dashboard`, `Shop Products`, `My Cart`, `Checkout`, `My Orders`, and `My Profile`).

## 1. Staff Management Portal Modules
- **TC-REG-01 (Dashboard & Navigation):** Workspace loads cleanly for authenticated staff users and exposes only permitted sidebar modules and actions.
- **TC-REG-02 (Customer & Customer Accounts):** Customer records and customer account views load, search, filter, and support create/edit/delete operations according to assigned permissions.
- **TC-REG-03 (Product Module):** Product catalog rows, units, pricing/effective dates, and search/filter controls render and update without errors.
- **TC-REG-04 (Human Resources & Job History):** Employee directories (`Active` / `All`) and employee job history views load with accurate status, hire/separation dates, and role/department details.
- **TC-REG-05 (Sales & Payments):** Sales headers, line items, balance calculations, status transitions (`Unbilled`, `Unpaid`, `Partially paid`, `Paid`), receipt numbers, and payment delete guards behave consistently.
- **TC-REG-06 (Reports Module):** All seven reports (`Product Master List`, `Active Employees`, `All Employees`, `Employee Job History`, `Top Customers`, `Top Products`, and `Top Sales`) generate with `Generating report...`, date-range (`DD/MM/YYYY`) and `Top N` filters, and `Print / Save as PDF`.

## 2. Administration & Access Control
- **TC-REG-07 (Registration, User Management & Rights & Permissions):** New employee registrations start `Pending`, `Superadmin` activation transitions users to `Active`, and `Rights & Permissions` (`VIEW`, `CREATE`, `EDIT`, `DELETE`, `VIEW JOB HISTORY`) enforces module access at login.
- **TC-REG-08 (Superadmin Controls & Audit Log):** Restricted `Superadmin` settings and audit history remain protected for non-superadmin users and record administrative/operational changes cleanly.

## 3. Customer Portal Flows
- **TC-REG-09 (Customer Dashboard & Profile):** Authenticated customers see their customer number, email, account status, and navigation across `Dashboard`, `Shop Products`, `My Cart`, `Checkout`, `My Orders`, and `My Profile`.
- **TC-REG-10 (Shop Products, Cart, Checkout & Orders):** `Shop Products` displays active catalog items with effective PHP prices, search, and unit filters; `My Cart` and `Checkout` enforce empty-cart and delivery address (`10–300 characters`) validation; `My Orders` displays submitted customer order history.

## Live Verification Notes (S4-TST-05 — Sprint 4 / Week 8)

- **Target Environment:** `https://cyberhub-team.vercel.app` (verified across `Superadmin`, staff `User`, and `Customer Portal` sessions; Chrome DevTools: Console & Network)
- **Verified Results:**
  - **Staff Workspace & Admin:** Verified `Sales` (`00000006` and `00000007`), `Transaction Payments` (`Receipt 00000001`–`00000003`, partial/full payments, and `Partially paid` / `Paid` / `Unbilled` states), `Reports` (all seven reports, `Generating report...`, date range `09/12/2026` and `Top results = 1`, and `Print / Save as PDF`), `User Management` (`Pending` -> `Active`), `Rights & Permissions` (`Customer` rights saved), and role-scoped `User` login (`Customer` visible, `ADMINISTRATION` hidden).
  - **Customer Portal:** Signed in as `Danreih B. Lareza` (`CUST11`, `danreih.lareza@neu.edu.ph`, status `active`), verifying `Customer Dashboard`, `Shop Products` (`8` active catalog products `PROD01`–`PROD08` with PHP effective prices and unit filter), `My Cart` (empty cart state), `Checkout` (empty cart guard and required `10–300` character `Full delivery address`), and `My Orders` (`0 order(s) shown` empty state).
  - **Auth Session Note:** Observed `401` responses in DevTools on initial unauthenticated `/api/auth/me` and logout requests during session transitions.