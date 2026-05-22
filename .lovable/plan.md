
## Goal

Flip the operational entry point so dispatchers create **Shipments** (freight intake) first, then convert covered shipments into **Loads** (execution). Keep the entire existing Loads module intact — only add a `shipment_id` link and a pre-fill path.

## Approach

Repurpose the existing `shipments` table (it currently only mirrors `loads` via trigger) into a real freight-intake record by adding freight-detail columns and breaking the auto-mirror. Add `shipment_id` to `loads`. Reuse `loads_/new.tsx` for conversion via URL query params.

## Database migration

1. Extend `shipments` table — add columns:
   - `pickup_address text`, `delivery_address text`, `origin text`, `destination text`
   - `commodity text`, `weight_lbs numeric`, `pallet_count int`, `piece_count int`
   - `pickup_time timestamptz`, `delivery_time timestamptz`
   - `customer_rate numeric`, `notes text`
   - `created_by_user_id uuid`
   - Make `load_id` nullable (shipments now exist before loads)
   - Add unique constraint on `shipment_number`

2. Extend `shipment_status` enum — add: `open`, `posted`, `covered`. Keep existing values (`pending`, `booked`, `in_transit`, `delivered`, `cancelled`) for backwards compatibility with current rows synced from loads. New shipments default to `open`.

3. Add `shipment_id uuid` to `loads` (nullable, references `shipments(id) on delete set null`).

4. **Disable** trigger `trg_sync_shipment_from_load` on loads (keep function for reference but DROP the trigger) — shipments should no longer be auto-created from loads. Existing shipment rows remain.

5. Add trigger: when a `load` is inserted with `shipment_id`, mark that shipment `status = 'covered'`.

6. RLS: add insert/update/delete policies for `shipments` for dispatchers (insert own, super_admin all) — currently only SELECT-like policies exist via the trigger path.

## Frontend changes

### New / changed files

- **`src/routes/_authenticated/shipments_.new.tsx`** (new) — "New Shipment" form: shipper, pickup/delivery addresses, dates, commodity, weight, customer rate, notes. Status defaults to `open`.

- **`src/routes/_authenticated/shipments_.$shipmentId.tsx`** (edit existing) — replace/augment with freight-intake detail view. Show all freight fields. Two primary actions:
  - **Cover Shipment / Convert to Load** → navigate to `/loads/new?shipment={id}` (only when status ∈ open/posted)
  - **Cancel Shipment** → set status `cancelled`
  - Status pill + "Mark Posted" toggle
  - If `shipment.load_id` is set, show linked load card with deep-link.

- **`src/routes/_authenticated/shipments.tsx`** (edit) — turn into a freight-intake board:
  - Header CTA changes from Export-only to **"+ New Shipment"** (export stays)
  - KPIs become: Open, Posted, Covered, Cancelled, This Week, Avg Rate
  - Table columns: Shipment #, Shipper, Origin → Destination, Pickup, Delivery, Commodity, Weight, Customer Rate, Status
  - Status filter uses new values (open/posted/covered/cancelled) plus legacy
  - Remove carrier/driver columns (move legacy ones behind an "All" filter for historical rows)

- **`src/routes/_authenticated/loads_.new.tsx`** (edit) — read `?shipment=<id>` query param:
  - On mount, fetch shipment by id and pre-fill: shipper_id, pickup/delivery addresses, origin, destination, pickup_time, delivery_time, commodity, weight, pallet/piece count, customer rate → gross_revenue, notes, shipment_id (hidden, persisted)
  - On save, write `shipment_id` to the new load row. The DB trigger marks the shipment covered.
  - If no `?shipment` param, behaves exactly as today (quick/manual load path preserved).

- **`src/routes/_authenticated/loads.tsx`** (edit) — change primary CTA label from "New load" to **"Quick Load"** (variant outline) and add small helper text "Most loads start as Shipments". Keep the route working unchanged.

- **`src/routes/_authenticated/loads_.$loadNumber.tsx`** (light edit) — if the load has `shipment_id`, show a small "Origin shipment" link in the header.

- **`src/routes/_authenticated.tsx`** (sidebar) — reorder so Shipments sits **above** Loads to reflect the new flow. No new nav item.

## Files NOT changed

- Finance, invoicing, carrier payments, POD/document, driver/truck/carrier modules — untouched.
- Existing `sync_load_accounting_entries` trigger — untouched.
- Shipment activity log trigger — kept (still useful).

## Rollout safety

- All new shipment columns are nullable / defaulted → existing rows still valid.
- `loads.shipment_id` nullable → all current loads unaffected.
- Removing the load→shipment sync trigger only affects *new* loads; legacy shipments remain readable.
- Quick Load path preserves the original emergency workflow.

## Out of scope (call out, don't build)

- Shipment posting to external load boards (DAT/Truckstop) — UI shows `posted` as a status only.
- Carrier rate negotiation / bid workflow.
- Multi-stop shipments (use existing `load_stops` once converted).
