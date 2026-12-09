# CyberHub Report Tests — All Seven Reports (S4-TST-03)

- **Target Environment:** https://cyberhub-team.vercel.app
- **Sprint / Week:** Sprint 4 / Week 8
- **Role:** Tester (QA)
- **Scope:** Generation of all seven reports (`Product Master List`, `Active Employees`, `All Employees`, `Employee Job History`, `Top Customers`, `Top Products`, and `Top Sales`), `Generating report...` loading state, search/date-range/Top N/grouping/ranking filters, module/report access rights, and `Print / Save as PDF`.

## 1. All Seven Reports & Generation Flow
- **TC-RPT-01 (Generate Report Flow & Loading State):** Selecting any of the seven reports and clicking `Generate Report` displays `Generating report...` while fetching and renders the matching report table and metadata (`Generated` timestamp, record count, and active filters), while `Reset` clears inputs cleanly.
- **TC-RPT-02 (Product Master List Report):** `Product Master List` generates product rows with `PRODUCT CODE`, `DESCRIPTION`, `UNIT`, `CURRENT PRICE`, and `PRICE EFFECTIVE DATE`, supporting search by product code or description.
- **TC-RPT-03 (Active Employees & All Employees Reports):** `Active Employees` and `All Employees` generate employee rows (`EMPLOYEE NO.`, `NAME`, `GENDER`, `JOB`, `DEPARTMENT`, `HIRE DATE`, `SEPARATION DATE`, `STATUS`) and support filtering by employee number or name.
- **TC-RPT-04 (Employee Job History Report):** `Employee Job History` generates job history entries (`EMPLOYEE NO.`, `NAME`, `EFFECTIVE DATE`, `JOB`, `DEPARTMENT`, `SALARY`) or `No records found.` when no matching history rows exist.
- **TC-RPT-05 (Top Customers, Top Products & Top Sales Reports):** `Top Customers`, `Top Products`, and `Top Sales` render ranked summaries (`Top N`) with transaction counts and sales amounts, plus report-specific options (`Rank products by` and `Group sales by`).

## 2. Date Range, Top N, Access Rights & Print / Save as PDF
- **TC-RPT-06 (Date Range & Top N Filtering):** Entering `From date` and `To date` (`DD/MM/YYYY`) and adjusting `Top results` (`Top N`) on `Top Customers`, `Top Products`, and `Top Sales` restricts results to matching dates and limits output to at most `N` ranked rows.
- **TC-RPT-07 (Reports Module & Report Access Rights):** In `Rights & Permissions` (`SUPERADMIN ONLY`), `Reports` access is governed by module action rights (`VIEW`, `CREATE`, `EDIT`, `DELETE`) rather than individual report checkboxes; users without assigned `Reports` `VIEW` access (defaulting to no access when unassigned) cannot view or generate report data.
- **TC-RPT-08 (Print / Save as PDF):** Clicking `Print / Save as PDF` opens a clean print-formatted report view (hiding navigation/chrome) ready for printing or saving as PDF without console or API errors.

## Live Verification Notes (S4-TST-03 — Sprint 4 / Week 8)

- **Target Environment:** `https://cyberhub-team.vercel.app` (`Superadmin`: Danreih Laraza; Chrome DevTools: Console & Network)
- **Verified Results:**
  - **Generation Flow & Module Access:** Confirmed `Reports` displays `View: Allowed`, `Create: Allowed`, `Edit: Allowed`, and `Delete: Allowed`; clicking `Generate Report` shows `Generating report...` during request execution before rendering results.
  - **Product & Employee Reports:** Verified `Product Master List` (`product-master-list?search=` -> HTTP `200`, `8 record(s)`, `PROD01`–`PROD08`), `Active Employees` (`active-employees?search=` -> HTTP `200`, `11 record(s)`), `All Employees` (`all-employees?search=` -> HTTP `200`, `11 record(s)`), and `Employee Job History` (`employee-job-history?search=` -> HTTP `200`, `0 record(s)` / `No records found.`).
  - **Top N, Date Range & Ranking/Grouping Controls:** Verified `Top Customers` (`CUST10 — Manuel Rico`, `730.00`), `Top Products` (`PROD02`, `2.00` pkg, `730.00`), and `Top Sales` (`00000006`, `730.00`), plus tested `Top Products` with `From date: 09/12/2026`, `To date: 09/12/2026`, and `Top results: 1` (HTTP `200`, `Top 1 · From: 2026-12-09 · To: 2026-12-09 · Ranked by quantity sold`, `1 record(s)`).
  - **Rights & Permissions (`Reports`):** Checked `Rights & Permissions` for `Paul George — User (qa-user@cyberhub.local)` and confirmed `Reports` exposes `VIEW`, `CREATE`, `EDIT`, and `DELETE` checkboxes (unchecked/defaulting to no access when unassigned) with no separate per-report toggles.
  - **Print / Save as PDF:** Clicking `Print / Save as PDF` opened the browser print preview with a print-styled layout (`CyberHub Management Portal` / `Top Products` / filter summary and table on 1 page, with navigation sidebar and DevTools excluded).