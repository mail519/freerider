ALTER TABLE public.indstillinger ALTER COLUMN lav_sats SET DEFAULT 3.94;
ALTER TABLE public.indstillinger ALTER COLUMN høj_sats SET DEFAULT 2.28;
UPDATE public.indstillinger SET lav_sats = 3.94 WHERE lav_sats = 3.81;
UPDATE public.indstillinger SET høj_sats = 2.28 WHERE høj_sats = 2.23;