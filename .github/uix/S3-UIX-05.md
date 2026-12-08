# Usability Review of Built HR Screens

- **Task:** Usability review of built screens
- **Assignee:** UI/UX Designer
- **Last Updated:** 2026-12-08

## 1. Findings
- **Empty Departments & Jobs Tables:** `Departments` and `Jobs` currently show `No departments found.` and `No jobs found.` without clarifying whether data is empty or filtered.
- **Unassigned Employee Fields & Action Clipping:** Sample employee records (`EMP02`) show `Unassigned` for department and job, while row actions on the right (`Separation D...`) clip horizontally.
- **Permission & Profile Visibility:** Module access badges (`View`, `Create`, `Edit`, `Delete`, `View Job History`) are clear at the top, and `View Profile` / job history visibility should be checked across roles.

## 2. Fix List
- Keep clear empty messages and `Reset` actions across `Departments`, `Jobs`, and filtered `Employee Records`.
- Prevent horizontal clipping on employee table action buttons so `View Profile`, `Edit`, and status/separation controls stay readable.
- Ensure restricted job history and salary fields remain protected when `View Job History` is not allowed.

## 3. Visual Previews
![Human Resources](./image_364a5d.png)