## Carrier Management Module

This is a large module. I'll build it in one cohesive pass: database first, then list page, then multi-tab profile page, all wired to existing dark theme + RBAC (super_admin = full edit, dispatcher = read-only).

### 1. Database (migration)

Extend existing `carriers` table with new columns, and add supporting tables. All tables get RLS: SELECT for all authenticated, INSERT/UPDATE/DELETE for `is_super_admin(auth.uid())` only.

**Extend `carriers`:**
- `legal_name`, `dba_name`, `ein_number`, `website`, `years_in_business` (int)
- `safety_rating` (text: satisfactory/conditional/unsatisfactory/none)
- `dispatch_email`, `factoring_enabled` (bool), `is_favorite` (bool)
- `internal_notes`, `blacklisted` (bool), `blacklist_reason`
- `fraud_risk` (text: low/medium/high), `last_used_at` (timestamptz)

**New tables (all `carrier_id uuid` FK + standard timestamps):**
- `carrier_contacts` — role, name, phone, ext, email
- `carrier_documents` — type, file_path, file_name, expires_at, uploaded_by, uploaded_at
- `carrier_insurance` — provider, agent_name, agent_phone, policy_number, coverage_type (cargo/liability), coverage_amount, expires_at
- `carrier_trucks` — truck_number, plate, vin, truck_type, trailer_type, max_weight, driver_name, active
- `carrier_accounting` (1:1) — factoring_company, factoring_email, factoring_phone, quick_pay_eligible, payment_terms, ach_routing, ach_account, bank_name, remittance_email, credit_limit, notes
- `carrier_comments` — body, author_user_id, sentiment (positive/negative/neutral), tag, pinned, attachment_path
- `carrier_compliance_logs` — check_type, status, note, checked_by, checked_at
- `carrier_audit_log` — actor_user_id, action, field_changed, old_value, new_value, created_at (trigger-populated on carriers updates)

Drivers already exist in `drivers` table linked by `carrier_id` — reuse it.
Business history derived from existing `loads` table (no new table needed).

**Storage:** reuse existing private `load-documents` bucket OR create new `carrier-documents` bucket. I'll create `carrier-documents` (private) with super-admin-only write, all-authenticated read.

### 2. Permissions

Use existing `useAuth().isSuperAdmin` everywhere. All mutating buttons/forms render only if super admin. Server still enforces via RLS.

### 3. List page (`/carriers`)

Replace existing minimal table with:
- Search input (name/MC/DOT/phone/email)
- Filter chips: All / Approved / Pending / Blacklisted / Expired Insurance / Factoring / High Performing
- Sort dropdown (name, last used, total revenue, loads)
- Columns per spec, with status/insurance/factoring badges
- Computed columns (total_loads, total_revenue, last_used) via a single aggregated query from `loads`
- Pagination (20/page)
- Row click → `/carriers/$carrierId`
- Super admin: "Add carrier" button (opens dialog → routes to new detail page or inline)

### 4. Detail page (`/carriers/$carrierId`)

New file `src/routes/_authenticated/carriers_.$carrierId.tsx`. Sticky header (name, MC, status badges, quick call/email buttons, favorite star, super-admin actions: Edit/Blacklist/Delete). Tabs using shadcn `Tabs`:

1. General — editable form (super admin), readonly grid (dispatcher)
2. Contacts — list + add/edit/delete dialog
3. Documents — upload (drag/drop), list with expiry badges, view/download via signed URL
4. Insurance — multiple policies, expiry warnings, status badge
5. Trucks — list + add/edit/delete
6. Drivers — reuse `drivers` table filtered by carrier_id
7. Accounting — single record edit form (super admin only sees sensitive bank fields)
8. Business History — stats cards + monthly revenue chart (recharts, already installed) computed from loads
9. Comments — feed with sentiment tags, pin (super admin), file attachment, mention-style plain text
10. Compliance — checklist (FMCSA, insurance verified, watchlist, fraud flag) + log

### 5. Audit trail

Postgres trigger on `carriers` UPDATE writes to `carrier_audit_log` (similar pattern to existing `loads_audit_trigger`). Shown as a sub-section on General or Compliance tab.

### 6. UI details

- Match existing dark theme via semantic tokens (`bg-muted/30`, `text-muted-foreground`, `StatusPill`)
- Icons: lucide (Truck, Shield, FileText, Users, DollarSign, BarChart3, MessageSquare, ShieldCheck)
- Skeletons during load, empty states per tab
- Confirmation `AlertDialog` for destructive actions
- Insurance expiry: red if past, amber if <30 days, green otherwise

### 7. Files to create/edit

- `supabase/migrations/...` — schema + RLS + storage bucket + audit trigger
- `src/routes/_authenticated/carriers.tsx` — rewrite list
- `src/routes/_authenticated/carriers_.$carrierId.tsx` — new detail page
- `src/components/carriers/*` — small tab components (General, Contacts, Documents, Insurance, Trucks, Drivers, Accounting, History, Comments, Compliance) to keep file sizes reasonable
- `src/lib/carriers.ts` — shared query helpers (carrier stats from loads)

### Notes / trade-offs

- "Mention drivers in comments" rendered as simple `@driver-name` text autocomplete (not full rich-text mentions) to keep scope tight
- "Expiration reminder notifications" implemented as in-app badges on list/dashboard; email notifications skipped (no email infra wired)
- Business history charts: monthly revenue bar chart + summary cards; advanced lane analytics shown as top-5 list
- Existing carrier rows will get sensible defaults for new columns

Approve and I'll execute the migration + build all the screens.