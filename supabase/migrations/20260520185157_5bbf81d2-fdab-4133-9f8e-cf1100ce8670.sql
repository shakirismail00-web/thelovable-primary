CREATE TABLE public.finance_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  standard_factoring_rate numeric NOT NULL DEFAULT 0.02 CHECK (standard_factoring_rate >= 0 AND standard_factoring_rate <= 1),
  quick_pay_rate numeric NOT NULL DEFAULT 0.07 CHECK (quick_pay_rate >= 0 AND quick_pay_rate <= 1),
  quick_pay_factoring_share numeric NOT NULL DEFAULT 0.03 CHECK (quick_pay_factoring_share >= 0 AND quick_pay_factoring_share <= 1),
  quick_pay_company_share numeric NOT NULL DEFAULT 0.04 CHECK (quick_pay_company_share >= 0 AND quick_pay_company_share <= 1),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

-- Enforce split = quick_pay_rate
ALTER TABLE public.finance_settings
  ADD CONSTRAINT finance_settings_split_matches_quick_pay
  CHECK ( round((quick_pay_factoring_share + quick_pay_company_share)::numeric, 6)
        = round(quick_pay_rate::numeric, 6) );

INSERT INTO public.finance_settings (id) VALUES (true);

ALTER TABLE public.finance_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY finance_settings_select_auth ON public.finance_settings
  FOR SELECT TO authenticated USING (true);

CREATE POLICY finance_settings_update_admin ON public.finance_settings
  FOR UPDATE TO authenticated
  USING (is_super_admin(auth.uid()))
  WITH CHECK (is_super_admin(auth.uid()));

-- updated_at + updated_by trigger
CREATE OR REPLACE FUNCTION public.finance_settings_touch()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  NEW.updated_by := auth.uid();
  RETURN NEW;
END;
$$;

CREATE TRIGGER finance_settings_touch_trg
BEFORE UPDATE ON public.finance_settings
FOR EACH ROW EXECUTE FUNCTION public.finance_settings_touch();