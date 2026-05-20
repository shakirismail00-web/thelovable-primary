# Professional Create Load Workflow — Build Plan

This is a large scope. I'll ship it in 3 phases so you can review between each. Each phase is independently usable.

## Phase 1 — Schema + Full-Page Multi-Tab Create Load (core)

**Database migration** — extend existing tables (additive, non-breaking):

`loads` — add:
- `booked_by_user_id`, `created_by_user_id`, `last_updated_by_user_id` (uuid)
- `updated_at` (timestamptz, with trigger)
- `pickup_time`, `delivery_time` (timestamptz)
- `total_miles`, `weight_lbs`, `piece_count`, `pallet_count`, `load_value` (numeric)
- `commodity`, `truck_type` (enum: dry_van, reefer, flatbed, step_deck, power_only, hotshot, box_truck), `equipment_notes`, `internal_notes`, `driver_instructions`
- `pickup_address`, `pickup_instructions`, `pickup_appointment_type`
- `delivery_address`, `delivery_instructions`, `delivery_appointment_type`, `receiver_company`, `receiver_contact`, `receiver_phone`
- `temperature_controlled` (bool), `hazmat` (bool), `hazmat_class`, `dimensions`, `freight_class`, `special_handling`
- `dispatcher_commission`, `factoring_fee`, `lumper_fee`, `detention`, `layover` (numeric)
- `quick_pay` (bool), `quick_pay_fee`, `payment_status`, `invoice_status`
- Extend `load_status` enum: add `booked`, `tonu`

`shippers` — add: `mc_number`, `billing_address`, `payment_terms`, `credit_score`, `pickup_address`, `appointment_type`

`carriers` — add: `insurance_expiry` (date), `compliance_status`, `carrier_phone`

`drivers` — add: `truck_number`, `trailer_number`, `current_location`

**New tables:**
- `load_documents` — `load_id`, `type` (rate_con, pod, carrier_packet, invoice, insurance, lumper, bol, other), `file_path`, `uploaded_by`, `uploaded_at`. RLS scoped via load's `assigned_dispatcher_id` + super_admin.
- `load_activity_log` — `load_id`, `actor_user_id`, `action`, `field_changed`, `old_value`, `new_value`, `created_at`. Insert-only RLS.

**Trigger:** auto-update `updated_at` + auto-insert audit row on UPDATE.

**Storage bucket:** `load-documents` (private) + RLS.

**Full-page Create Load** (`/loads/new` route, replaces the small dialog):
- 7 tabs: Load Details · Shipper · Receiver · Carrier · Driver · Equipment/Freight · Financial
- Searchable Command-style dropdowns (`cmdk`) for shipper/carrier/driver — auto-fill linked fields
- Auto-generated load number (e.g. `LD-{timestamp}`)
- Real-time RPM + Net Profit + Margin% calculation
- Sticky header with Save/Cancel + tab nav
- Form-level validation (Zod) with field-level errors
- Autosave to `localStorage` as draft

## Phase 2 — Rate Confirmation PDF + Documents

- Print-friendly route `/loads/$id/rate-confirmation` rendered with company logo, all load + carrier + shipper fields, terms, signature lines
- Print button → `window.print()` with print CSS
- Download PDF button → `html2pdf.js` (client-side, no server dep)
- Email button → opens mail client with prefilled subject/body (server email via SMTP requires secret, out of scope unless you add Resend)
- Documents tab on load detail page with drag-drop uploads to `load-documents` bucket, type tagging, list/download/delete

## Phase 3 — Audit log UI + Booked By + Load Detail page

- Load Detail page `/loads/$id` with all sections collapsed in cards
- "Booked By" column + dispatcher avatar on load board
- Activity log timeline component fed from `load_activity_log`
- Super Admin filters: by dispatcher, by status, date range
- Export current view to CSV (already exists; extend)

## Notes / non-changes

- Access control already enforced by existing RLS (dispatchers see own; super admin sees all; shippers/carriers admin-only writes). No policy changes needed beyond new tables.
- "Last updated by" / audit log requires every UPDATE to go through a trigger that reads `auth.uid()` — works because dispatchers use anon-key client with their JWT.
- KPI dashboard already exists from earlier turns; Phase 3 will add the dispatcher leaderboard refinements if not already present.

**Starting with Phase 1 once you approve.** Reply "go" to proceed, or tell me to adjust scope/order.
