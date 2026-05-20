# Transportation Management System — Build Plan

A dark-themed (Charcoal & Ember) web TMS with strict dispatcher-level data isolation, central admin curation of carriers/shippers, and a full KPI analytics dashboard.

## 1. Backend (Lovable Cloud)

Enable Lovable Cloud for auth + Postgres + RLS.

### Tables
- `profiles` — id (FK auth.users), full_name, email, status (`active`|`suspended`), created_at
- `user_roles` — user_id, role (`super_admin` | `dispatcher`) — separate table (security)
- `carriers` — id, name, mc_number, dot_number, contact_name, contact_email, contact_phone, status (`approved`|`pending`), notes, created_by
- `shippers` — id, name, contact_name, contact_email, contact_phone, address, status, created_by
- `drivers` — id, name, phone, email, license_number, assigned_dispatcher_id, carrier_id, status, created_at
- `loads` — id, load_number, shipper_id, carrier_id, driver_id, assigned_dispatcher_id, origin, destination, pickup_date, delivery_date, status (`pending`|`in_transit`|`delivered`|`cancelled`|`paid`), gross_revenue, carrier_pay, other_expenses, customer_name, created_at
- `invoices` — id, load_id, assigned_dispatcher_id, amount, status (`pending`|`paid`), issued_at, paid_at
- `activities` — id, assigned_dispatcher_id, load_id, type, description, created_at

Computed: `net_profit = gross_revenue - carrier_pay - other_expenses` (view + dashboard math).

### Security
- `has_role(user_id, role)` SECURITY DEFINER function (avoids RLS recursion)
- `is_super_admin(user_id)` helper
- RLS on every table:
  - Super Admin: full read/write everywhere
  - Dispatcher: SELECT/UPDATE only rows where `assigned_dispatcher_id = auth.uid()`
  - Dispatchers: read-only on `carriers` / `shippers` (status='approved'), no INSERT/UPDATE
  - Only Super Admin can INSERT/UPDATE/DELETE `user_roles`, `profiles.status`, carriers, shippers
- Auto-create profile + default dispatcher role on signup via trigger
- First registered user → auto-promoted to `super_admin` via trigger (bootstrap)

## 2. Frontend

### Routes
- `/login`, `/signup` (public)
- `/_authenticated` layout (gates everything below; session hydration via beforeLoad)
- `/_authenticated/dashboard` — KPI dashboard (scoped by role)
- `/_authenticated/loads` — list/create/edit assigned loads
- `/_authenticated/drivers` — list/create/edit assigned drivers
- `/_authenticated/carriers` — read-only for dispatcher, full CRUD for admin
- `/_authenticated/shippers` — same
- `/_authenticated/invoices` — invoices view
- `/_authenticated/admin/users` — Super Admin only: create/edit/suspend dispatchers, assign roles

### Dashboard widgets (role-scoped)
- KPI cards: gross revenue, net profit, expenses, profit margin, active loads, completed loads, pending payments
- Charts (Recharts): revenue/profit over time (weekly + monthly), loads by status
- Super Admin only: dispatcher leaderboard (revenue/profit per dispatcher), dispatcher breakdown chart
- Filters: date range, dispatcher (admin), customer, carrier
- Export: CSV button for filtered data

### Design system
Charcoal & Ember dark theme in `src/styles.css`:
- bg `#1a1a1a`, surface `#2d2d2d`, border `#4a4a4a`, accent `#e85d3a`
- Sidebar nav (collapsible), top header with user menu
- All colors via semantic tokens, no hardcoded hex in components

## 3. Tech notes
- TanStack Start route guards via `_authenticated` layout
- Server fns with `requireSupabaseAuth` for any mutation/admin query
- Recharts for charts, shadcn for UI, lucide for icons
- Cloud queries scoped by RLS — defense in depth, no client-side role checks for security

## 4. Out of scope for v1
- Email notifications, document uploads, GPS tracking, payment processing, multi-tenancy beyond dispatcher isolation, mobile app, audit log UI (data captured in `activities` only)

Approve and I'll build it.