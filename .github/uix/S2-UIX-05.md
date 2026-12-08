# Usability Review of Built Screens

- **Task:** Usability review of built screens
- **Assignee:** UI/UX Designer
- **Last Updated:** 2026-12-06

## 1. Findings
- **My Orders & Checkout Errors:** `My Orders` displays a raw database error (`column "delivery_address" does not exist`), and `Checkout` / `My Orders` show `Loading...` states that should handle errors or empty states cleanly.
- **Dashboard Status Labels:** Cards for `Shop Products`, `My Cart & Checkout`, and `My Orders` still say `IN DEVELOPMENT` even though those screens are built.
- **Profile & Cart Clarity:** `My Profile` shows `Not provided` for phone and address with no direct edit fields shown there, while `My Cart` and `Shop Products` are clear and easy to follow.

## 2. Fix List
- Replace raw database/loading errors on `My Orders` and `Checkout` with clear user messages and proper empty/loaded states.
- Update dashboard module statuses to match what is actually live.
- Add clear feedback when items are added, updated, or removed in the shop and cart.

## 3. Visual Previews
![Shop Products](./image_fa6f03.jpg)
![Dashboard](./image_fa6f3d.jpg)
![My Cart](./image_fa6f9c.jpg)
![Checkout](./image_fa6fbe.jpg)
![My Orders](./image_fa72bf.jpg)
![My Profile](./image_fa72fc.jpg)
```[cite: 14, 15, 16, 17, 18, 19, 22]