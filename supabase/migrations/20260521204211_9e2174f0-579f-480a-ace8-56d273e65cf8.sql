-- Shipments module
CREATE TYPE public.shipment_status AS ENUM ('pending','booked','assigned','picked_up','in_transit','at_delivery','delivered','cancelled','delayed');

CREATE TABLE public.shipments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_number text NOT NULL UNIQUE,
  load_id uuid NOT NULL UNIQUE,
  shipper_id uuid,
  carrier_id uuid,
  driver_id uuid,
  assigned_dispatcher_id uuid,
  status public.shipment_status NOT NULL DEFAULT 'pending',
  customer_reference text,
  internal_notes text,
  last_status_update timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_shipments_load ON public.shipments(load_id);
CREATE INDEX idx_shipments_shipper ON public.shipments(shipper_id);
CREATE INDEX idx_shipments_status ON public.shipments(status);

ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;

CREATE POLICY ship_sel ON public.shipments FOR SELECT TO authenticated USING (deleted_at IS NULL);
CREATE POLICY ship_ins ON public.shipments FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY ship_upd ON public.shipments FOR UPDATE TO authenticated USING (is_super_admin(auth.uid()) OR assigned_dispatcher_id = auth.uid());
CREATE POLICY ship_del ON public.shipments FOR DELETE TO authenticated USING (is_super_admin(auth.uid()));

-- Map load_status -> shipment_status
CREATE OR REPLACE FUNCTION public.map_load_to_shipment_status(_s text)
RETURNS public.shipment_status LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE _s
    WHEN 'pending' THEN 'pending'::public.shipment_status
    WHEN 'booked' THEN 'booked'::public.shipment_status
    WHEN 'in_transit' THEN 'in_transit'::public.shipment_status
    WHEN 'delivered' THEN 'delivered'::public.shipment_status
    WHEN 'cancelled' THEN 'cancelled'::public.shipment_status
    WHEN 'tonu' THEN 'cancelled'::public.shipment_status
    WHEN 'paid' THEN 'delivered'::public.shipment_status
    ELSE 'pending'::public.shipment_status
  END;
$$;

-- Trigger to auto-create/sync shipment from load
CREATE OR REPLACE FUNCTION public.sync_shipment_from_load()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  new_status public.shipment_status;
  ship_num text;
BEGIN
  new_status := public.map_load_to_shipment_status(NEW.status::text);
  ship_num := 'SHP-' || COALESCE(NEW.load_number, NEW.id::text);

  INSERT INTO public.shipments (shipment_number, load_id, shipper_id, carrier_id, driver_id, assigned_dispatcher_id, status)
  VALUES (ship_num, NEW.id, NEW.shipper_id, NEW.carrier_id, NEW.driver_id, NEW.assigned_dispatcher_id, new_status)
  ON CONFLICT (load_id) DO UPDATE SET
    shipper_id = EXCLUDED.shipper_id,
    carrier_id = EXCLUDED.carrier_id,
    driver_id = EXCLUDED.driver_id,
    assigned_dispatcher_id = EXCLUDED.assigned_dispatcher_id,
    status = CASE WHEN public.shipments.status <> EXCLUDED.status THEN EXCLUDED.status ELSE public.shipments.status END,
    last_status_update = CASE WHEN public.shipments.status <> EXCLUDED.status THEN now() ELSE public.shipments.last_status_update END,
    updated_at = now();
  RETURN NEW;
END $$;

CREATE TRIGGER trg_sync_shipment_from_load
AFTER INSERT OR UPDATE ON public.loads
FOR EACH ROW EXECUTE FUNCTION public.sync_shipment_from_load();

-- Backfill existing loads
INSERT INTO public.shipments (shipment_number, load_id, shipper_id, carrier_id, driver_id, assigned_dispatcher_id, status)
SELECT 'SHP-' || l.load_number, l.id, l.shipper_id, l.carrier_id, l.driver_id, l.assigned_dispatcher_id,
       public.map_load_to_shipment_status(l.status::text)
FROM public.loads l
WHERE NOT EXISTS (SELECT 1 FROM public.shipments s WHERE s.load_id = l.id);

-- Activity log
CREATE TABLE public.shipment_activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid NOT NULL,
  actor_user_id uuid,
  action text NOT NULL,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.shipment_activity_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY sal_sel ON public.shipment_activity_logs FOR SELECT TO authenticated USING (true);
CREATE POLICY sal_ins ON public.shipment_activity_logs FOR INSERT TO authenticated WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.shipment_status_log()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP='INSERT' THEN
    INSERT INTO public.shipment_activity_logs(shipment_id, actor_user_id, action, details)
    VALUES (NEW.id, auth.uid(), 'created', jsonb_build_object('status', NEW.status));
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.shipment_activity_logs(shipment_id, actor_user_id, action, details)
    VALUES (NEW.id, auth.uid(), 'status_changed', jsonb_build_object('from', OLD.status, 'to', NEW.status));
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_shipment_status_log
AFTER INSERT OR UPDATE ON public.shipments
FOR EACH ROW EXECUTE FUNCTION public.shipment_status_log();