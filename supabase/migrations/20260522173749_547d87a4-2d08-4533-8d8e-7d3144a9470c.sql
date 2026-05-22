
-- ============ AUDIT LOGS: super admin only ============
DROP POLICY IF EXISTS cal_select ON public.carrier_audit_log;
CREATE POLICY cal_select ON public.carrier_audit_log FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS sal_select ON public.shipper_audit_log;
CREATE POLICY sal_select ON public.shipper_audit_log FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS ial_sel ON public.invoice_audit_log;
CREATE POLICY ial_sel ON public.invoice_audit_log FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));
DROP POLICY IF EXISTS ial_ins ON public.invoice_audit_log;
CREATE POLICY ial_ins ON public.invoice_audit_log FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS eal_sel ON public.expense_audit_log;
CREATE POLICY eal_sel ON public.expense_audit_log FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));
DROP POLICY IF EXISTS eal_ins ON public.expense_audit_log;
CREATE POLICY eal_ins ON public.expense_audit_log FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin(auth.uid()));

-- ============ CARRIER ACCOUNTING / SHIPPER BILLING / EMAIL SETTINGS ============
DROP POLICY IF EXISTS ca_select ON public.carrier_accounting;
CREATE POLICY ca_select ON public.carrier_accounting FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS sb_select ON public.shipper_billing;
CREATE POLICY sb_select ON public.shipper_billing FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS ces_select ON public.company_email_settings;
CREATE POLICY ces_select ON public.company_email_settings FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));

-- ============ SHIPMENTS: restrict SELECT to owners + admins ============
DROP POLICY IF EXISTS ship_sel ON public.shipments;
DROP POLICY IF EXISTS shipments_select ON public.shipments;
CREATE POLICY shipments_select ON public.shipments FOR SELECT TO authenticated
  USING (
    deleted_at IS NULL AND (
      public.is_super_admin(auth.uid())
      OR assigned_dispatcher_id = auth.uid()
      OR created_by_user_id = auth.uid()
    )
  );

-- Also tighten ship_ins (was WITH CHECK true)
DROP POLICY IF EXISTS ship_ins ON public.shipments;
CREATE POLICY ship_ins ON public.shipments FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR assigned_dispatcher_id = auth.uid()
    OR created_by_user_id = auth.uid()
  );

-- ============ SHIPMENT ACTIVITY LOGS: owner/admin ============
DROP POLICY IF EXISTS sal_sel ON public.shipment_activity_logs;
CREATE POLICY sal_sel ON public.shipment_activity_logs FOR SELECT TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.shipments s
      WHERE s.id = shipment_activity_logs.shipment_id
        AND (s.assigned_dispatcher_id = auth.uid() OR s.created_by_user_id = auth.uid())
    )
  );
DROP POLICY IF EXISTS sal_ins ON public.shipment_activity_logs;
CREATE POLICY sal_ins ON public.shipment_activity_logs FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.shipments s
      WHERE s.id = shipment_activity_logs.shipment_id
        AND (s.assigned_dispatcher_id = auth.uid() OR s.created_by_user_id = auth.uid())
    )
  );

-- ============ LOAD ACTIVITY / STATUS HISTORY: restrict insert ============
DROP POLICY IF EXISTS load_activity_log_insert ON public.load_activity_log;
CREATE POLICY load_activity_log_insert ON public.load_activity_log FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR assigned_dispatcher_id = auth.uid()
  );

DROP POLICY IF EXISTS load_status_history_insert ON public.load_status_history;
CREATE POLICY load_status_history_insert ON public.load_status_history FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR assigned_dispatcher_id = auth.uid()
  );

-- ============ PROFILES: hide commission_pct column from non-admins ============
-- Keep SELECT policy open (app needs id/full_name/email for dispatcher pickers),
-- but revoke column-level read on commission_pct so only service_role can read it.
REVOKE SELECT (commission_pct) ON public.profiles FROM anon, authenticated;

-- ============ RATECON SIGNATURES: hide token + signer PII columns ============
REVOKE SELECT (token, signer_ip, signer_user_agent, signer_email, recipient_email)
  ON public.ratecon_signatures FROM anon, authenticated;

-- ============ FUNCTIONS: set fixed search_path ============
ALTER FUNCTION public.expense_autostatus() SET search_path = public;
ALTER FUNCTION public.map_load_to_shipment_status(text) SET search_path = public;
ALTER FUNCTION public.touch_updated_at() SET search_path = public;

-- ============ Revoke EXECUTE on internal queue helpers from client roles ============
REVOKE EXECUTE ON FUNCTION public.delete_email(text, bigint) FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.enqueue_email(text, jsonb) FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.read_email_batch(text, integer, integer) FROM anon, authenticated, public;
