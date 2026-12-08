# [S2-UIX-02] Low-Fidelity Wireframes & UI Documentation: Product & Checkout Screens

- **Task ID:** `S2-UIX-02`
- **Task Name:** Wireframes: product and price history screens
- **Sprint / Week:** `Sprint 2` | `Week 2` | `3 pts`
- **Assignee:** UI/UX Designer
- **Figma File Link:** [https://www.figma.com/design/lh4I5nrLXfW2fF3RrMstXH/Custom-Login-page-and-Signup-page-UI--Community-?node-id=0-1&p=f&t=ztd6yLb4LWMliEFH-0]
- **Last Updated:** 2026-12-06[cite: 10, 11, 12]

---

## 1. Screen & Wireframe Inventory

| Screen Name | Route / Section | Access Scope | Status | Structural & Functional Focus |
| :--- | :--- | :--- | :--- | :--- |
| **Shop Products** | `#shop-products` (`Shop Products`) | Authenticated Customer | Built / Active | Search & unit filter bar, product count header, 4-column product grid with effective pricing & `Add to cart` actions, and catalog pricing disclaimer |
| **Checkout (`Order Checkout`)** | `#checkout` (`Checkout`) | Authenticated Customer | Built / Needs DB Fix | Order item summary (`PROD02-plug`), estimated total (`₱365.00`), required `Full delivery address *` input, `Submit order` / `Edit cart` actions, and error banner (`column "delivery_address" does not exist`) |
| **Price History View** | `#price-history` (`Planned / Wireframe`) | Authenticated Customer / Staff | Planned | Historical effective price timeline/table per product (based on `Price effective` dates shown on product cards)[cite: 10, 11, 12] |

---

## 2. Structural Shell & Navigation Architecture

- **Top Navigation Bar:** Full-width dark navigation bar featuring:
  - **Left:** `CH` brand badge paired with `CyberHub` and `Customer Portal` sub-label.
  - **Right:** Navigation links (`Dashboard`, `Shop Products`, `My Cart`, `Checkout`, `My Orders`, `My Profile`) with active pill highlight on the current route, plus a `Sign out` button[cite: 10, 11].
- **Main Content Canvas:** Dark slate/navy background with a centered layout container, clear uppercase eyebrow labels, primary page headings, action buttons, and bottom disclaimer/footer copy[cite: 10, 11].

---

## 3. Screen & Component Specifications

### A. Shop Products (`#shop-products`)
- **Page Header:**
  - `PRODUCT CATALOG` eyebrow label + `Shop Products` heading.
  - Subtitle explaining active CyberHub catalog browsing, prices in Philippine pesos (`₱`), adding priced items to a saved cart, and reviewing before submitting an order.
- **Search & Filter Bar:**
  - `Search products` text input (`Search by product code or description`).
  - `Unit` dropdown selector (`All units`), `Search` button, and `Clear` button.
- **Product Catalog Grid:**
  - Result count indicator (`Showing 8 products`) and a 4-column card grid (`PROD01`–`PROD08`: e.g., `CAT6 UTP Cable (Per Meter)`, `RJ45 Modular Plug (100/pack)`, `24 Port Gigabit Switch`, `Fiber Patch Cord LC LC 3m`, `Thermal Paste Syringe 4g`, `UPS Battery Backup 1000VA`, `Isopropyl Cleaning Solution`, `Cable Tie Assortment Pack`).
  - Each card displays product code, product name, unit (`m`, `pkg`, `ea`, `pc`, `bt`), formatted peso price (`₱27.50` to `₱5,250.00`), `Price effective` date, and an `Add to cart` button.
- **Catalog Footnote:** Notes pricing is based on the latest effective price on or before today's date in the `Asia/Manila` timezone, stock quantities are not tracked in the catalog, and orders are submitted for review with no online payment collected.

### B. Checkout (`#checkout`)
- **Page Header & Status/Error Banner:**
  - `ORDER CHECKOUT` eyebrow + `Checkout` heading + subtitle noting that submitting creates a pending order with no card payment collected.
  - Displays an inline error message (`column "delivery_address" does not exist`) above the order summary card.
- **Order Summary & Total Card:**
  - Lists current cart line item (`RJ45 Modular Plug (100/pack)`, `PROD02-plug`, `Qty 1`, `₱365.00`) and displays `Current estimated total` (`₱365.00`).
- **Delivery Address Card:**
  - `Delivery address` section with `Full delivery address *` textarea (sample value: `28 LEGAL SSS NORTH FAIRVIEW QUEZON CITY`) and helper note (`Required, 10–500 characters. We save this address with your order.`).
- **Actions & Checkout Footnote:**
  - `Submit order` primary button and `Edit cart` secondary button, followed by a note that submitting creates a pending order without online payment, stock reservation, or final server price recheck.

### C. Price History Screen (`#price-history` — Wireframe Scope)
- Designed to complement the `Price effective` dates shown on `Shop Products` cards by letting users inspect historical peso price changes and effective dates for a selected product code[cite: 11, 12].

---

## 4. Handoff & Visual Previews
- **Figma Frame / Page Name:** `📐 Wireframes & UI — Product, Price History & Checkout (S2-UIX-02)`

### Shop Products
![Shop Products UI](./image_f93467.jpg)

### Checkout
![Checkout UI](./image_f93407.jpg)
```[cite: 10, 11, 12]