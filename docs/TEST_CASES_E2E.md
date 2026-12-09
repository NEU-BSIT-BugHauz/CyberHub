# CyberHub End-to-End Tests (S4-TST-04)

- **Target Environment:** https://cyberhub-team.vercel.app
- **Sprint / Week:** Sprint 4 / Week 8
- **Role:** Tester (QA)
- **Scope:** Full end-to-end user lifecycle and operational workflow across registration, admin approval, permission assignment, authenticated login and module visibility, sales creation and line items, payment recording and balance updates, and report generation.

## 1. Registration, Approval & Rights Assignment
- **TC-E2E-01 (Account Registration & Pending State):** Registering an account via `Create your account` (`Employee number`, `Email address`, `Password`, `Confirm password`) creates a `Pending` account rather than granting immediate unrestricted access.
- **TC-E2E-02 (Superadmin Approval & Activation):** In `User Management`, a `Superadmin` approving a `Pending` account transitions its status to `Active` and persists across refresh.
- **TC-E2E-03 (Module Rights Assignment):** In `Rights & Permissions`, assigning module action checkboxes (`VIEW`, `CREATE`, `EDIT`, `DELETE`) to a `User` or `Admin` account and saving updates the account's module access.

## 2. Authenticated Session, Sales, Payments & Reports
- **TC-E2E-04 (Role-Scoped Login & Sidebar Visibility):** Logging in as a `User` loads the workspace scoped to assigned module permissions (showing permitted modules such as `Customer` and hiding `Superadmin`-only `ADMINISTRATION` tools).
- **TC-E2E-05 (Sale Creation & Line Item Calculation):** Creating a new sale (`DD/MM/YYYY` date, customer, payment terms, employee) and adding product line items calculates line subtotals and transaction totals accurately.
- **TC-E2E-06 (Payment Recording & Balance Update):** Recording a payment (`DD/MM/YYYY` date, amount) against a sale issues a receipt, updates `Total paid` and `Outstanding balance`, and reflects the new transaction state.
- **TC-E2E-07 (Report Generation Reflecting New Data):** Generating a report after user activation, sales, and payment activity reflects current database records and counts.

## Live Verification Notes (S4-TST-04 — Sprint 4 / Week 8)

- **Target Environment:** `https://cyberhub-team.vercel.app` (`Superadmin`: Danreih Laraza and `User`: Lareza Danreih; Chrome DevTools: Console & Network)
- **Verified Results:**
  - **User Approval (`User Management`):** Located `Lareza Danreih` (`lareza.danreih@gmail.com`, `E1367`, `User`) in `Pending` status and approved it to `Active` (`"User activated successfully."`, HTTP `200`).
  - **Rights Assignment (`Rights & Permissions`):** Assigned `VIEW`, `CREATE`, `EDIT`, and `DELETE` under `Customer` to `Lareza Danreih — User (lareza.danreih@gmail.com)` (`"Module permissions updated successfully."`, HTTP `200`).
  - **User Login & Sidebar Scope:** Signed in as `Lareza Danreih` (`User`), verifying `Customer` (`11 customers`, `View/Create/Edit/Delete Allowed`) rendered in the sidebar while `Superadmin`-only `ADMINISTRATION` items were hidden (`401` on initial unauthenticated `/api/auth/me` and logout requests noted in DevTools).
  - **Sale & Payment Flow (`Sales` & `Transaction Payments`):** Created sale `00000007` (`2026-12-09`, `CUST10 — Manuel Rico`, `COD`, `EMP07 — Danreih Laraza`, HTTP `201`), added `PROD07 — Isopropyl Cleaning Solution` (`0.01` ltr @ `175.00` = `1.75` subtotal, HTTP `201`), and recorded payment `1.25` on `09/12/2026` (`Receipt 00000003`, `Total paid: 1.25`, `Outstanding balance: 0.50`, HTTP `201`).
  - **Report Generation (`Reports`):** Generated `All Employees` and confirmed the record count increased from `11` to `12` with `E1367` (`Lareza Danreih`, hire date `2026-12-09`, `Active`) present.