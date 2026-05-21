CREATE SEQUENCE IF NOT EXISTS public.customer_invoice_number_seq;
CREATE SEQUENCE IF NOT EXISTS public.carrier_payment_number_seq;

CREATE OR REPLACE FUNCTION public.set_customer_invoice_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.invoice_number IS NULL THEN
    LOOP
      NEW.invoice_number := 'INV-' || to_char(now(),'YYYY') || '-' || lpad(nextval('public.customer_invoice_number_seq')::text, 6, '0');
      EXIT WHEN NOT EXISTS (SELECT 1 FROM public.customer_invoices WHERE invoice_number = NEW.invoice_number);
    END LOOP;
  END IF;
  IF NEW.due_date IS NULL THEN
    NEW.due_date := NEW.invoice_date + (COALESCE(NEW.terms_days,30) || ' days')::interval;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.set_carrier_payment_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.carrier_invoice_number IS NULL THEN
    LOOP
      NEW.carrier_invoice_number := 'BILL-' || to_char(now(),'YYYY') || '-' || lpad(nextval('public.carrier_payment_number_seq')::text, 6, '0');
      EXIT WHEN NOT EXISTS (SELECT 1 FROM public.carrier_payments WHERE carrier_invoice_number = NEW.carrier_invoice_number);
    END LOOP;
  END IF;
  IF NEW.due_date IS NULL AND NEW.invoice_received_date IS NOT NULL THEN
    NEW.due_date := NEW.invoice_received_date + (COALESCE(NEW.terms_days,30) || ' days')::interval;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.touch_customer_invoice()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  NEW.updated_at := now();

  IF NEW.status NOT IN ('draft','ready','collections') THEN
    IF COALESCE(NEW.paid_amount, 0) >= COALESCE(NEW.amount, 0) AND COALESCE(NEW.amount, 0) > 0 THEN
      NEW.status := 'paid';
    ELSIF COALESCE(NEW.paid_amount, 0) > 0 AND COALESCE(NEW.paid_amount, 0) < COALESCE(NEW.amount, 0) THEN
      NEW.status := 'partial';
    ELSIF NEW.due_date IS NOT NULL AND NEW.due_date < current_date AND COALESCE(NEW.paid_amount, 0) < COALESCE(NEW.amount, 0) THEN
      NEW.status := 'overdue';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.touch_carrier_payment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  NEW.updated_at := now();

  IF NEW.status NOT IN ('on_hold','awaiting_docs','ready_for_payment') THEN
    IF COALESCE(NEW.paid_amount, 0) >= COALESCE(NEW.amount, 0) AND COALESCE(NEW.amount, 0) > 0 THEN
      NEW.status := 'paid';
      IF NEW.paid_at IS NULL THEN NEW.paid_at := now(); END IF;
    ELSIF NEW.due_date IS NOT NULL AND NEW.due_date < current_date AND COALESCE(NEW.paid_amount, 0) < COALESCE(NEW.amount, 0) THEN
      NEW.status := 'overdue';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.sync_load_accounting_entries()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  ar_amount numeric := COALESCE(NEW.gross_revenue, 0) + COALESCE(NEW.detention, 0) + COALESCE(NEW.layover, 0);
  ap_amount numeric := COALESCE(NEW.carrier_pay, 0);
  delivered boolean := NEW.status IN ('delivered', 'paid') OR NEW.delivery_date IS NOT NULL;
  pod_present boolean := false;
  invoice_received date := COALESCE(NEW.delivery_date, CURRENT_DATE);
  safe_load_number text := upper(regexp_replace(COALESCE(NEW.load_number, NEW.id::text), '[^a-zA-Z0-9]+', '-', 'g'));
BEGIN
  IF NEW.id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.load_documents
    WHERE load_id = NEW.id AND type = 'pod'
  ) INTO pod_present;

  IF NEW.shipper_id IS NOT NULL OR NULLIF(TRIM(COALESCE(NEW.customer_name, '')), '') IS NOT NULL OR ar_amount > 0 THEN
    INSERT INTO public.customer_invoices (
      invoice_number,
      load_id,
      shipper_id,
      dispatcher_id,
      amount,
      paid_amount,
      status,
      invoice_date,
      due_date,
      created_by
    ) VALUES (
      'INV-' || safe_load_number,
      NEW.id,
      NEW.shipper_id,
      NEW.assigned_dispatcher_id,
      ar_amount,
      0,
      CASE WHEN delivered THEN 'ready'::public.customer_invoice_status ELSE 'draft'::public.customer_invoice_status END,
      CURRENT_DATE,
      COALESCE(NEW.delivery_date, CURRENT_DATE) + INTERVAL '30 days',
      COALESCE(NEW.created_by_user_id, auth.uid())
    )
    ON CONFLICT (load_id) WHERE load_id IS NOT NULL DO UPDATE SET
      shipper_id = EXCLUDED.shipper_id,
      dispatcher_id = EXCLUDED.dispatcher_id,
      amount = EXCLUDED.amount,
      due_date = CASE
        WHEN public.customer_invoices.status = 'paid' THEN public.customer_invoices.due_date
        ELSE EXCLUDED.due_date
      END,
      status = CASE
        WHEN public.customer_invoices.status IN ('paid','partial','sent','viewed','collections') THEN public.customer_invoices.status
        WHEN delivered THEN 'ready'::public.customer_invoice_status
        ELSE 'draft'::public.customer_invoice_status
      END,
      updated_at = now();
  END IF;

  IF NEW.carrier_id IS NOT NULL THEN
    INSERT INTO public.carrier_payments (
      carrier_invoice_number,
      load_id,
      carrier_id,
      dispatcher_id,
      delivery_date,
      invoice_received_date,
      due_date,
      amount,
      paid_amount,
      status,
      quick_pay,
      docs_pod,
      docs_bol,
      docs_invoice,
      docs_ratecon,
      created_by
    ) VALUES (
      'BILL-' || safe_load_number,
      NEW.id,
      NEW.carrier_id,
      NEW.assigned_dispatcher_id,
      NEW.delivery_date,
      invoice_received,
      invoice_received + INTERVAL '30 days',
      ap_amount,
      0,
      CASE WHEN pod_present THEN 'ready_for_payment'::public.carrier_payment_status ELSE 'awaiting_docs'::public.carrier_payment_status END,
      COALESCE(NEW.quick_pay, false),
      pod_present,
      EXISTS (SELECT 1 FROM public.load_documents WHERE load_id = NEW.id AND type = 'bol'),
      EXISTS (SELECT 1 FROM public.load_documents WHERE load_id = NEW.id AND type = 'invoice'),
      EXISTS (SELECT 1 FROM public.load_documents WHERE load_id = NEW.id AND type = 'rate_confirmation'),
      COALESCE(NEW.created_by_user_id, auth.uid())
    )
    ON CONFLICT (load_id) WHERE load_id IS NOT NULL DO UPDATE SET
      carrier_id = EXCLUDED.carrier_id,
      dispatcher_id = EXCLUDED.dispatcher_id,
      delivery_date = EXCLUDED.delivery_date,
      invoice_received_date = COALESCE(public.carrier_payments.invoice_received_date, EXCLUDED.invoice_received_date),
      due_date = CASE
        WHEN public.carrier_payments.status = 'paid' THEN public.carrier_payments.due_date
        ELSE COALESCE(public.carrier_payments.invoice_received_date, EXCLUDED.invoice_received_date) + (COALESCE(public.carrier_payments.terms_days, 30) || ' days')::interval
      END,
      amount = EXCLUDED.amount,
      quick_pay = EXCLUDED.quick_pay,
      docs_pod = EXCLUDED.docs_pod,
      docs_bol = EXCLUDED.docs_bol,
      docs_invoice = EXCLUDED.docs_invoice,
      docs_ratecon = EXCLUDED.docs_ratecon,
      status = CASE
        WHEN public.carrier_payments.status IN ('paid','scheduled','on_hold','overdue') THEN public.carrier_payments.status
        WHEN EXCLUDED.docs_pod THEN 'ready_for_payment'::public.carrier_payment_status
        ELSE 'awaiting_docs'::public.carrier_payment_status
      END,
      updated_at = now();
  END IF;

  IF NEW.payment_status = 'paid' THEN
    UPDATE public.customer_invoices
      SET paid_amount = amount, status = 'paid'::public.customer_invoice_status
      WHERE load_id = NEW.id AND status <> 'paid';
  END IF;

  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.sync_load_accounting_entries() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_load_document_accounting_status() FROM PUBLIC, anon, authenticated;

UPDATE public.loads
SET status = status
WHERE shipper_id IS NOT NULL
   OR NULLIF(TRIM(COALESCE(customer_name, '')), '') IS NOT NULL
   OR gross_revenue > 0
   OR carrier_id IS NOT NULL;