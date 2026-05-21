
-- Extend shippers
ALTER TABLE public.shippers
  ADD COLUMN IF NOT EXISTS legal_name text,
  ADD COLUMN IF NOT EXISTS dba_name text,
  ADD COLUMN IF NOT EXISTS shipper_id_code text,
  ADD COLUMN IF NOT EXISTS ein_number text,
  ADD COLUMN IF NOT EXISTS website text,
  ADD COLUMN IF NOT EXISTS industry text,
  ADD COLUMN IF NOT EXISTS company_size text,
  ADD COLUMN IF NOT EXISTS main_office_address text,
  ADD COLUMN IF NOT EXISTS internal_notes text,
  ADD COLUMN IF NOT EXISTS is_preferred boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS credit_hold boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS credit_hold_reason text,
  ADD COLUMN IF NOT EXISTS risk_score text DEFAULT 'low',
  ADD COLUMN IF NOT EXISTS blacklisted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- Contacts
CREATE TABLE IF NOT EXISTS public.shipper_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipper_id uuid NOT NULL,
  role text,
  name text NOT NULL,
  title text,
  phone text,
  extension text,
  mobile text,
  email text,
  preferred_contact text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.shipper_contacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY sc_select ON public.shipper_contacts FOR SELECT TO authenticated USING (true);
CREATE POLICY sc_admin_ins ON public.shipper_contacts FOR INSERT TO authenticated WITH CHECK (is_super_admin(auth.uid()));
CREATE POLICY sc_admin_upd ON public.shipper_contacts FOR UPDATE TO authenticated USING (is_super_admin(auth.uid()));
CREATE POLICY sc_admin_del ON public.shipper_contacts FOR DELETE TO authenticated USING (is_super_admin(auth.uid()));

-- Locations
CREATE TABLE IF NOT EXISTS public.shipper_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipper_id uuid NOT NULL,
  facility_name text NOT NULL,
  address text,
  contact_name text,
  phone text,
  hours text,
  dock_type text,
  appointment_type text,
  special_instructions text,
  loading_notes text,
  is_favorite boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.shipper_locations ENABLE ROW LEVEL SECURITY;
CREATE POLICY sl_select ON public.shipper_locations FOR SELECT TO authenticated USING (true);
CREATE POLICY sl_admin_ins ON public.shipper_locations FOR INSERT TO authenticated WITH CHECK (is_super_admin(auth.uid()));
CREATE POLICY sl_admin_upd ON public.shipper_locations FOR UPDATE TO authenticated USING (is_super_admin(auth.uid()));
CREATE POLICY sl_admin_del ON public.shipper_locations FOR DELETE TO authenticated USING (is_super_admin(auth.uid()));

-- Documents
CREATE TABLE IF NOT EXISTS public.shipper_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipper_id uuid NOT NULL,
  type text NOT NULL,
  file_path text NOT NULL,
  file_name text,
  expires_at date,
  uploaded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.shipper_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY sd_select ON public.shipper_documents FOR SELECT TO authenticated USING (true);
CREATE POLICY sd_admin_ins ON public.shipper_documents FOR INSERT TO authenticated WITH CHECK (is_super_admin(auth.uid()));
CREATE POLICY sd_admin_upd ON public.shipper_documents FOR UPDATE TO authenticated USING (is_super_admin(auth.uid()));
CREATE POLICY sd_admin_del ON public.shipper_documents FOR DELETE TO authenticated USING (is_super_admin(auth.uid()));

-- Billing
CREATE TABLE IF NOT EXISTS public.shipper_billing (
  shipper_id uuid PRIMARY KEY,
  billing_company_name text,
  ap_contact text,
  billing_email text,
  payment_terms text,
  credit_limit numeric DEFAULT 0,
  outstanding_balance numeric DEFAULT 0,
  quick_pay_enabled boolean DEFAULT false,
  tax_info text,
  invoice_delivery text,
  factoring_company text,
  preferred_payment_method text,
  internal_notes text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.shipper_billing ENABLE ROW LEVEL SECURITY;
CREATE POLICY sb_select ON public.shipper_billing FOR SELECT TO authenticated USING (true);
CREATE POLICY sb_admin_ins ON public.shipper_billing FOR INSERT TO authenticated WITH CHECK (is_super_admin(auth.uid()));
CREATE POLICY sb_admin_upd ON public.shipper_billing FOR UPDATE TO authenticated USING (is_super_admin(auth.uid()));
CREATE POLICY sb_admin_del ON public.shipper_billing FOR DELETE TO authenticated USING (is_super_admin(auth.uid()));

-- Preferences
CREATE TABLE IF NOT EXISTS public.shipper_preferences (
  shipper_id uuid PRIMARY KEY,
  preferred_equipment text,
  preferred_carriers text,
  common_lanes text,
  commodity_types text,
  temperature_requirements text,
  hazmat boolean DEFAULT false,
  weight_limits text,
  appointment_preferences text,
  special_handling text,
  accessorial_preferences text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.shipper_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY sp_select ON public.shipper_preferences FOR SELECT TO authenticated USING (true);
CREATE POLICY sp_admin_ins ON public.shipper_preferences FOR INSERT TO authenticated WITH CHECK (is_super_admin(auth.uid()));
CREATE POLICY sp_admin_upd ON public.shipper_preferences FOR UPDATE TO authenticated USING (is_super_admin(auth.uid()));
CREATE POLICY sp_admin_del ON public.shipper_preferences FOR DELETE TO authenticated USING (is_super_admin(auth.uid()));

-- Comments
CREATE TABLE IF NOT EXISTS public.shipper_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipper_id uuid NOT NULL,
  author_user_id uuid,
  body text NOT NULL,
  sentiment text DEFAULT 'neutral',
  tag text,
  pinned boolean NOT NULL DEFAULT false,
  attachment_path text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.shipper_comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY scom_select ON public.shipper_comments FOR SELECT TO authenticated USING (true);
CREATE POLICY scom_ins ON public.shipper_comments FOR INSERT TO authenticated WITH CHECK (author_user_id = auth.uid());
CREATE POLICY scom_upd ON public.shipper_comments FOR UPDATE TO authenticated USING (author_user_id = auth.uid() OR is_super_admin(auth.uid()));
CREATE POLICY scom_del ON public.shipper_comments FOR DELETE TO authenticated USING (author_user_id = auth.uid() OR is_super_admin(auth.uid()));

-- Compliance logs
CREATE TABLE IF NOT EXISTS public.shipper_compliance_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipper_id uuid NOT NULL,
  check_type text NOT NULL,
  status text NOT NULL DEFAULT 'ok',
  note text,
  checked_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.shipper_compliance_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY scl_select ON public.shipper_compliance_logs FOR SELECT TO authenticated USING (true);
CREATE POLICY scl_admin_ins ON public.shipper_compliance_logs FOR INSERT TO authenticated WITH CHECK (is_super_admin(auth.uid()));
CREATE POLICY scl_admin_upd ON public.shipper_compliance_logs FOR UPDATE TO authenticated USING (is_super_admin(auth.uid()));
CREATE POLICY scl_admin_del ON public.shipper_compliance_logs FOR DELETE TO authenticated USING (is_super_admin(auth.uid()));

-- Audit log
CREATE TABLE IF NOT EXISTS public.shipper_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipper_id uuid NOT NULL,
  actor_user_id uuid,
  action text NOT NULL,
  field_changed text,
  old_value text,
  new_value text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.shipper_audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY sal_select ON public.shipper_audit_log FOR SELECT TO authenticated USING (true);
CREATE POLICY sal_ins ON public.shipper_audit_log FOR INSERT TO authenticated WITH CHECK (true);

-- Audit trigger
CREATE OR REPLACE FUNCTION public.shippers_audit_trigger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE actor uuid := auth.uid();
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.shipper_audit_log(shipper_id, actor_user_id, action) VALUES (NEW.id, actor, 'created');
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.updated_at := now();
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      INSERT INTO public.shipper_audit_log(shipper_id, actor_user_id, action, field_changed, old_value, new_value)
        VALUES (NEW.id, actor, 'status_changed', 'status', OLD.status::text, NEW.status::text);
    END IF;
    IF NEW.credit_hold IS DISTINCT FROM OLD.credit_hold THEN
      INSERT INTO public.shipper_audit_log(shipper_id, actor_user_id, action, field_changed, old_value, new_value)
        VALUES (NEW.id, actor, 'credit_hold_changed', 'credit_hold', OLD.credit_hold::text, NEW.credit_hold::text);
    END IF;
    IF NEW.blacklisted IS DISTINCT FROM OLD.blacklisted THEN
      INSERT INTO public.shipper_audit_log(shipper_id, actor_user_id, action, field_changed, old_value, new_value)
        VALUES (NEW.id, actor, 'blacklist_changed', 'blacklisted', OLD.blacklisted::text, NEW.blacklisted::text);
    END IF;
    RETURN NEW;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS shippers_audit ON public.shippers;
CREATE TRIGGER shippers_audit
BEFORE INSERT OR UPDATE ON public.shippers
FOR EACH ROW EXECUTE FUNCTION public.shippers_audit_trigger();

-- Storage bucket
INSERT INTO storage.buckets (id, name, public) VALUES ('shipper-documents', 'shipper-documents', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "shipper docs read auth" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'shipper-documents');
CREATE POLICY "shipper docs write admin" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'shipper-documents' AND is_super_admin(auth.uid()));
CREATE POLICY "shipper docs update admin" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'shipper-documents' AND is_super_admin(auth.uid()));
CREATE POLICY "shipper docs delete admin" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'shipper-documents' AND is_super_admin(auth.uid()));
