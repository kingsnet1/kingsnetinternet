CREATE TABLE public.site_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  site_name text NOT NULL DEFAULT 'KobicityWiFi',
  tagline text NOT NULL DEFAULT 'Fast WiFi. Pay with MoMo.',
  logo_url text,
  support_phone text,
  footer_text text NOT NULL DEFAULT 'Stay connected',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.site_settings TO authenticated;
GRANT ALL ON public.site_settings TO service_role;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage site settings" ON public.site_settings FOR ALL TO authenticated
  USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
INSERT INTO public.site_settings (id) VALUES (1) ON CONFLICT DO NOTHING;
CREATE POLICY "Public read branding files" ON storage.objects FOR SELECT USING (bucket_id = 'branding');
CREATE POLICY "Admins upload branding files" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'branding' AND private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins update branding files" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'branding' AND private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins delete branding files" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'branding' AND private.has_role(auth.uid(), 'admin'::app_role));