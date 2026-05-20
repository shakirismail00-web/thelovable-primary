
-- load_stops
CREATE TABLE public.load_stops (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  load_id UUID NOT NULL REFERENCES public.loads(id) ON DELETE CASCADE,
  assigned_dispatcher_id UUID NOT NULL,
  stop_type TEXT NOT NULL DEFAULT 'pickup',
  sequence INT NOT NULL DEFAULT 0,
  facility_name TEXT,
  address TEXT,
  appointment_time TIMESTAMPTZ,
  contact_name TEXT,
  contact_phone TEXT,
  instructions TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_load_stops_load_id ON public.load_stops(load_id);
ALTER TABLE public.load_stops ENABLE ROW LEVEL SECURITY;
CREATE POLICY load_stops_select ON public.load_stops FOR SELECT TO authenticated
  USING (is_super_admin(auth.uid()) OR assigned_dispatcher_id = auth.uid());
CREATE POLICY load_stops_insert ON public.load_stops FOR INSERT TO authenticated
  WITH CHECK (is_super_admin(auth.uid()) OR assigned_dispatcher_id = auth.uid());
CREATE POLICY load_stops_update ON public.load_stops FOR UPDATE TO authenticated
  USING (is_super_admin(auth.uid()) OR assigned_dispatcher_id = auth.uid());
CREATE POLICY load_stops_delete ON public.load_stops FOR DELETE TO authenticated
  USING (is_super_admin(auth.uid()) OR assigned_dispatcher_id = auth.uid());

-- load_notes
CREATE TABLE public.load_notes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  load_id UUID NOT NULL REFERENCES public.loads(id) ON DELETE CASCADE,
  assigned_dispatcher_id UUID NOT NULL,
  author_user_id UUID,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_load_notes_load_id ON public.load_notes(load_id);
ALTER TABLE public.load_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY load_notes_select ON public.load_notes FOR SELECT TO authenticated
  USING (is_super_admin(auth.uid()) OR assigned_dispatcher_id = auth.uid());
CREATE POLICY load_notes_insert ON public.load_notes FOR INSERT TO authenticated
  WITH CHECK (is_super_admin(auth.uid()) OR assigned_dispatcher_id = auth.uid());
CREATE POLICY load_notes_update ON public.load_notes FOR UPDATE TO authenticated
  USING (is_super_admin(auth.uid()) OR assigned_dispatcher_id = auth.uid());
CREATE POLICY load_notes_delete ON public.load_notes FOR DELETE TO authenticated
  USING (is_super_admin(auth.uid()) OR assigned_dispatcher_id = auth.uid());

-- load_status_history
CREATE TABLE public.load_status_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  load_id UUID NOT NULL REFERENCES public.loads(id) ON DELETE CASCADE,
  assigned_dispatcher_id UUID NOT NULL,
  actor_user_id UUID,
  from_status TEXT,
  to_status TEXT NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_load_status_history_load_id ON public.load_status_history(load_id);
ALTER TABLE public.load_status_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY load_status_history_select ON public.load_status_history FOR SELECT TO authenticated
  USING (is_super_admin(auth.uid()) OR assigned_dispatcher_id = auth.uid());
CREATE POLICY load_status_history_insert ON public.load_status_history FOR INSERT TO authenticated
  WITH CHECK (true);

-- Trigger to record status changes
CREATE OR REPLACE FUNCTION public.loads_status_history_trigger()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.load_status_history (load_id, assigned_dispatcher_id, actor_user_id, from_status, to_status)
    VALUES (NEW.id, NEW.assigned_dispatcher_id, auth.uid(), NULL, NEW.status::text);
  ELSIF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.load_status_history (load_id, assigned_dispatcher_id, actor_user_id, from_status, to_status)
    VALUES (NEW.id, NEW.assigned_dispatcher_id, auth.uid(), OLD.status::text, NEW.status::text);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER loads_status_history_after_insert
AFTER INSERT ON public.loads
FOR EACH ROW EXECUTE FUNCTION public.loads_status_history_trigger();

CREATE TRIGGER loads_status_history_after_update
AFTER UPDATE ON public.loads
FOR EACH ROW EXECUTE FUNCTION public.loads_status_history_trigger();
