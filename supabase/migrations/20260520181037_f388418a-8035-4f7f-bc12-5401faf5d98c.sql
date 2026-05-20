
-- Extend load_status enum
ALTER TYPE load_status ADD VALUE IF NOT EXISTS 'booked';
ALTER TYPE load_status ADD VALUE IF NOT EXISTS 'tonu';

-- Truck type enum
DO $$ BEGIN
  CREATE TYPE truck_type AS ENUM ('dry_van','reefer','flatbed','step_deck','power_only','hotshot','box_truck');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Document type enum
DO $$ BEGIN
  CREATE TYPE load_document_type AS ENUM ('rate_confirmation','pod','carrier_packet','invoice','insurance','lumper_receipt','bol','other');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- LOADS additions
ALTER TABLE public.loads
  ADD COLUMN IF NOT EXISTS booked_by_user_id uuid,
  ADD COLUMN IF NOT EXISTS created_by_user_id uuid,
  ADD COLUMN IF NOT EXISTS last_updated_by_user_id uuid,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS pickup_time timestamptz,
  ADD COLUMN IF NOT EXISTS delivery_time timestamptz,
  ADD COLUMN IF NOT EXISTS total_miles numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS weight_lbs numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS piece_count integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pallet_count integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS load_value numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS commodity text,
  ADD COLUMN IF NOT EXISTS truck_type truck_type,
  ADD COLUMN IF NOT EXISTS equipment_notes text,
  ADD COLUMN IF NOT EXISTS internal_notes text,
  ADD COLUMN IF NOT EXISTS driver_instructions text,
  ADD COLUMN IF NOT EXISTS pickup_address text,
  ADD COLUMN IF NOT EXISTS pickup_instructions text,
  ADD COLUMN IF NOT EXISTS pickup_appointment_type text,
  ADD COLUMN IF NOT EXISTS delivery_address text,
  ADD COLUMN IF NOT EXISTS delivery_instructions text,
  ADD COLUMN IF NOT EXISTS delivery_appointment_type text,
  ADD COLUMN IF NOT EXISTS receiver_company text,
  ADD COLUMN IF NOT EXISTS receiver_contact text,
  ADD COLUMN IF NOT EXISTS receiver_phone text,
  ADD COLUMN IF NOT EXISTS temperature_controlled boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS hazmat boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS hazmat_class text,
  ADD COLUMN IF NOT EXISTS dimensions text,
  ADD COLUMN IF NOT EXISTS freight_class text,
  ADD COLUMN IF NOT EXISTS special_handling text,
  ADD COLUMN IF NOT EXISTS dispatcher_commission numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS factoring_fee numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS lumper_fee numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS detention numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS layover numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS quick_pay boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS quick_pay_fee numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS payment_status text DEFAULT 'unpaid',
  ADD COLUMN IF NOT EXISTS invoice_status text DEFAULT 'not_invoiced';

-- SHIPPERS additions
ALTER TABLE public.shippers
  ADD COLUMN IF NOT EXISTS mc_number text,
  ADD COLUMN IF NOT EXISTS billing_address text,
  ADD COLUMN IF NOT EXISTS payment_terms text,
  ADD COLUMN IF NOT EXISTS credit_score text,
  ADD COLUMN IF NOT EXISTS pickup_address text,
  ADD COLUMN IF NOT EXISTS appointment_type text;

-- CARRIERS additions
ALTER TABLE public.carriers
  ADD COLUMN IF NOT EXISTS insurance_expiry date,
  ADD COLUMN IF NOT EXISTS compliance_status text DEFAULT 'compliant',
  ADD COLUMN IF NOT EXISTS carrier_phone text;

-- DRIVERS additions
ALTER TABLE public.drivers
  ADD COLUMN IF NOT EXISTS truck_number text,
  ADD COLUMN IF NOT EXISTS trailer_number text,
  ADD COLUMN IF NOT EXISTS current_location text;

-- updated_at + audit trigger on loads
CREATE OR REPLACE FUNCTION public.loads_audit_trigger()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor uuid := auth.uid();
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.created_by_user_id := COALESCE(NEW.created_by_user_id, actor);
    NEW.last_updated_by_user_id := actor;
    NEW.updated_at := now();
    INSERT INTO public.load_activity_log (load_id, actor_user_id, action, assigned_dispatcher_id)
    VALUES (NEW.id, actor, 'created', NEW.assigned_dispatcher_id);
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.last_updated_by_user_id := actor;
    NEW.updated_at := now();
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      INSERT INTO public.load_activity_log (load_id, actor_user_id, action, field_changed, old_value, new_value, assigned_dispatcher_id)
      VALUES (NEW.id, actor, 'status_changed', 'status', OLD.status::text, NEW.status::text, NEW.assigned_dispatcher_id);
    END IF;
    IF NEW.driver_id IS DISTINCT FROM OLD.driver_id THEN
      INSERT INTO public.load_activity_log (load_id, actor_user_id, action, field_changed, old_value, new_value, assigned_dispatcher_id)
      VALUES (NEW.id, actor, 'driver_assigned', 'driver_id', OLD.driver_id::text, NEW.driver_id::text, NEW.assigned_dispatcher_id);
    END IF;
    IF NEW.carrier_id IS DISTINCT FROM OLD.carrier_id THEN
      INSERT INTO public.load_activity_log (load_id, actor_user_id, action, field_changed, old_value, new_value, assigned_dispatcher_id)
      VALUES (NEW.id, actor, 'carrier_assigned', 'carrier_id', OLD.carrier_id::text, NEW.carrier_id::text, NEW.assigned_dispatcher_id);
    END IF;
    RETURN NEW;
  END IF;
  RETURN NEW;
END;
$$;

-- load_activity_log
CREATE TABLE IF NOT EXISTS public.load_activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  load_id uuid NOT NULL,
  actor_user_id uuid,
  action text NOT NULL,
  field_changed text,
  old_value text,
  new_value text,
  assigned_dispatcher_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.load_activity_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY load_activity_log_select ON public.load_activity_log
  FOR SELECT TO authenticated
  USING (is_super_admin(auth.uid()) OR assigned_dispatcher_id = auth.uid());
CREATE POLICY load_activity_log_insert ON public.load_activity_log
  FOR INSERT TO authenticated
  WITH CHECK (true); -- inserted via SECURITY DEFINER trigger
CREATE INDEX IF NOT EXISTS load_activity_log_load_idx ON public.load_activity_log(load_id, created_at DESC);

-- now attach the trigger (after table exists)
DROP TRIGGER IF EXISTS loads_audit ON public.loads;
CREATE TRIGGER loads_audit
  BEFORE INSERT OR UPDATE ON public.loads
  FOR EACH ROW EXECUTE FUNCTION public.loads_audit_trigger();

-- load_documents
CREATE TABLE IF NOT EXISTS public.load_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  load_id uuid NOT NULL,
  assigned_dispatcher_id uuid NOT NULL,
  type load_document_type NOT NULL DEFAULT 'other',
  file_path text NOT NULL,
  file_name text,
  uploaded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.load_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY load_documents_select ON public.load_documents
  FOR SELECT TO authenticated
  USING (is_super_admin(auth.uid()) OR assigned_dispatcher_id = auth.uid());
CREATE POLICY load_documents_insert ON public.load_documents
  FOR INSERT TO authenticated
  WITH CHECK (is_super_admin(auth.uid()) OR assigned_dispatcher_id = auth.uid());
CREATE POLICY load_documents_update ON public.load_documents
  FOR UPDATE TO authenticated
  USING (is_super_admin(auth.uid()) OR assigned_dispatcher_id = auth.uid());
CREATE POLICY load_documents_delete ON public.load_documents
  FOR DELETE TO authenticated
  USING (is_super_admin(auth.uid()) OR assigned_dispatcher_id = auth.uid());

-- storage bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('load-documents', 'load-documents', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "load-docs read own or admin" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'load-documents'
    AND (
      is_super_admin(auth.uid())
      OR (storage.foldername(name))[1] = auth.uid()::text
    )
  );
CREATE POLICY "load-docs insert own" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'load-documents'
    AND (
      is_super_admin(auth.uid())
      OR (storage.foldername(name))[1] = auth.uid()::text
    )
  );
CREATE POLICY "load-docs delete own or admin" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'load-documents'
    AND (
      is_super_admin(auth.uid())
      OR (storage.foldername(name))[1] = auth.uid()::text
    )
  );
