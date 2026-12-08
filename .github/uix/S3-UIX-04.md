# Hi-Fi Mockups and Handoff Notes

- **Task:** Hi-fi mockups and handoff notes
- **Sprint / Week:** Sprint 3 | Week 5 (Due Day 5)
- **Role:** UI/UX Designer
- **Status:** Not started
- **Last Updated:** 2026-12-08

## 1. Visual & Layout Specs
- **Theme & Surfaces:** Match CyberHub's dark portal layout with clear section cards for `Departments`, `Jobs`, `Employee Records`, and the `Employee Profile` view.
- **Permission Badges & Controls:** Show module access indicators (`View`, `Create`, `Edit`, `Delete`, `View Job History`) and gate action buttons/controls according to assigned user rights.
- **Job Timeline & Profile:** Display chronological promotion, transfer, job, department, effective date, and salary entries cleanly inside the employee profile view.

## 2. Developer Handoff Notes
- **CRUD & Status Flows:** Wire `Add Department`, `Add Job`, `Add Employee`, `Edit`, `View Profile`, and employee soft delete/restore with separation date handling.
- **Validation & Edge Cases:** Enforce required fields and prevent duplicate effective dates on job history entries.
- **Access Enforcement:** Hide or restrict job history and salary visibility when `View Job History` is not granted, and reflect server/permission checks on UI actions.

## 3. Visual Preview
![Human Resources Hi-Fi Reference](./image_364a5d.png)