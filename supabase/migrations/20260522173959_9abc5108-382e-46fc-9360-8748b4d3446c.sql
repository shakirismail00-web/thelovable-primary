
DROP POLICY IF EXISTS cal_ins ON public.carrier_audit_log;
CREATE POLICY cal_ins ON public.carrier_audit_log FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS sal_ins ON public.shipper_audit_log;
CREATE POLICY sal_ins ON public.shipper_audit_log FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin(auth.uid()));
