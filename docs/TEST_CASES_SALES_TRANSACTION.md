# CyberHub Sales Transaction & Price-as-of-Date Test Cases (S4-TST-01)

- **Target Environment:** https://cyberhub-team.vercel.app
- **Sprint / Week:** Sprint 4 / Week 7
- **Role:** Tester (QA)
- **Scope:** Sales header and line-item creation, historical `price_as_of_date` lookup from `pricehist`, quantity/line-total calculation, customer/product eligibility validation, and delete protection when details or payments exist.

## 1. Sales Transaction Creation & Line Items
- **TC-SLS-01 (Create Valid Sales Header & Line Items):** Authorized user creates a sales transaction with a valid active customer, valid sales date, and one or more active products with positive quantities; header total and per-line amounts calculate accurately.
- **TC-SLS-02 (Missing or Invalid Customer / Product Guard):** Creating a sale without a customer, with an inactive/deleted customer or product, or with zero/negative quantity is rejected with a clear validation error.
- **TC-SLS-03 (Multi-Item Sale & Duplicate Line Handling):** Adding multiple distinct products to a single sales transaction stores each detail line cleanly and sums the grand total accurately without overwriting existing lines.
- **TC-SLS-04 (Per-Right Permission Enforcement on Sales):** User with `Sales` `can_view` can view sales records, while create/edit/delete controls and endpoints remain blocked unless `can_create`, `can_edit`, or `can_delete` is granted.

## 2. Price-as-of-Date Lookup (`pricehist`)
- **TC-SLS-05 (Historical Price Resolution on Transaction Date):** Selecting a product and sales date automatically resolves the effective unit price from `pricehist` on or before that transaction date (`effdate <= salesdate`), ignoring future price changes dated after `salesdate`.
- **TC-SLS-06 (Price Change Boundary — Exact Effective Date):** When a product has multiple `pricehist` entries (such as `PROD02` with `320.00` on `2026-01-15`, `350.00` on `2026-07-01`, and `365.00` on `2026-11-01`), sales dated between `2026-07-01` and `2026-10-31` resolve `350.00`, while sales on or after `2026-11-01` resolve `365.00`.
- **TC-SLS-07 (Product Without Price History on Sales Date):** Attempting to add a product whose earliest `effdate` is after the chosen sales date (or has no active price record) is blocked cleanly with a clear error message.

## 3. Sales Delete Guard & Integrity
- **TC-SLS-08 (Delete Blocked When Sales Details or Payments Exist):** Attempting to delete a sales transaction that has linked sales detail lines or recorded payments is rejected by DB/API integrity rules (`S4-DBA-05`), preserving financial audit history.

## Live Verification Notes (S4-TST-01 — Sprint 4 / Week 7)

- **Target Environment:** `https://cyberhub-team.vercel.app` (`Superadmin`: Danreih Laraza; Chrome DevTools: Console & Network)
- **Verified Results:**
  - **Module Access & Search:** Confirmed `Sales` displays `View: Allowed`, `Create: Allowed`, `Edit: Allowed`, and `Delete: Allowed`; searching a non-matching term (`fdwdwad`) returns `0 transaction(s)` cleanly.
  - **Sales Header Creation & Empty-Header Delete:** Created sale `00000001` (`2026-12-09`, `CUST10 — Manuel Rico`, `COD`, `EMP07 — Danreih Laraza`, `Active`), opened `Sale Details` and `Transaction Payments`, and deleted `00000001` while empty (`DELETE /api/sales/00000001` -> HTTP `200`, `"Sale deleted."`).
  - **Current vs. Historical `pricehist` Resolution (`PROD02`):** Confirmed `PROD02` (`RJ45 Modular Plug (100/pack)`) has active prices `365.00` (`2026-11-01`), `350.00` (`2026-07-01`), and `320.00` (`2026-01-15`). On sale `00000002` (`2026-12-09`), `PROD02` populated `365.00` and saved with total `730.00` (`Unpaid` in `Sales Balances`). On sale `00000005` (`2026-08-15`), `PROD02` resolved the historical price `350.00`.
  - **Active-Item Delete Guard (`TC-SLS-08`):** Attempting to delete sale `00000002` while it still had active line items returned HTTP `409 (Conflict)` on `DELETE /api/sales/00000002` and displayed `"Delete active sale items before deleting the sale."`.