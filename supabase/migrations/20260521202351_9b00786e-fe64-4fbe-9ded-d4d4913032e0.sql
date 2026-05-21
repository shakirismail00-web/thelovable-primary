
-- Categories
CREATE TABLE public.expense_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  color text,
  icon text,
  is_default boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 100,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY ec_sel ON public.expense_categories FOR SELECT TO authenticated USING (true);
CREATE POLICY ec_ins ON public.expense_categories FOR INSERT TO authenticated WITH CHECK (is_super_admin(auth.uid()));
CREATE POLICY ec_upd ON public.expense_categories FOR UPDATE TO authenticated USING (is_super_admin(auth.uid()));
CREATE POLICY ec_del ON public.expense_categories FOR DELETE TO authenticated USING (is_super_admin(auth.uid()));

-- Expenses
CREATE TYPE expense_status AS ENUM ('paid','pending','overdue');
CREATE TYPE expense_frequency AS ENUM ('weekly','monthly','quarterly','yearly');

CREATE TABLE public.company_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  category_id uuid REFERENCES public.expense_categories(id) ON DELETE SET NULL,
  amount numeric NOT NULL DEFAULT 0,
  expense_date date NOT NULL DEFAULT CURRENT_DATE,
  vendor text,
  payment_method text,
  notes text,
  status expense_status NOT NULL DEFAULT 'pending',
  due_date date,
  recurring boolean NOT NULL DEFAULT false,
  frequency expense_frequency,
  next_due_date date,
  receipt_path text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX idx_company_expenses_date ON public.company_expenses(expense_date);
CREATE INDEX idx_company_expenses_category ON public.company_expenses(category_id);
CREATE INDEX idx_company_expenses_status ON public.company_expenses(status);

ALTER TABLE public.company_expenses ENABLE ROW LEVEL SECURITY;
CREATE POLICY exp_sel ON public.company_expenses FOR SELECT TO authenticated USING (deleted_at IS NULL);
CREATE POLICY exp_ins ON public.company_expenses FOR INSERT TO authenticated WITH CHECK (is_super_admin(auth.uid()));
CREATE POLICY exp_upd ON public.company_expenses FOR UPDATE TO authenticated USING (is_super_admin(auth.uid()));
CREATE POLICY exp_del ON public.company_expenses FOR DELETE TO authenticated USING (is_super_admin(auth.uid()));

-- Files
CREATE TABLE public.expense_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id uuid NOT NULL REFERENCES public.company_expenses(id) ON DELETE CASCADE,
  file_path text NOT NULL,
  file_name text,
  mime_type text,
  uploaded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.expense_files ENABLE ROW LEVEL SECURITY;
CREATE POLICY ef_sel ON public.expense_files FOR SELECT TO authenticated USING (true);
CREATE POLICY ef_ins ON public.expense_files FOR INSERT TO authenticated WITH CHECK (is_super_admin(auth.uid()));
CREATE POLICY ef_del ON public.expense_files FOR DELETE TO authenticated USING (is_super_admin(auth.uid()));

-- Audit log
CREATE TABLE public.expense_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id uuid,
  action text NOT NULL,
  field_changed text,
  old_value text,
  new_value text,
  actor_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.expense_audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY eal_sel ON public.expense_audit_log FOR SELECT TO authenticated USING (true);
CREATE POLICY eal_ins ON public.expense_audit_log FOR INSERT TO authenticated WITH CHECK (true);

-- updated_at trigger
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

CREATE TRIGGER trg_exp_updated BEFORE UPDATE ON public.company_expenses
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_ec_updated BEFORE UPDATE ON public.expense_categories
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Auto-overdue on read happens client side; we also re-stamp on update
CREATE OR REPLACE FUNCTION public.expense_autostatus()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status <> 'paid' AND NEW.due_date IS NOT NULL AND NEW.due_date < CURRENT_DATE THEN
    NEW.status = 'overdue';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_exp_autostatus BEFORE INSERT OR UPDATE ON public.company_expenses
  FOR EACH ROW EXECUTE FUNCTION public.expense_autostatus();

-- Storage bucket
INSERT INTO storage.buckets (id, name, public) VALUES ('expense-receipts','expense-receipts', false)
  ON CONFLICT (id) DO NOTHING;

CREATE POLICY "expense_receipts_sel" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'expense-receipts');
CREATE POLICY "expense_receipts_ins" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'expense-receipts' AND is_super_admin(auth.uid()));
CREATE POLICY "expense_receipts_del" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'expense-receipts' AND is_super_admin(auth.uid()));

-- Seed default categories
INSERT INTO public.expense_categories (name, is_default, sort_order, color) VALUES
  ('Truck Insurance', true, 10, '#3b82f6'),
  ('Cargo Insurance', true, 20, '#06b6d4'),
  ('Load Boards', true, 30, '#8b5cf6'),
  ('Dispatch Software', true, 40, '#a855f7'),
  ('TMS Software', true, 50, '#ec4899'),
  ('ELD Services', true, 60, '#f43f5e'),
  ('Fuel Cards', true, 70, '#f97316'),
  ('Driver Payroll', true, 80, '#eab308'),
  ('Office Rent', true, 90, '#84cc16'),
  ('Utilities', true, 100, '#22c55e'),
  ('Internet & Phone', true, 110, '#10b981'),
  ('Maintenance', true, 120, '#14b8a6'),
  ('Factoring Fees', true, 130, '#0ea5e9'),
  ('Accounting', true, 140, '#6366f1'),
  ('Marketing', true, 150, '#d946ef'),
  ('Miscellaneous', true, 160, '#64748b');
