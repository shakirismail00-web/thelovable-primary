
DELETE FROM public.ratecon_signatures
WHERE load_id NOT IN (SELECT id FROM public.loads);

UPDATE public.ratecon_signatures
SET carrier_id = NULL
WHERE carrier_id IS NOT NULL
  AND carrier_id NOT IN (SELECT id FROM public.carriers);

ALTER TABLE public.ratecon_signatures
  ADD CONSTRAINT ratecon_signatures_load_id_fkey
  FOREIGN KEY (load_id) REFERENCES public.loads(id) ON DELETE CASCADE;

ALTER TABLE public.ratecon_signatures
  ADD CONSTRAINT ratecon_signatures_carrier_id_fkey
  FOREIGN KEY (carrier_id) REFERENCES public.carriers(id) ON DELETE SET NULL;
