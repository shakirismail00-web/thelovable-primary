# Invoices & Payments Module Redesign

Complete overhaul of the invoicing module to separate Accounts Receivable (customer/shipper invoices) from Accounts Payable (carrier payments), with a finance dashboard, aging buckets, alerts, detail pages, and reporting.

## Scope

### 1. Database (Supabase migration)

New / extended tables:

- **`customer_invoices`** (AR) — invoice_number (auto), load_id, shipper_id, invoice_date, due_date, terms_days (default 30), amount, paid_amount, balance (generated), status (`draft|sent|viewed|partial|paid|overdue|collections`), payment_method, factoring_company_id, last_followup_at, viewed_at, sent_at, notes, internal_notes, created_by, dispatcher_id, timestamps.
- **`carrier_payments`** (AP) — carrier_invoice_number, load_id, carrier_id, delivery_date, invoice_received_date, due_date, terms_days (default 30), amount, paid_amount, balance (generated), status (`awaiting_docs|invoice_received|ready|scheduled|paid|overdue|on_hold`), quick_pay (bool), factoring_company_id, payment_method (`ach|check|wire|quickpay`), payment_reference, paid_at, scheduled_for, docs_pod (bool), docs_bol (bool), docs_invoice (bool), docs_ratecon (bool), notes, internal_notes, hold_reason, dispatcher_id, timestamps.
- **`factoring_companies`** — name, contact, phone, email, address, remittance_email, mc_number, notes.
- **`invoice_documents`** — polymorphic (invoice_kind `customer|carrier`, invoice_id, type `invoice|pod|bol|ratecon|lumper|detention|proof_of_payment|other`, file_path, file_name, uploaded_by).
- **`payment_history`** — polymorphic (invoice_kind, invoice_id, amount, payment_method, reference, paid_at, recorded_by, note).
- **`invoice_notes`** — polymorphic (invoice_kind, invoice_id, body, author_user_id, pinned).
- **`invoice_reminders`** — polymorphic, sent_at, channel (`email|manual`), template, sent_by.
- **`invoice_audit_log`** — polymorphic, action, field_changed, old_value, new_value, actor_user_id.

Triggers/functions:

- `set_invoice_number()` — auto-generates `INV-YYYY-NNNN` for customer invoices.
- `set_carrier_invoice_number()` — auto-generates `BILL-YYYY-NNNN`.
- `update_invoice_status()` — recomputes `paid|partial|overdue` based on `paid_amount`, `balance`, `due_date`.
- `*_audit_trigger` for both invoice tables.
- Generated columns: `balance = amount - paid_amount`, `aging_days = today - due_date` (computed in views).
- Views: `v_ar_aging_buckets`, `v_ap_aging_buckets`, `v_finance_kpis`.

RLS:

- SELECT: any authenticated user (read-only visibility).
- INSERT/UPDATE/DELETE on invoices, payments, factoring_companies: super admin only.
- INSERT on `payment_history`, `invoice_notes`, `invoice_reminders`, `invoice_documents`: super admin only.
- `invoice_audit_log`: SELECT all auth, INSERT trigger-only.

Storage bucket: `invoice-documents` (private).

Backfill: migrate existing `public.invoices` rows into `customer_invoices` (best-effort using existing load linkage); leave legacy `invoices` table intact for now to avoid breaking the legacy page.

### 2. Backend helpers (`src/lib/invoices.ts`)

- `fetchAr()`, `fetchAp()`, `fetchInvoice(kind, id)`.
- `fetchFinanceKpis()` — single round-trip returning all dashboard KPIs (AR outstanding, due-this-week, overdue, avg-days-to-receive, MTD revenue, paid/unpaid ratio; same for AP; cash-flow health).
- `fetchAgingBuckets(kind)` — returns buckets `current|1-15|16-30|31-45|46-60|60+` with count + total.
- `fetchAlerts()` — unpaid carriers >20d, overdue customers, missing docs, quickpay-due-today, large balances.
- Mutations: `recordPayment`, `markPaid`, `scheduleCarrierPayment`, `holdCarrierPayment`, `addReminder`, `addNote`, `uploadInvoiceDoc`, `createCustomerInvoice`, `createCarrierPayment`, `updateInvoice`.
- CSV/Excel/PDF export helpers built on existing `exportCsv` + `pdf-docs`.

### 3. Routes / UI

- **`/_authenticated/invoices`** (rewritten) — finance dashboard at top + two tabs:
  - **Customer Invoices (AR)** — filter chips (Paid, Unpaid, Overdue, Due this week, High value, By shipper, By dispatcher, By factoring), search, table with all required columns, expandable rows showing payment history, row actions menu (mark paid, record partial, resend, download PDF, add note).
  - **Carrier Payments (AP)** — filter chips (Due soon, Overdue, QuickPay, Factoring, Missing docs, High balance, Recently paid), search, table with required columns, document-completeness pill (POD/BOL/INV/RC), row actions (mark paid, schedule, hold, upload proof, add note).
  - Top KPI strip with AR cards, AP cards, and alert cards (yellow >20d, red >30d for carrier payments).
  - Aging-bucket strip (toggle AR/AP).
  - Cash-flow health card (in + out + expected margin + exposure).
- **`/_authenticated/invoices_.customer.$invoiceId`** — Customer invoice detail: load summary, pickup/delivery, carrier used, revenue breakdown, accessorials, timeline, communication log (reminders), documents, payment history, notes.
- **`/_authenticated/invoices_.carrier.$paymentId`** — Carrier payment detail: carrier profile, load, rate confirmation, carrier invoice, POD status with missing-docs warning, payment timeline, accounting notes, factoring details, ACH/check details, approval history.
- **`/_authenticated/invoices_.reports`** — Reports page with AR/AP Aging, Profitability, Carrier Payment, Customer Revenue, Margin, Monthly Cash Flow, Dispatcher Profitability, Customer Payment Trends. Each report has filters + CSV/PDF export.

### 4. UI / Design

- Premium dark accounting feel matching existing module style.
- Color-coded status pills via `StatusPill` (extend with new statuses).
- `recharts` for aging bars, cash-flow line, AR/AP trend.
- Sticky summary bar at top of each tab (totals + paid/unpaid ratio).
- Edit/delete/pay actions hidden for non-admin users (`useUserRole` -> `is_super_admin`).
- Mobile-responsive tables (horizontal scroll + condensed view).

### 5. Out of scope (this iteration)

- QuickBooks live sync, email delivery, view-tracking pixels, recurring billing, bulk processing, payment calendar (placeholders/stubs with TODO badges so the surface exists but does not pretend to be wired).
- Bell notifications system is left as data + dashboard cards only (no global notification center yet).

## Technical notes (engineering)

- Polymorphic `invoice_kind` columns use a check constraint + composite indexes; cleaner than two parallel tables for docs/notes/history.
- Status is recomputed by trigger on `paid_amount` / `due_date` changes; the UI never writes a derived status directly.
- All finance reads go through one `fetchFinanceKpis` RPC-style function returning a JSON aggregate to keep dashboard latency low (single round-trip).
- Server functions are NOT required — the page is admin-gated client-side and RLS is the source of truth for writes; reads use the browser Supabase client.
- Legacy `public.invoices` page is replaced by the new dashboard at the same URL; the legacy table stays in the schema until a follow-up cleanup.

## Build order

1. Run Supabase migration (schema, RLS, triggers, storage bucket, backfill).
2. Add `src/lib/invoices.ts` data layer.
3. Rewrite `src/routes/_authenticated/invoices.tsx` (dashboard + two tabs).
4. Add `invoices_.customer.$invoiceId.tsx` and `invoices_.carrier.$paymentId.tsx` detail pages.
5. Add `invoices_.reports.tsx`.
6. Wire nav (sidebar already has Invoices; add Reports sub-link).

Shall I proceed?
