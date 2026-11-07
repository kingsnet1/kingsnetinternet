CREATE TABLE public.packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  duration_minutes integer NOT NULL CHECK (duration_minutes > 0),
  price_pesewas integer NOT NULL CHECK (price_pesewas >= 0),
  active boolean NOT NULL DEFAULT true,
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.packages TO authenticated;
GRANT ALL ON public.packages TO service_role;
ALTER TABLE public.packages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage packages" ON public.packages FOR ALL TO authenticated
  USING (private.has_role(auth.uid(), 'admin')) WITH CHECK (private.has_role(auth.uid(), 'admin'));
CREATE TRIGGER packages_updated BEFORE UPDATE ON public.packages FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.packages (name, duration_minutes, price_pesewas, sort) VALUES
  ('3 hours', 180, 200, 1),
  ('1 day', 1440, 500, 2),
  ('1 week', 10080, 1500, 3),
  ('28 days', 40320, 5000, 4);

ALTER TABLE public.voucher_stock ADD COLUMN package_id uuid REFERENCES public.packages(id) ON DELETE SET NULL;
UPDATE public.voucher_stock SET package_id = (SELECT id FROM public.packages WHERE duration_minutes = 40320 LIMIT 1);
CREATE INDEX idx_voucher_stock_pkg ON public.voucher_stock(package_id, used);

ALTER TABLE public.subscriptions ADD COLUMN package_id uuid REFERENCES public.packages(id) ON DELETE SET NULL;
ALTER TABLE public.subscriptions ADD COLUMN expires_at timestamptz;

CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  package_id uuid REFERENCES public.packages(id) ON DELETE SET NULL,
  package_name text NOT NULL,
  duration_minutes integer NOT NULL,
  amount_pesewas integer NOT NULL,
  name text NOT NULL,
  phone text NOT NULL,
  network text,
  gateway text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  gateway_response text,
  voucher_code text,
  subscription_id uuid REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage orders" ON public.orders FOR ALL TO authenticated
  USING (private.has_role(auth.uid(), 'admin')) WITH CHECK (private.has_role(auth.uid(), 'admin'));
CREATE TRIGGER orders_updated BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX idx_orders_created ON public.orders(created_at DESC);

CREATE TABLE public.payment_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  paystack_enabled boolean NOT NULL DEFAULT false,
  paystack_secret_key text,
  junipay_enabled boolean NOT NULL DEFAULT false,
  junipay_client_id text,
  junipay_token text,
  junipay_private_key text,
  wifi_name text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.payment_settings TO service_role;
ALTER TABLE public.payment_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "No client access to payment settings" ON public.payment_settings AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
INSERT INTO public.payment_settings (id) VALUES (1);

-- Idempotent fulfilment: claims one voucher atomically and records the subscription once.
CREATE OR REPLACE FUNCTION public.fulfil_order(_order_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  o public.orders%ROWTYPE;
  v public.voucher_stock%ROWTYPE;
  cust uuid;
  sub uuid;
  wifi text;
BEGIN
  SELECT * INTO o FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'order not found'; END IF;
  IF o.subscription_id IS NOT NULL THEN RETURN o.subscription_id; END IF;
  IF o.status NOT IN ('paid', 'no_stock') THEN RAISE EXCEPTION 'order not paid'; END IF;

  SELECT * INTO v FROM public.voucher_stock
    WHERE package_id = o.package_id AND used = false
    ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED;
  IF NOT FOUND THEN
    UPDATE public.orders SET status = 'no_stock' WHERE id = o.id;
    RETURN NULL;
  END IF;

  SELECT id INTO cust FROM public.customers WHERE phone = o.phone LIMIT 1;
  IF cust IS NULL THEN
    INSERT INTO public.customers (name, phone, notes) VALUES (o.name, o.phone, 'Online purchase') RETURNING id INTO cust;
  END IF;

  SELECT wifi_name INTO wifi FROM public.payment_settings WHERE id = 1;

  INSERT INTO public.subscriptions (customer_id, voucher_code, start_date, duration_days, package_id, expires_at, wifi_name)
  VALUES (cust, v.code, (now() AT TIME ZONE 'Africa/Accra')::date, o.duration_minutes / 1440, o.package_id,
          now() + make_interval(mins => o.duration_minutes), wifi)
  RETURNING id INTO sub;

  UPDATE public.voucher_stock SET used = true, subscription_id = sub, assigned_at = now() WHERE id = v.id;
  UPDATE public.orders SET status = 'fulfilled', voucher_code = v.code, subscription_id = sub WHERE id = o.id;
  RETURN sub;
END $$;
REVOKE EXECUTE ON FUNCTION public.fulfil_order(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fulfil_order(uuid) TO service_role;