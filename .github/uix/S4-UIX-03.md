# Report Screens and Audit-Viewer

- **Task:** Report screens (7 reports, filters, Print / Save as PDF) and audit-viewer
- **Sprint / Week:** Sprint 4 | Week 7
- **Assignee:** UI/UX Designer
- **Last Updated:** 2026-12-09

## 1. Screen Scope & Controls
- **Reports Module:** Workspace module (`Reports`) inside `CyberHub Management Portal` showing `Module Access` permissions (`View`, `Create`, `Edit`, `Delete` — `Allowed`), a report selector (`Product Master List` in the 7-report suite), optional `Search` filter (`Product code or description`), `Generate Report`, `Reset`, `Print / Save as PDF`, generation metadata (`Generated: Dec 9, 2026, 11:48 AM`, `8 record(s)`, `All matching records`), and a results table (`PRODUCT CODE`, `DESCRIPTION`, `UNIT`, `CURRENT PRICE`, `PRICE EFFECTIVE DATE`).

- **Audit Log (Superadmin Only):** Read-only `SUPERADMIN ONLY` view (`Audit Log`) for reviewing recorded database changes (`Activity history`, newest first, Philippine time) with `Refresh`, `Search` (`Record ID, actor, or table`), `Table name (optional)` (e.g., `sales`), `Database action` (`All actions`), `From date` / `To date`, `Search` / `Reset`, and a log table (`LOG ID`, `DATE AND TIME`, `TABLE`, `RECORD`, `EVENT`, `ACTOR`, `DETAILS` with `View changes`).

## 2. Layout & State Notes
- **Report Generation & Export:** Pairs filter inputs (`Report` type, optional search, `Generate Report`, `Reset`) with a clean `Print / Save as PDF` action and record count summary above the tabular output.
- **Audit Viewer Read-Only & Filtering:** Clearly marks `Audit Log` as read-only for `Superadmin`, shows multi-table activity (`customer`, `payment`, `salesdetail`, `sales`, `user_rights`, `users`, `employee`) and actors (`Database / system`, ` NAME — User #17`), and exposes `View changes` triggers per row.

## 3. Visual Previews
![Reports — Product Master List](./image_7fdec1.png)
![Audit Log](./image_7fdfb5.png)