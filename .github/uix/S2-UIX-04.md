# Empty, Error and Confirm-Delete States

- **Task:** Empty, error and confirm-delete states
- **Assignee:** UI/UX Designer
- **Last Updated:** 2026-12-06

## 1. Empty States
- **Shop Products:** Show a no-results message and a `Clear` button when search or unit filters match 0 items.
- **My Cart / My Orders:** Show an empty state with a link back to `Shop Products` when there are no items or orders.
- **Rights & Permissions:** Keep the prompt to select an account before showing permissions.

## 2. Error States
- **Form Validation:** Show clear messages for invalid inputs (e.g., short passwords or delivery address outside 10–500 characters).
- **Backend / Loading Errors:** Replace raw errors (like missing database columns) with a clear message and avoid leaving screens stuck on `Loading...`.

## 3. Confirm-Delete / Destructive Actions
- **Cart & Account Actions:** Confirm before removing or blocking items/accounts, showing the item or user name and a `Cancel` option.

## 4. Visual Previews
![My Cart](./image_fa6f9c.jpg)
![Checkout](./image_fa6fbe.jpg)
![My Orders](./image_fa72bf.jpg)
```[cite: 16, 17, 18, 21]