
ALTER FUNCTION public.delete_email(text, bigint) SET search_path = public;
ALTER FUNCTION public.enqueue_email(text, jsonb) SET search_path = public;
ALTER FUNCTION public.move_to_dlq(text, text, bigint, jsonb) SET search_path = public;
ALTER FUNCTION public.read_email_batch(text, integer, integer) SET search_path = public;

DO $$
DECLARE fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.carrier_payments_audit()',
    'public.carriers_audit_trigger()',
    'public.company_email_settings_touch()',
    'public.customer_invoices_audit()',
    'public.finance_settings_touch()',
    'public.loads_audit_trigger()',
    'public.loads_status_history_trigger()',
    'public.mark_shipment_covered()',
    'public.revert_shipment_on_load_unlink()',
    'public.set_carrier_payment_number()',
    'public.set_customer_invoice_number()',
    'public.shipment_status_log()',
    'public.shippers_audit_trigger()',
    'public.sync_shipment_from_load()',
    'public.touch_carrier_payment()',
    'public.touch_customer_invoice()',
    'public.expense_autostatus()',
    'public.touch_updated_at()'
  ]
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM public, anon, authenticated;', fn);
  END LOOP;
END $$;
