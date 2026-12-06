# [S1-UIX-05] Usability Review of Built Screens & Fix List

- **Task ID:** `S1-UIX-05`
- **Task Name:** Usability review of built screens and fix list
- **Sprint / Week:** `Sprint 1` | `Week 2` | `2 pts`
- **Assignee:** UI/UX Designer
- **Figma File Link:** [https://www.figma.com/design/lh4I5nrLXfW2fF3RrMstXH/Custom-Login-page-and-Signup-page-UI--Community-?node-id=0-1&p=f&t=ztd6yLb4LWMliEFH-0]
- **Last Updated:** 2026-12-06

---

## 1. Review Scope & Screens Audited

| Screen Name | Route / Section | Access Scope | Audit Status | Key Focus Areas |
| :--- | :--- | :--- | :--- | :--- |
| **Sign In (`Welcome back`)** | `#login` / Auth Entry | Unauthenticated Staff | Reviewed | Centered card layout, email/password inputs, password recovery link, and account creation navigation |
| **Create Your Account** | `#register` / Auth Entry | Eligible Employees | Reviewed | Employee number input (`e.g. E1234`), password confirmation, pending-approval notice box, and sign-in switch link |
| **User Management** | `#user-management` (`ADMINISTRATION`) | Admin / Superadmin | Reviewed | Search input truncation, missing employee numbers (`N/A`), `PASSWORD SETUP` badge clarity, and destructive/approval action hierarchy |
| **Customer Accounts** | `#customer-accounts` (`ADMINISTRATION`) | Admin / Superadmin | Reviewed | Standalone header/navigation inconsistency vs. main portal shell, text legibility/contrast on helper labels, and customer number format consistency |
| **Rights & Permissions** | `#rights-permissions` (`ADMINISTRATION`) | Superadmin Only | Reviewed | Unselected dropdown empty state guidance, permission policy visibility, and expected post-selection CRUD matrix affordance |

---

## 2. Screen-by-Screen Usability Findings

### A. Sign In (`Welcome back`)
- **Focused Auth Card:** The centered dark card with the `CH` / `CyberHub Management Portal` header, `Email address` (`you@example.com`), `Password` (`Enter your password`), primary `Sign in` button, `Forgot password?` link, and `Don't have an account? Create Account` prompt is clean and easy to scan.
- **Password Visibility & Feedback:** There is no show/hide password toggle on the `Password` field, and helper text/error states are not shown in the default view.
- **Secondary Text Contrast:** Subtitles and helper links (`Sign in to access your CyberHub account`, `Forgot password?`, and `Don't have an account?`) appear slightly dim against the dark card surface.

### B. Create Your Account
- **Clear Onboarding Rules:** Explains up front that registration requires an active employee record and administrator approval before sign-in, and reinforces this inside a callout box (`Registration is available only to eligible employees. New accounts start with pending status and have no module access until approved.`).
- **Field Validation & Format Guidance:** `Employee number` shows placeholder `e.g. E1234` and `Password` notes `At least 8 characters`, while `Confirm password` (`Re-enter your password`) and `Password` lack inline complexity hints or visibility toggles.
- **Card Length & Vertical Density:** With four input fields, the `Create Account` button, the policy callout box, and the `Already have an account? Sign in` link, the card feels tall on shorter viewports and has slightly soft secondary text contrast.

### C. User Management (`#user-management`)
- **Search Input Clipping:** The search box (`Search name, email, or employee...`) visually clips the end of the placeholder text (`employee num...`) on desktop widths.
- **Placeholder IDs (`N/A`):** All three listed accounts (`Operations Admin`, `Staff Member`, `Pending Applicant`) show `N/A` under the employee name sub-label, which may make employee lookup unclear if employee numbers are expected.
- **Status & Setup Badges:** `Admin` / `User` role pills, `Active` / `Pending` status badges, and `Required` password setup pills are easy to scan, though `Required` does not clarify whether a setup link/invite has been sent or is pending action.
- **Action Button Density:** Rows include `Edit` and `Block` (plus `Approve` for pending users); placing `Block` as a solid/red-tinted action right next to `Edit` increases accidental-click risk without clear visual separation.

### D. Customer Accounts (`#customer-accounts`)
- **Navigation Shell Mismatch:** Unlike `User Management` and `Rights & Permissions` (which use the persistent left sidebar and `Rolando Dala Jr.` / `Sign out` top bar), `Customer Accounts` renders a standalone top bar with `Back to Staff Dashboard` on the right and no left sidebar.
- **Helper & Table Text Legibility:** Secondary helper text (`Search by customer name, number, or email`, result count caption, and small status/action labels) appears slightly soft/low-contrast or slightly blurred at current resolution, making quick scanning harder.
- **Customer Number Format Inconsistency:** `Marc S. Lopez` uses a short ID (`CUST9`), whereas `Baljeet` and `elias asne` use long alphanumeric strings (`C4844EC7780639951F3`, `CB074C987FBD6F9D334D`), and capitalization in `elias asne` is inconsistent.
- **Search Placement & Redundancy:** The search input sits inside the card below the `+ Add Customer Account` button and repeats the instructions above and below the input field, adding vertical noise.

### E. Rights & Permissions (`#rights-permissions`)
- **Clear Hierarchy & Empty State:** The `SUPERADMIN ONLY` eyebrow, `Select an Account` card, and `Permission Policy` card are cleanly separated and easy to read.
- **Empty Matrix Affordance:** When `Select an account` is unselected, the placeholder box (`Select an account to view or update its module permissions.`) communicates the current state well, but users cannot preview which modules (`Customer`, `Product`, `Human Resources`, `Sales`, `Reports`) or actions (`View`, `Create`, `Edit`, `Delete`) will appear once an account is chosen.

---

## 3. Prioritized Fix List

| ID | Screen | Severity | Issue Description | Recommended Fix |
| :--- | :--- | :--- | :--- | :--- |
| **FIX-01** | Customer Accounts | **High** | Navigation shell differs from the rest of the portal (missing persistent sidebar/header consistency; uses `Back to Staff Dashboard`). | Standardize layout shell or clearly document why `Customer Accounts` uses a focused standalone view, and keep top-right navigation consistent. |
| **FIX-02** | User Management | **Medium** | Search placeholder text (`employee num...`) is clipped inside the input field. | Widen the search input slightly or shorten placeholder copy to `Search name, email, or ID...`. |
| **FIX-03** | User Management | **Medium** | `Block` action sits directly adjacent to `Edit` with similar visual weight, risking misclicks. | Add spacing between `Edit` and `Block`, style `Block` as a clear destructive action, and confirm before blocking. |
| **FIX-04** | Customer Accounts | **Medium** | Helper copy, table cells, and small badges have low visual contrast / softness in the dark theme. | Increase text contrast and font weight slightly for secondary labels, helper captions, and table cells. |
| **FIX-05** | Sign In & Create Account | **Medium** | Password fields lack show/hide visibility toggles and secondary helper text has low contrast on dark surfaces. | Add password visibility toggles on password/confirm fields and brighten secondary labels/links for readability. |
| **FIX-06** | Customer Accounts | **Low** | Inconsistent name casing (`elias asne`) and mixed customer ID lengths (`CUST9` vs. long hex IDs). | Normalize display name formatting/casing and verify whether customer IDs should follow a uniform format. |
| **FIX-07** | Rights & Permissions | **Low** | No preview or hint of the permission matrix structure before selecting an account. | Keep the current empty message and optionally note that module CRUD toggles load upon account selection. |

---

## 4. Handoff & Visual Previews
- **Figma Frame / Page Name:** `🔍 Usability Review — Auth, Admin & Permissions UI (S1-UIX-05)`

### Sign In (`Welcome back`)
![Sign In UI](./image_f7c867.jpg)

### Create Your Account
![Create Account UI](./image_f7c883.jpg)

### User Management
![User Management UI](./image_f7c484.png)

### Customer Accounts
![Customer Accounts UI](./image_f7c4be.jpg)

### Rights & Permissions
![Rights & Permissions UI](./image_f7c4e5.png)
```[cite: 2, 3, 4, 5, 6, 7]