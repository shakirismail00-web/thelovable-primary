
-- Carrier electronic signatures for Rate Confirmations
CREATE TABLE public.ratecon_signatures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  load_id uuid NOT NULL,
  assigned_dispatcher_id uuid NOT NULL,
  token text NOT NULL UNIQUE,
  recipient_email text NOT NULL,
  carrier_id uuid,
  original_pdf_path text,
  signed_pdf_path text,
  signer_name text,
  signer_email text,
  signer_ip text,
  signer_user_agent text,
  signed_at timestamptz,
  dispatcher_copy_sent_at timestamptz,
  carrier_copy_sent_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days')
);

CREATE INDEX idx_ratecon_signatures_load ON public.ratecon_signatures(load_id);
CREATE INDEX idx_ratecon_signatures_token ON public.ratecon_signatures(token);

ALTER TABLE public.ratecon_signatures ENABLE ROW LEVEL SECURITY;

CREATE POLICY rs_select ON public.ratecon_signatures FOR SELECT TO authenticated
  USING (is_super_admin(auth.uid()) OR assigned_dispatcher_id = auth.uid());
CREATE POLICY rs_insert ON public.ratecon_signatures FOR INSERT TO authenticated
  WITH CHECK (is_super_admin(auth.uid()) OR assigned_dispatcher_id = auth.uid());
CREATE POLICY rs_update ON public.ratecon_signatures FOR UPDATE TO authenticated
  USING (is_super_admin(auth.uid()) OR assigned_dispatcher_id = auth.uid());
