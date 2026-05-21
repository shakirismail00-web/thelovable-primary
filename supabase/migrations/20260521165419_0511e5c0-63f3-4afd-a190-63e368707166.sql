-- Single-row company email settings
CREATE TABLE public.company_email_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  provider text NOT NULL DEFAULT 'lovable',
  from_name text,
  from_email text,
  reply_to text,
  signature_html text,
  sender_domain text,
  smtp_host text,
  smtp_port integer,
  smtp_username text,
  smtp_secure boolean NOT NULL DEFAULT true,
  credential_secret_name text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

INSERT INTO public.company_email_settings (id) VALUES (true) ON CONFLICT DO NOTHING;

ALTER TABLE public.company_email_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY ces_select ON public.company_email_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY ces_update ON public.company_email_settings FOR UPDATE TO authenticated USING (is_super_admin(auth.uid())) WITH CHECK (is_super_admin(auth.uid()));

CREATE OR REPLACE FUNCTION public.company_email_settings_touch()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  NEW.updated_by := auth.uid();
  RETURN NEW;
END $$;

CREATE TRIGGER trg_ces_touch BEFORE UPDATE ON public.company_email_settings
  FOR EACH ROW EXECUTE FUNCTION public.company_email_settings_touch();

-- DNS records for sender domain verification
CREATE TABLE public.email_domain_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  domain text NOT NULL,
  record_type text NOT NULL, -- spf | dkim | dmarc | mx | cname
  host text NOT NULL,
  expected_value text NOT NULL,
  status text NOT NULL DEFAULT 'pending', -- pending | verified | failed
  last_checked_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_email_domain_records_domain ON public.email_domain_records(domain);

ALTER TABLE public.email_domain_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY edr_select ON public.email_domain_records FOR SELECT TO authenticated USING (true);
CREATE POLICY edr_insert ON public.email_domain_records FOR INSERT TO authenticated WITH CHECK (is_super_admin(auth.uid()));
CREATE POLICY edr_update ON public.email_domain_records FOR UPDATE TO authenticated USING (is_super_admin(auth.uid()));
CREATE POLICY edr_delete ON public.email_domain_records FOR DELETE TO authenticated USING (is_super_admin(auth.uid()));