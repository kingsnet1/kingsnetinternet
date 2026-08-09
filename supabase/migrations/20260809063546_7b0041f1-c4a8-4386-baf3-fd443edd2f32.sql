CREATE TABLE public.voucher_stock (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  used boolean NOT NULL DEFAULT false,
  subscription_id uuid REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  assigned_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.voucher_stock TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.voucher_stock TO authenticated;
GRANT ALL ON public.voucher_stock TO service_role;

ALTER TABLE public.voucher_stock ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public access to voucher stock"
ON public.voucher_stock FOR ALL
TO anon, authenticated
USING (true) WITH CHECK (true);

CREATE TRIGGER update_voucher_stock_updated_at
BEFORE UPDATE ON public.voucher_stock
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.sms_settings (
  id integer PRIMARY KEY DEFAULT 1,
  arkesel_api_key text,
  arkesel_sender_id text,
  nalo_auth_key text,
  nalo_username text,
  nalo_password text,
  nalo_sender_id text,
  test_phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sms_settings_singleton CHECK (id = 1)
);

GRANT ALL ON public.sms_settings TO service_role;

ALTER TABLE public.sms_settings ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER update_sms_settings_updated_at
BEFORE UPDATE ON public.sms_settings
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.sms_settings (id) VALUES (1);