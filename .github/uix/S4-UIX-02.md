# Wireframes: Payment and Balance Screens

- **Task:** Wireframes: payment and balance screens
- **Assignee:** UI/UX Designer
- **Last Updated:** 2026-12-09

## 1. Screen Scope & Controls
- **Checkout & Order Submission:** Customer Portal `Checkout` view with top navigation, empty-cart prompt (`Shop products`), required `Full delivery address *` field (`10–500 characters`), and `Submit order` / `Edit cart` actions.
- **Order & Account Context:** `My Orders` shows submitted orders starting as `pending` (`Back to Shop`), while `Customer Dashboard` and `My Profile` display customer account info (`CUST9`, email, phone, address, `active` status) without a dedicated balance or payment screen yet.
- **Payment Scope Notes:** Checkout copy notes that no online/card payment is collected at checkout, no stock is reserved on submission, and final pricing is server-checked.

## 2. Wireframe & State Notes
- **Checkout States:** Handles an empty cart cleanly with a direct `Shop products` button and keeps `Submit order` disabled until items and a valid address are present.
- **Balance & Error Gaps:** Dedicated payment/balance screens are not yet shown, and `My Orders` currently displays a raw `column "delivery_address" does not exist` error with a `Loading...` box that needs clean empty/error states.

## 3. Visual Previews
![Checkout](./image_7f7264.png)
![Customer Dashboard](./image_7f7948.png)
![My Orders](./image_7f79c1.png)
![My Profile](./image_7f79e0.png)
```[cite: 7, 8, 12, 13]