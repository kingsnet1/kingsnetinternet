CREATE TABLE public.wifi_networks (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL UNIQUE,
  active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.wifi_networks TO authenticated;
GRANT ALL ON public.wifi_networks TO service_role;

ALTER TABLE public.wifi_networks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage wifi networks" ON public.wifi_networks
FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_wifi_networks_updated_at
BEFORE UPDATE ON public.wifi_networks
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();