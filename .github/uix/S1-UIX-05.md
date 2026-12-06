# CyberHub — Customer Portal

A web-based **Customer Portal** for **CyberHub**, giving users a centralized dashboard to view account details and track the rollout status of upcoming e-commerce features.

## Overview

The Customer Portal serves as the authenticated home view for customers, featuring top navigation and a status-driven dashboard that separates live features from modules currently in development.

### Top Navigation
* **Dashboard** — Main portal overview and account summary.
* **Shop Products** — Product catalog view (in development).
* **My Cart** — Shopping cart management (in development).
* **Checkout** — Order checkout flow (in development).
* **My Orders** — Customer order history (in development).
* **My Profile** — Account profile management (available).
* **Sign out** — Ends the active user session.

## Portal Features & Status

| Module | Status | Description | Notes |
| :--- | :--- | :--- | :--- |
| **My Profile** | Available Now | Review account details, email address, and customer number. | Accessible via **Open Profile**. |
| **Shop Products** | In Development | Product browsing view (`View Shopping Status`). | Planned to return once the PostgreSQL customer catalog is connected. |
| **My Cart & Checkout** | In Development | Cart management and checkout (`View Cart Status`). | Planned separately; no payments or orders are collected yet. |
| **My Orders** | In Development | Order history view (`View Orders Status`). | Planned once secure customer orders are implemented. |

### Account Summary Widget
Displays key customer metadata at a glance:
* **Customer number** (e.g., `CUST9`)
* **Email address** (e.g., `marc.lopez@neu.edu.ph`)
* **Phone** (shows `Not provided` when unset)
* **Account status** (e.g., `active`)

## Project Structure

```text
.
├── docs/
│   └── screenshots/
│       └── customer-dashboard.png
├── src/
│   ├── components/
│   │   ├── Navbar.tsx
│   │   ├── FeatureCard.tsx
│   │   └── AccountSummaryCard.tsx
│   └── pages/
│       └── DashboardPage.tsx
└── README.md