-- 1. Roles
CREATE TYPE public.app_role AS ENUM ('admin');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE POLICY "Users can read their own roles"
  ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- 2. Lock down the data tables to admins only
DROP POLICY IF EXISTS "Public access to customers" ON public.customers;
DROP POLICY IF EXISTS "Public access to subscriptions" ON public.subscriptions;
DROP POLICY IF EXISTS "Public access to sms logs" ON public.sms_logs;
DROP POLICY IF EXISTS "Public access to voucher stock" ON public.voucher_stock;

REVOKE ALL ON public.customers FROM anon;
REVOKE ALL ON public.subscriptions FROM anon;
REVOKE ALL ON public.sms_logs FROM anon;
REVOKE ALL ON public.voucher_stock FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.customers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.subscriptions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sms_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.voucher_stock TO authenticated;
GRANT ALL ON public.customers TO service_role;
GRANT ALL ON public.subscriptions TO service_role;
GRANT ALL ON public.sms_logs TO service_role;
GRANT ALL ON public.voucher_stock TO service_role;

CREATE POLICY "Admins manage customers" ON public.customers FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage subscriptions" ON public.subscriptions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage sms logs" ON public.sms_logs FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage voucher stock" ON public.voucher_stock FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 3. Reminder + template customisation
ALTER TABLE public.sms_settings
  ADD COLUMN IF NOT EXISTS voucher_template text,
  ADD COLUMN IF NOT EXISTS reminder_template text,
  ADD COLUMN IF NOT EXISTS reminder_days integer[] NOT NULL DEFAULT ARRAY[3,1],
  ADD COLUMN IF NOT EXISTS reminder_send_time time NOT NULL DEFAULT '08:00',
  ADD COLUMN IF NOT EXISTS reminder_timezone text NOT NULL DEFAULT 'Africa/Accra';

INSERT INTO public.sms_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;