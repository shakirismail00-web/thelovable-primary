
-- 1. Extend shipment_status enum
ALTER TYPE public.shipment_status ADD VALUE IF NOT EXISTS 'open';
ALTER TYPE public.shipment_status ADD VALUE IF NOT EXISTS 'posted';
ALTER TYPE public.shipment_status ADD VALUE IF NOT EXISTS 'covered';

-- 2. Extend shipments table with freight intake columns
ALTER TABLE public.shipments
  ADD COLUMN IF NOT EXISTS pickup_address text,
  ADD COLUMN IF NOT EXISTS delivery_address text,
  ADD COLUMN IF NOT EXISTS origin text,
  ADD COLUMN IF NOT EXISTS destination text,
  ADD COLUMN IF NOT EXISTS commodity text,
  ADD COLUMN IF NOT EXISTS weight_lbs numeric,
  ADD COLUMN IF NOT EXISTS pallet_count integer,
  ADD COLUMN IF NOT EXISTS piece_count integer,
  ADD COLUMN IF NOT EXISTS pickup_time timestamptz,
  ADD COLUMN IF NOT EXISTS delivery_time timestamptz,
  ADD COLUMN IF NOT EXISTS customer_rate numeric,
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS created_by_user_id uuid;

-- 3. Make load_id optional
ALTER TABLE public.shipments ALTER COLUMN load_id DROP NOT NULL;

-- 4. Unique constraint on shipment_number (if not already)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shipments_shipment_number_key') THEN
    ALTER TABLE public.shipments ADD CONSTRAINT shipments_shipment_number_key UNIQUE (shipment_number);
  END IF;
END $$;

-- 5. Add shipment_id to loads
ALTER TABLE public.loads
  ADD COLUMN IF NOT EXISTS shipment_id uuid REFERENCES public.shipments(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_loads_shipment_id ON public.loads(shipment_id);

-- 6. Drop the load->shipment auto-sync trigger (shipments now lead)
DROP TRIGGER IF EXISTS trg_sync_shipment_from_load ON public.loads;

-- 7. Add trigger: when a load is created/updated with shipment_id, mark shipment covered
CREATE OR REPLACE FUNCTION public.mark_shipment_covered()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.shipment_id IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.shipment_id IS DISTINCT FROM OLD.shipment_id) THEN
    UPDATE public.shipments
      SET status = 'covered'::public.shipment_status,
          load_id = NEW.id,
          last_status_update = now(),
          updated_at = now()
      WHERE id = NEW.shipment_id
        AND status IN ('open'::public.shipment_status, 'posted'::public.shipment_status, 'pending'::public.shipment_status);
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_mark_shipment_covered ON public.loads;
CREATE TRIGGER trg_mark_shipment_covered
AFTER INSERT OR UPDATE OF shipment_id ON public.loads
FOR EACH ROW EXECUTE FUNCTION public.mark_shipment_covered();

-- 8. RLS policies for shipments (drop any existing then recreate)
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS shipments_select ON public.shipments;
DROP POLICY IF EXISTS shipments_insert ON public.shipments;
DROP POLICY IF EXISTS shipments_update ON public.shipments;
DROP POLICY IF EXISTS shipments_delete ON public.shipments;

CREATE POLICY shipments_select ON public.shipments
  FOR SELECT TO authenticated
  USING (deleted_at IS NULL);

CREATE POLICY shipments_insert ON public.shipments
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR assigned_dispatcher_id = auth.uid()
    OR created_by_user_id = auth.uid()
  );

CREATE POLICY shipments_update ON public.shipments
  FOR UPDATE TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR assigned_dispatcher_id = auth.uid()
    OR created_by_user_id = auth.uid()
  );

CREATE POLICY shipments_delete ON public.shipments
  FOR DELETE TO authenticated
  USING (public.is_super_admin(auth.uid()));
