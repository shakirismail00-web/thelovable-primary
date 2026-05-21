-- Make invoice/payment status enums support load-driven workflow states.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'ready' AND enumtypid = 'customer_invoice_status'::regtype) THEN
    ALTER TYPE public.customer_invoice_status ADD VALUE 'ready';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'ready_for_payment' AND enumtypid = 'carrier_payment_status'::regtype) THEN
    ALTER TYPE public.carrier_payment_status ADD VALUE 'ready_for_payment';
  END IF;
END $$;

-- Enforce the real TMS relationship: one AR invoice and one AP payable per load.
CREATE UNIQUE INDEX IF NOT EXISTS customer_invoices_one_per_load
  ON public.customer_invoices(load_id)
  WHERE load_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS carrier_payments_one_per_load
  ON public.carrier_payments(load_id)
  WHERE load_id IS NOT NULL;

-- Ensure balance is always derived from amount - paid amount.
CREATE OR REPLACE FUNCTION public.touch_customer_invoice()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  NEW.updated_at := now();
  NEW.balance := GREATEST(COALESCE(NEW.amount, 0) - COALESCE(NEW.paid_amount, 0), 0);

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
  NEW.balance := GREATEST(COALESCE(NEW.amount, 0) - COALESCE(NEW.paid_amount, 0), 0);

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

-- Load is the source of truth for AR/AP creation and live sync.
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
BEGIN
  IF NEW.id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.load_documents
    WHERE load_id = NEW.id AND type = 'pod'
  ) INTO pod_present;

  IF NEW.shipper_id IS NOT NULL THEN
    INSERT INTO public.customer_invoices (
      load_id,
      shipper_id,
      dispatcher_id,
      amount,
      paid_amount,
      balance,
      status,
      invoice_date,
      due_date,
      created_by
    ) VALUES (
      NEW.id,
      NEW.shipper_id,
      NEW.assigned_dispatcher_id,
      ar_amount,
      0,
      ar_amount,
      CASE WHEN delivered THEN 'ready'::public.customer_invoice_status ELSE 'draft'::public.customer_invoice_status END,
      CURRENT_DATE,
      COALESCE(NEW.delivery_date, CURRENT_DATE) + INTERVAL '30 days',
      COALESCE(NEW.created_by_user_id, auth.uid())
    )
    ON CONFLICT (load_id) WHERE load_id IS NOT NULL DO UPDATE SET
      shipper_id = EXCLUDED.shipper_id,
      dispatcher_id = EXCLUDED.dispatcher_id,
      amount = EXCLUDED.amount,
      balance = GREATEST(EXCLUDED.amount - COALESCE(public.customer_invoices.paid_amount, 0), 0),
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
      load_id,
      carrier_id,
      dispatcher_id,
      delivery_date,
      invoice_received_date,
      due_date,
      amount,
      paid_amount,
      balance,
      status,
      quick_pay,
      docs_pod,
      docs_bol,
      docs_invoice,
      docs_ratecon,
      created_by
    ) VALUES (
      NEW.id,
      NEW.carrier_id,
      NEW.assigned_dispatcher_id,
      NEW.delivery_date,
      invoice_received,
      invoice_received + INTERVAL '30 days',
      ap_amount,
      0,
      ap_amount,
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
      balance = GREATEST(EXCLUDED.amount - COALESCE(public.carrier_payments.paid_amount, 0), 0),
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

DROP TRIGGER IF EXISTS trg_sync_load_accounting_entries ON public.loads;
CREATE TRIGGER trg_sync_load_accounting_entries
AFTER INSERT OR UPDATE OF shipper_id, carrier_id, assigned_dispatcher_id, gross_revenue, carrier_pay, detention, layover, delivery_date, status, quick_pay, payment_status
ON public.loads
FOR EACH ROW
EXECUTE FUNCTION public.sync_load_accounting_entries();

-- Load document uploads update payable readiness and document checklist.
CREATE OR REPLACE FUNCTION public.sync_load_document_accounting_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  target_load_id uuid := COALESCE(NEW.load_id, OLD.load_id);
BEGIN
  IF target_load_id IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  UPDATE public.carrier_payments cp SET
    docs_pod = EXISTS (SELECT 1 FROM public.load_documents WHERE load_id = target_load_id AND type = 'pod'),
    docs_bol = EXISTS (SELECT 1 FROM public.load_documents WHERE load_id = target_load_id AND type = 'bol'),
    docs_invoice = EXISTS (SELECT 1 FROM public.load_documents WHERE load_id = target_load_id AND type = 'invoice'),
    docs_ratecon = EXISTS (SELECT 1 FROM public.load_documents WHERE load_id = target_load_id AND type = 'rate_confirmation'),
    status = CASE
      WHEN cp.status IN ('paid','scheduled','on_hold','overdue') THEN cp.status
      WHEN EXISTS (SELECT 1 FROM public.load_documents WHERE load_id = target_load_id AND type = 'pod') THEN 'ready_for_payment'::public.carrier_payment_status
      ELSE 'awaiting_docs'::public.carrier_payment_status
    END,
    updated_at = now()
  WHERE cp.load_id = target_load_id;

  RETURN COALESCE(NEW, OLD);
END $$;

DROP TRIGGER IF EXISTS trg_sync_load_document_accounting_status ON public.load_documents;
CREATE TRIGGER trg_sync_load_document_accounting_status
AFTER INSERT OR UPDATE OR DELETE
ON public.load_documents
FOR EACH ROW
EXECUTE FUNCTION public.sync_load_document_accounting_status();

-- Backfill/sync every existing load once so finance pages are populated immediately.
UPDATE public.loads
SET updated_at = now()
WHERE shipper_id IS NOT NULL OR carrier_id IS NOT NULL;