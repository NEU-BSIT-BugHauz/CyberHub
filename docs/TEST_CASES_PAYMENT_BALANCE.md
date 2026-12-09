# CyberHub Payment & Balance Tests (S4-TST-02)

- **Target Environment:** https://cyberhub-team.vercel.app
- **Sprint / Week:** Sprint 4 / Week 8
- **Role:** Tester (QA)
- **Scope:** Payment recording on sales transactions, partial and full balance settlement calculations, transaction status transitions (`Unbilled`, `Unpaid`, `Partially paid`, `Paid`), `Sales Balances` view and filtering (`Transaction` vs. `Customer`, status filter, search), overpayment/negative balance handling, and delete protection when payments exist.

## 1. Payment Recording & Balance Calculations
- **TC-PAY-01 (Partial Payment Updates Paid & Remaining Balance):** Recording a partial payment against a priced sales transaction generates a receipt, increases `Total paid`, reduces `Outstanding balance` (`sale total - total paid`), and transitions the transaction status to `Partially paid`.
- **TC-PAY-02 (Full Settlement Updates Status to Paid):** Recording payment(s) equal to the full transaction total reduces `Outstanding balance` to `0.00`, displays full-payment confirmation, and sets the transaction status to `Paid`.
- **TC-PAY-03 (Multiple Receipts on a Single Sale):** Recording sequential payments against the same sale lists each receipt (`00000001`, `00000002`, etc.) with its payment date and amount while summing `Total paid` accurately.
- **TC-PAY-04 (Unbilled & Invalid Payment Guard):** Sales with no priced items display `0.00` (`Unbilled`) without charging an invalid balance; invalid or non-positive payment amounts are rejected with a clear validation error.

## 2. Sales Balances View, Filters & Overpayment Handling
- **TC-BAL-01 (Transaction Balance View & Status Accuracy):** `Sales Balances` (`View by: Transaction`) displays `SALE TOTAL (₱)`, `PAID (₱)`, `BALANCE (₱)`, and `STATUS` (`Unbilled`, `Unpaid`, `Partially paid`, `Paid`) consistent with `Sale Details` and `Transaction Payments`.
- **TC-BAL-02 (Customer Balance View, Search & Status Filter):** Switching `View by` (`Transaction` / `Customer`), filtering by `Status`, searching by transaction or customer, and clicking `Refresh` return accurate matching records.
- **TC-BAL-03 (Overpayment / Negative Balance Indicator):** When total payments exceed a sale amount, `Balance = sale total minus payments` yields a negative balance indicating overpayment rather than silently corrupting totals.

## 3. Payment & Sale Delete Integrity
- **TC-PAY-05 (Delete Guard When Payments Are Recorded):** Attempting to delete a sales transaction that has recorded payments is blocked by integrity rules to preserve financial and audit records.

## Live Verification Notes (S4-TST-02 — Sprint 4 / Week 8)

- **Target Environment:** `https://cyberhub-team.vercel.app` (`Superadmin`: Danreih Laraza; Chrome DevTools: Console & Network)
- **Verified Results:**
  - **Initial Priced Balance (`00000006`):** Created sale `00000006` (`2026-12-09`, `CUST10 — Manuel Rico`) with `PROD02` (`2.00` pkg @ `365.00` = `730.00` total); `Sales Balances` displayed `Sale Total: 730.00`, `Paid: 0.00`, `Balance: 730.00`, and `Status: Unpaid`, while unpriced sale `00000003` (`0.00`) showed `Unbilled`.
  - **Partial Payment (`Receipt 00000001`):** Recorded `300.00` with payment date `09/12/2026` (`DD/MM/YYYY`), generating `Receipt 00000001`; `Transaction Payments` updated to `Sale total: 730.00`, `Total paid: 300.00`, and `Outstanding balance: 430.00`, and `Sales Balances` updated `00000006` to `Paid: 300.00`, `Balance: 430.00`, and `Status: Partially paid`.
  - **Full Settlement (`Receipt 00000002`):** Recorded `430.00`, generating `Receipt 00000002` and displaying `"This transaction is fully paid."`; `Transaction Payments` updated to `Total paid: 730.00` and `Outstanding balance: 0.00`, and `Sales Balances` updated `00000006` to `Balance: 0.00` and `Status: Paid`.