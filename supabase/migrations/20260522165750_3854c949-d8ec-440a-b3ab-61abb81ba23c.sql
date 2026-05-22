CREATE OR REPLACE FUNCTION public.revert_shipment_on_load_unlink()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  target_shipment uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    target_shipment := OLD.shipment_id;
  ELSIF TG_OP = 'UPDATE' AND NEW.shipment_id IS DISTINCT FROM OLD.shipment_id THEN
    target_shipment := OLD.shipment_id;
  END IF;

  IF target_shipment IS NOT NULL THEN
    UPDATE public.shipments
      SET status = 'open'::public.shipment_status,
          load_id = NULL,
          last_status_update = now(),
          updated_at = now()
      WHERE id = target_shipment
        AND status IN ('covered'::public.shipment_status,
                       'booked'::public.shipment_status,
                       'in_transit'::public.shipment_status,
                       'pending'::public.shipment_status);
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_revert_shipment_on_load_delete ON public.loads;
CREATE TRIGGER trg_revert_shipment_on_load_delete
AFTER DELETE OR UPDATE OF shipment_id ON public.loads
FOR EACH ROW EXECUTE FUNCTION public.revert_shipment_on_load_unlink();