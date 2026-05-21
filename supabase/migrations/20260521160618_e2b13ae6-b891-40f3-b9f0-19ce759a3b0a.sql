
-- ============================================================================
-- Invoices & Payments redesign: AR (customer_invoices) + AP (carrier_payments)
-- ============================================================================

-- Enums
DO $$ BEGIN
  CREATE TYPE public.customer_invoice_status AS ENUM
    ('draft','sent','viewed','partial','paid','overdue','collections');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.carrier_payment_status AS ENUM
    ('awaiting_docs','invoice_received','ready','scheduled','paid','overdue','on_hold');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.invoice_kind AS ENUM ('customer','carrier');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Factoring companies
CREATE TABLE IF NOT EXISTS public.factoring_companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  contact_name text,
  phone text,
  email text,
  address text,
  remittance_email text,
  mc_number text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Customer invoices (AR)
CREATE TABLE IF NOT EXISTS public.customer_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number text UNIQUE,
  load_id uuid,
  shipper_id uuid,
  dispatcher_id uuid,
  invoice_date date NOT NULL DEFAULT current_date,
  due_date date,
  terms_days int NOT NULL DEFAULT 30,
  amount numeric NOT NULL DEFAULT 0,
  paid_amount numeric NOT NULL DEFAULT 0,
  balance numeric GENERATED ALWAYS AS (amount - paid_amount) STORED,
  status public.customer_invoice_status NOT NULL DEFAULT 'draft',
  payment_method text,
  factoring_company_id uuid REFERENCES public.factoring_companies(id) ON DELETE SET NULL,
  last_followup_at timestamptz,
  viewed_at timestamptz,
  sent_at timestamptz,
  notes text,
  internal_notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ci_status ON public.customer_invoices(status);
CREATE INDEX IF NOT EXISTS idx_ci_due ON public.customer_invoices(due_date);
CREATE INDEX IF NOT EXISTS idx_ci_shipper ON public.customer_invoices(shipper_id);
CREATE INDEX IF NOT EXISTS idx_ci_load ON public.customer_invoices(load_id);

-- Carrier payments (AP)
CREATE TABLE IF NOT EXISTS public.carrier_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  carrier_invoice_number text UNIQUE,
  load_id uuid,
  carrier_id uuid,
  dispatcher_id uuid,
  delivery_date date,
  invoice_received_date date,
  due_date date,
  terms_days int NOT NULL DEFAULT 30,
  amount numeric NOT NULL DEFAULT 0,
  paid_amount numeric NOT NULL DEFAULT 0,
  balance numeric GENERATED ALWAYS AS (amount - paid_amount) STORED,
  status public.carrier_payment_status NOT NULL DEFAULT 'awaiting_docs',
  quick_pay boolean NOT NULL DEFAULT false,
  factoring_company_id uuid REFERENCES public.factoring_companies(id) ON DELETE SET NULL,
  payment_method text,
  payment_reference text,
  paid_at timestamptz,
  scheduled_for date,
  docs_pod boolean NOT NULL DEFAULT false,
  docs_bol boolean NOT NULL DEFAULT false,
  docs_invoice boolean NOT NULL DEFAULT false,
  docs_ratecon boolean NOT NULL DEFAULT false,
  notes text,
  internal_notes text,
  hold_reason text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_cp_status ON public.carrier_payments(status);
CREATE INDEX IF NOT EXISTS idx_cp_due ON public.carrier_payments(due_date);
CREATE INDEX IF NOT EXISTS idx_cp_carrier ON public.carrier_payments(carrier_id);
CREATE INDEX IF NOT EXISTS idx_cp_load ON public.carrier_payments(load_id);

-- Polymorphic supporting tables
CREATE TABLE IF NOT EXISTS public.invoice_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_kind public.invoice_kind NOT NULL,
  invoice_id uuid NOT NULL,
  doc_type text NOT NULL,
  file_path text NOT NULL,
  file_name text,
  uploaded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_idocs ON public.invoice_documents(invoice_kind, invoice_id);

CREATE TABLE IF NOT EXISTS public.payment_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_kind public.invoice_kind NOT NULL,
  invoice_id uuid NOT NULL,
  amount numeric NOT NULL DEFAULT 0,
  payment_method text,
  reference text,
  paid_at timestamptz NOT NULL DEFAULT now(),
  recorded_by uuid,
  note text
);
CREATE INDEX IF NOT EXISTS idx_phist ON public.payment_history(invoice_kind, invoice_id);

CREATE TABLE IF NOT EXISTS public.invoice_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_kind public.invoice_kind NOT NULL,
  invoice_id uuid NOT NULL,
  body text NOT NULL,
  pinned boolean NOT NULL DEFAULT false,
  author_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_inotes ON public.invoice_notes(invoice_kind, invoice_id);

CREATE TABLE IF NOT EXISTS public.invoice_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_kind public.invoice_kind NOT NULL,
  invoice_id uuid NOT NULL,
  channel text NOT NULL DEFAULT 'email',
  template text,
  sent_by uuid,
  sent_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_irem ON public.invoice_reminders(invoice_kind, invoice_id);

CREATE TABLE IF NOT EXISTS public.invoice_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_kind public.invoice_kind NOT NULL,
  invoice_id uuid NOT NULL,
  action text NOT NULL,
  field_changed text,
  old_value text,
  new_value text,
  actor_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ial ON public.invoice_audit_log(invoice_kind, invoice_id);

-- Auto invoice numbers
CREATE OR REPLACE FUNCTION public.set_customer_invoice_number()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE n int;
BEGIN
  IF NEW.invoice_number IS NULL THEN
    SELECT COALESCE(MAX(NULLIF(regexp_replace(invoice_number, '\D','','g'),'')::int),0)+1
      INTO n FROM public.customer_invoices
      WHERE invoice_number LIKE 'INV-' || to_char(now(),'YYYY') || '-%';
    NEW.invoice_number := 'INV-' || to_char(now(),'YYYY') || '-' || lpad(n::text,4,'0');
  END IF;
  IF NEW.due_date IS NULL THEN
    NEW.due_date := NEW.invoice_date + (COALESCE(NEW.terms_days,30) || ' days')::interval;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_ci_number ON public.customer_invoices;
CREATE TRIGGER trg_ci_number BEFORE INSERT ON public.customer_invoices
  FOR EACH ROW EXECUTE FUNCTION public.set_customer_invoice_number();

CREATE OR REPLACE FUNCTION public.set_carrier_payment_number()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE n int;
BEGIN
  IF NEW.carrier_invoice_number IS NULL THEN
    SELECT COALESCE(MAX(NULLIF(regexp_replace(carrier_invoice_number,'\D','','g'),'')::int),0)+1
      INTO n FROM public.carrier_payments
      WHERE carrier_invoice_number LIKE 'BILL-' || to_char(now(),'YYYY') || '-%';
    NEW.carrier_invoice_number := 'BILL-' || to_char(now(),'YYYY') || '-' || lpad(n::text,4,'0');
  END IF;
  IF NEW.due_date IS NULL AND NEW.invoice_received_date IS NOT NULL THEN
    NEW.due_date := NEW.invoice_received_date + (COALESCE(NEW.terms_days,30) || ' days')::interval;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_cp_number ON public.carrier_payments;
CREATE TRIGGER trg_cp_number BEFORE INSERT ON public.carrier_payments
  FOR EACH ROW EXECUTE FUNCTION public.set_carrier_payment_number();

-- Status auto-update + updated_at
CREATE OR REPLACE FUNCTION public.touch_customer_invoice()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  NEW.updated_at := now();
  IF NEW.status NOT IN ('draft','collections') THEN
    IF NEW.paid_amount >= NEW.amount AND NEW.amount > 0 THEN
      NEW.status := 'paid';
    ELSIF NEW.paid_amount > 0 AND NEW.paid_amount < NEW.amount THEN
      NEW.status := 'partial';
    ELSIF NEW.due_date IS NOT NULL AND NEW.due_date < current_date AND NEW.paid_amount < NEW.amount THEN
      NEW.status := 'overdue';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_ci_touch ON public.customer_invoices;
CREATE TRIGGER trg_ci_touch BEFORE UPDATE ON public.customer_invoices
  FOR EACH ROW EXECUTE FUNCTION public.touch_customer_invoice();

CREATE OR REPLACE FUNCTION public.touch_carrier_payment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  NEW.updated_at := now();
  IF NEW.status NOT IN ('on_hold','awaiting_docs') THEN
    IF NEW.paid_amount >= NEW.amount AND NEW.amount > 0 THEN
      NEW.status := 'paid';
      IF NEW.paid_at IS NULL THEN NEW.paid_at := now(); END IF;
    ELSIF NEW.due_date IS NOT NULL AND NEW.due_date < current_date AND NEW.paid_amount < NEW.amount THEN
      NEW.status := 'overdue';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_cp_touch ON public.carrier_payments;
CREATE TRIGGER trg_cp_touch BEFORE UPDATE ON public.carrier_payments
  FOR EACH ROW EXECUTE FUNCTION public.touch_carrier_payment();

-- Audit
CREATE OR REPLACE FUNCTION public.customer_invoices_audit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE actor uuid := auth.uid();
BEGIN
  IF TG_OP='INSERT' THEN
    INSERT INTO public.invoice_audit_log(invoice_kind,invoice_id,actor_user_id,action) VALUES('customer',NEW.id,actor,'created');
    RETURN NEW;
  ELSIF TG_OP='UPDATE' THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      INSERT INTO public.invoice_audit_log(invoice_kind,invoice_id,actor_user_id,action,field_changed,old_value,new_value)
        VALUES('customer',NEW.id,actor,'status_changed','status',OLD.status::text,NEW.status::text);
    END IF;
    IF NEW.paid_amount IS DISTINCT FROM OLD.paid_amount THEN
      INSERT INTO public.invoice_audit_log(invoice_kind,invoice_id,actor_user_id,action,field_changed,old_value,new_value)
        VALUES('customer',NEW.id,actor,'paid_amount_changed','paid_amount',OLD.paid_amount::text,NEW.paid_amount::text);
    END IF;
    RETURN NEW;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_ci_audit ON public.customer_invoices;
CREATE TRIGGER trg_ci_audit AFTER INSERT OR UPDATE ON public.customer_invoices
  FOR EACH ROW EXECUTE FUNCTION public.customer_invoices_audit();

CREATE OR REPLACE FUNCTION public.carrier_payments_audit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE actor uuid := auth.uid();
BEGIN
  IF TG_OP='INSERT' THEN
    INSERT INTO public.invoice_audit_log(invoice_kind,invoice_id,actor_user_id,action) VALUES('carrier',NEW.id,actor,'created');
    RETURN NEW;
  ELSIF TG_OP='UPDATE' THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      INSERT INTO public.invoice_audit_log(invoice_kind,invoice_id,actor_user_id,action,field_changed,old_value,new_value)
        VALUES('carrier',NEW.id,actor,'status_changed','status',OLD.status::text,NEW.status::text);
    END IF;
    IF NEW.paid_amount IS DISTINCT FROM OLD.paid_amount THEN
      INSERT INTO public.invoice_audit_log(invoice_kind,invoice_id,actor_user_id,action,field_changed,old_value,new_value)
        VALUES('carrier',NEW.id,actor,'paid_amount_changed','paid_amount',OLD.paid_amount::text,NEW.paid_amount::text);
    END IF;
    RETURN NEW;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_cp_audit ON public.carrier_payments;
CREATE TRIGGER trg_cp_audit AFTER INSERT OR UPDATE ON public.carrier_payments
  FOR EACH ROW EXECUTE FUNCTION public.carrier_payments_audit();

-- RLS
ALTER TABLE public.factoring_companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carrier_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_audit_log ENABLE ROW LEVEL SECURITY;

-- Helper: admin-only write, all auth read
DO $$ BEGIN
  -- factoring_companies
  CREATE POLICY fc_sel ON public.factoring_companies FOR SELECT TO authenticated USING (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY fc_ins ON public.factoring_companies FOR INSERT TO authenticated WITH CHECK (is_super_admin(auth.uid())); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY fc_upd ON public.factoring_companies FOR UPDATE TO authenticated USING (is_super_admin(auth.uid())); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY fc_del ON public.factoring_companies FOR DELETE TO authenticated USING (is_super_admin(auth.uid())); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN CREATE POLICY ci_sel ON public.customer_invoices FOR SELECT TO authenticated USING (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY ci_ins ON public.customer_invoices FOR INSERT TO authenticated WITH CHECK (is_super_admin(auth.uid())); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY ci_upd ON public.customer_invoices FOR UPDATE TO authenticated USING (is_super_admin(auth.uid())); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY ci_del ON public.customer_invoices FOR DELETE TO authenticated USING (is_super_admin(auth.uid())); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN CREATE POLICY cp_sel ON public.carrier_payments FOR SELECT TO authenticated USING (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY cp_ins ON public.carrier_payments FOR INSERT TO authenticated WITH CHECK (is_super_admin(auth.uid())); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY cp_upd ON public.carrier_payments FOR UPDATE TO authenticated USING (is_super_admin(auth.uid())); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY cp_del ON public.carrier_payments FOR DELETE TO authenticated USING (is_super_admin(auth.uid())); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN CREATE POLICY idocs_sel ON public.invoice_documents FOR SELECT TO authenticated USING (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY idocs_ins ON public.invoice_documents FOR INSERT TO authenticated WITH CHECK (is_super_admin(auth.uid())); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY idocs_del ON public.invoice_documents FOR DELETE TO authenticated USING (is_super_admin(auth.uid())); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN CREATE POLICY phist_sel ON public.payment_history FOR SELECT TO authenticated USING (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY phist_ins ON public.payment_history FOR INSERT TO authenticated WITH CHECK (is_super_admin(auth.uid())); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY phist_del ON public.payment_history FOR DELETE TO authenticated USING (is_super_admin(auth.uid())); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN CREATE POLICY inotes_sel ON public.invoice_notes FOR SELECT TO authenticated USING (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY inotes_ins ON public.invoice_notes FOR INSERT TO authenticated WITH CHECK (author_user_id = auth.uid()); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY inotes_upd ON public.invoice_notes FOR UPDATE TO authenticated USING (author_user_id = auth.uid() OR is_super_admin(auth.uid())); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY inotes_del ON public.invoice_notes FOR DELETE TO authenticated USING (author_user_id = auth.uid() OR is_super_admin(auth.uid())); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN CREATE POLICY irem_sel ON public.invoice_reminders FOR SELECT TO authenticated USING (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY irem_ins ON public.invoice_reminders FOR INSERT TO authenticated WITH CHECK (is_super_admin(auth.uid())); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN CREATE POLICY ial_sel ON public.invoice_audit_log FOR SELECT TO authenticated USING (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY ial_ins ON public.invoice_audit_log FOR INSERT TO authenticated WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Storage bucket
INSERT INTO storage.buckets (id, name, public) VALUES ('invoice-documents','invoice-documents', false)
  ON CONFLICT (id) DO NOTHING;

DO $$ BEGIN
  CREATE POLICY invdoc_sel ON storage.objects FOR SELECT TO authenticated USING (bucket_id='invoice-documents');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY invdoc_ins ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id='invoice-documents' AND is_super_admin(auth.uid()));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY invdoc_del ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id='invoice-documents' AND is_super_admin(auth.uid()));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
