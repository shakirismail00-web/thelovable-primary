ALTER TABLE public.shipments
  ADD CONSTRAINT shipments_shipper_id_fkey
  FOREIGN KEY (shipper_id) REFERENCES public.shippers(id) ON DELETE SET NULL;

ALTER TABLE public.shipments
  ADD CONSTRAINT shipments_assigned_dispatcher_id_fkey
  FOREIGN KEY (assigned_dispatcher_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.shipments
  ADD CONSTRAINT shipments_created_by_user_id_fkey
  FOREIGN KEY (created_by_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

NOTIFY pgrst, 'reload schema';