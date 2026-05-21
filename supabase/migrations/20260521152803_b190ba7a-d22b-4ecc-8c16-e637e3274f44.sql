
-- Extend carriers table
ALTER TABLE public.carriers
  ADD COLUMN IF NOT EXISTS legal_name text,
  ADD COLUMN IF NOT EXISTS dba_name text,
  ADD COLUMN IF NOT EXISTS ein_number text,
  ADD COLUMN IF NOT EXISTS website text,
  ADD COLUMN IF NOT EXISTS years_in_business integer,
  ADD COLUMN IF NOT EXISTS safety_rating text DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS dispatch_email text,
  ADD COLUMN IF NOT EXISTS factoring_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_favorite boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS internal_notes text,
  ADD COLUMN IF NOT EXISTS blacklisted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS blacklist_reason text,
  ADD COLUMN IF NOT EXISTS fraud_risk text DEFAULT 'low',
  ADD COLUMN IF NOT EXISTS last_used_at timestamptz,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- helper: super-admin RLS template using existing is_super_admin()

-- Contacts
CREATE TABLE IF NOT EXISTS public.carrier_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  carrier_id uuid NOT NULL REFERENCES public.carriers(id) ON DELETE CASCADE,
  role text,
  name text NOT NULL,
  phone text,
  extension text,
  email text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.carrier_contacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY cc_select ON public.carrier_contacts FOR SELECT TO authenticated USING (true);
CREATE POLICY cc_admin_ins ON public.carrier_contacts FOR INSERT TO authenticated WITH CHECK (is_super_admin(auth.uid()));
CREATE POLICY cc_admin_upd ON public.carrier_contacts FOR UPDATE TO authenticated USING (is_super_admin(auth.uid()));
CREATE POLICY cc_admin_del ON public.carrier_contacts FOR DELETE TO authenticated USING (is_super_admin(auth.uid()));

-- Documents
CREATE TABLE IF NOT EXISTS public.carrier_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  carrier_id uuid NOT NULL REFERENCES public.carriers(id) ON DELETE CASCADE,
  type text NOT NULL,
  file_path text NOT NULL,
  file_name text,
  expires_at date,
  uploaded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.carrier_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY cd_select ON public.carrier_documents FOR SELECT TO authenticated USING (true);
CREATE POLICY cd_admin_ins ON public.carrier_documents FOR INSERT TO authenticated WITH CHECK (is_super_admin(auth.uid()));
CREATE POLICY cd_admin_upd ON public.carrier_documents FOR UPDATE TO authenticated USING (is_super_admin(auth.uid()));
CREATE POLICY cd_admin_del ON public.carrier_documents FOR DELETE TO authenticated USING (is_super_admin(auth.uid()));

-- Insurance
CREATE TABLE IF NOT EXISTS public.carrier_insurance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  carrier_id uuid NOT NULL REFERENCES public.carriers(id) ON DELETE CASCADE,
  coverage_type text NOT NULL DEFAULT 'liability',
  provider text,
  agent_name text,
  agent_phone text,
  agent_email text,
  policy_number text,
  coverage_amount numeric DEFAULT 0,
  expires_at date,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.carrier_insurance ENABLE ROW LEVEL SECURITY;
CREATE POLICY ci_select ON public.carrier_insurance FOR SELECT TO authenticated USING (true);
CREATE POLICY ci_admin_ins ON public.carrier_insurance FOR INSERT TO authenticated WITH CHECK (is_super_admin(auth.uid()));
CREATE POLICY ci_admin_upd ON public.carrier_insurance FOR UPDATE TO authenticated USING (is_super_admin(auth.uid()));
CREATE POLICY ci_admin_del ON public.carrier_insurance FOR DELETE TO authenticated USING (is_super_admin(auth.uid()));

-- Trucks
CREATE TABLE IF NOT EXISTS public.carrier_trucks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  carrier_id uuid NOT NULL REFERENCES public.carriers(id) ON DELETE CASCADE,
  truck_number text,
  plate text,
  vin text,
  truck_type text,
  trailer_type text,
  max_weight numeric,
  driver_name text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.carrier_trucks ENABLE ROW LEVEL SECURITY;
CREATE POLICY ct_select ON public.carrier_trucks FOR SELECT TO authenticated USING (true);
CREATE POLICY ct_admin_ins ON public.carrier_trucks FOR INSERT TO authenticated WITH CHECK (is_super_admin(auth.uid()));
CREATE POLICY ct_admin_upd ON public.carrier_trucks FOR UPDATE TO authenticated USING (is_super_admin(auth.uid()));
CREATE POLICY ct_admin_del ON public.carrier_trucks FOR DELETE TO authenticated USING (is_super_admin(auth.uid()));

-- Accounting (1:1-ish; allow many but UI treats latest)
CREATE TABLE IF NOT EXISTS public.carrier_accounting (
  carrier_id uuid PRIMARY KEY REFERENCES public.carriers(id) ON DELETE CASCADE,
  factoring_company text,
  factoring_email text,
  factoring_phone text,
  quick_pay_eligible boolean DEFAULT false,
  payment_terms text,
  ach_routing text,
  ach_account text,
  bank_name text,
  remittance_email text,
  credit_limit numeric DEFAULT 0,
  notes text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.carrier_accounting ENABLE ROW LEVEL SECURITY;
CREATE POLICY ca_select ON public.carrier_accounting FOR SELECT TO authenticated USING (true);
CREATE POLICY ca_admin_ins ON public.carrier_accounting FOR INSERT TO authenticated WITH CHECK (is_super_admin(auth.uid()));
CREATE POLICY ca_admin_upd ON public.carrier_accounting FOR UPDATE TO authenticated USING (is_super_admin(auth.uid()));
CREATE POLICY ca_admin_del ON public.carrier_accounting FOR DELETE TO authenticated USING (is_super_admin(auth.uid()));

-- Comments
CREATE TABLE IF NOT EXISTS public.carrier_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  carrier_id uuid NOT NULL REFERENCES public.carriers(id) ON DELETE CASCADE,
  author_user_id uuid,
  body text NOT NULL,
  sentiment text DEFAULT 'neutral',
  tag text,
  pinned boolean NOT NULL DEFAULT false,
  attachment_path text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.carrier_comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY ccom_select ON public.carrier_comments FOR SELECT TO authenticated USING (true);
CREATE POLICY ccom_ins ON public.carrier_comments FOR INSERT TO authenticated WITH CHECK (author_user_id = auth.uid());
CREATE POLICY ccom_upd_own_or_admin ON public.carrier_comments FOR UPDATE TO authenticated USING (author_user_id = auth.uid() OR is_super_admin(auth.uid()));
CREATE POLICY ccom_del_own_or_admin ON public.carrier_comments FOR DELETE TO authenticated USING (author_user_id = auth.uid() OR is_super_admin(auth.uid()));

-- Compliance logs
CREATE TABLE IF NOT EXISTS public.carrier_compliance_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  carrier_id uuid NOT NULL REFERENCES public.carriers(id) ON DELETE CASCADE,
  check_type text NOT NULL,
  status text NOT NULL DEFAULT 'ok',
  note text,
  checked_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.carrier_compliance_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY ccl_select ON public.carrier_compliance_logs FOR SELECT TO authenticated USING (true);
CREATE POLICY ccl_admin_ins ON public.carrier_compliance_logs FOR INSERT TO authenticated WITH CHECK (is_super_admin(auth.uid()));
CREATE POLICY ccl_admin_upd ON public.carrier_compliance_logs FOR UPDATE TO authenticated USING (is_super_admin(auth.uid()));
CREATE POLICY ccl_admin_del ON public.carrier_compliance_logs FOR DELETE TO authenticated USING (is_super_admin(auth.uid()));

-- Audit log
CREATE TABLE IF NOT EXISTS public.carrier_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  carrier_id uuid NOT NULL REFERENCES public.carriers(id) ON DELETE CASCADE,
  actor_user_id uuid,
  action text NOT NULL,
  field_changed text,
  old_value text,
  new_value text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.carrier_audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY cal_select ON public.carrier_audit_log FOR SELECT TO authenticated USING (true);
CREATE POLICY cal_ins ON public.carrier_audit_log FOR INSERT TO authenticated WITH CHECK (true);

-- Audit trigger
CREATE OR REPLACE FUNCTION public.carriers_audit_trigger()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE actor uuid := auth.uid();
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.carrier_audit_log(carrier_id, actor_user_id, action) VALUES (NEW.id, actor, 'created');
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.updated_at := now();
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      INSERT INTO public.carrier_audit_log(carrier_id, actor_user_id, action, field_changed, old_value, new_value)
        VALUES (NEW.id, actor, 'status_changed', 'status', OLD.status::text, NEW.status::text);
    END IF;
    IF NEW.blacklisted IS DISTINCT FROM OLD.blacklisted THEN
      INSERT INTO public.carrier_audit_log(carrier_id, actor_user_id, action, field_changed, old_value, new_value)
        VALUES (NEW.id, actor, 'blacklist_changed', 'blacklisted', OLD.blacklisted::text, NEW.blacklisted::text);
    END IF;
    RETURN NEW;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS carriers_audit ON public.carriers;
CREATE TRIGGER carriers_audit
  AFTER INSERT ON public.carriers
  FOR EACH ROW EXECUTE FUNCTION public.carriers_audit_trigger();

DROP TRIGGER IF EXISTS carriers_audit_upd ON public.carriers;
CREATE TRIGGER carriers_audit_upd
  BEFORE UPDATE ON public.carriers
  FOR EACH ROW EXECUTE FUNCTION public.carriers_audit_trigger();

-- Storage bucket for carrier docs (private)
INSERT INTO storage.buckets (id, name, public) VALUES ('carrier-documents','carrier-documents', false)
  ON CONFLICT (id) DO NOTHING;

CREATE POLICY "carrier-docs read auth" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'carrier-documents');
CREATE POLICY "carrier-docs admin write" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'carrier-documents' AND is_super_admin(auth.uid()));
CREATE POLICY "carrier-docs admin update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'carrier-documents' AND is_super_admin(auth.uid()));
CREATE POLICY "carrier-docs admin delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'carrier-documents' AND is_super_admin(auth.uid()));
