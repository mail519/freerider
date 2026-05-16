
CREATE TABLE public.odometer_readings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('start','end')),
  km NUMERIC NOT NULL,
  dato DATE NOT NULL DEFAULT CURRENT_DATE,
  year INTEGER GENERATED ALWAYS AS (EXTRACT(YEAR FROM dato)::int) STORED,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, type, year)
);

ALTER TABLE public.odometer_readings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own odometer all" ON public.odometer_readings
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
