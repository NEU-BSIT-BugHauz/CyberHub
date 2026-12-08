# Job Timeline Component Design

- **Task:** Job timeline component design
- **Assignee:** UI/UX Designer
- **Last Updated:** 2026-12-08

## 1. Component Purpose & Fields
- **Career Timeline:** Shows chronological promotions, transfers, effective dates, department/job assignments, and salary changes inside the HR employee profile view.
- **Entry Controls:** Supports adding, editing, or deleting entries where permitted, while blocking duplicate effective dates.

## 2. Permission & Empty States
- Restricts or hides job history and salary details when the `View Job History` right is not granted.
- Handles empty or unpermitted states cleanly without exposing restricted records.

## 3. Visual Previews
![Human Resources](./image_364a5d.png)