
-- 1. Enum
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

-- 2. user_roles table
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- 3. has_role security definer
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- 4. RLS for user_roles
CREATE POLICY "users can view own roles"
  ON public.user_roles FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "admins can view all roles"
  ON public.user_roles FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "admins can manage roles"
  ON public.user_roles FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 5. Admin read policies on existing tables
CREATE POLICY "admins read all profiles"
  ON public.profiles FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "admins read all kunder"
  ON public.kunder FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "admins read all trips"
  ON public.trips FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "admins read all indstillinger"
  ON public.indstillinger FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "admins read all odometer"
  ON public.odometer_readings FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

-- 6. Seed admin for mail@nickybonne.com
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::public.app_role
FROM auth.users
WHERE email = 'mail@nickybonne.com'
ON CONFLICT (user_id, role) DO NOTHING;
