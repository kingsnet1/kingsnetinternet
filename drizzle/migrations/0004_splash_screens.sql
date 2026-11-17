CREATE TABLE public.splash_screens (
  size text PRIMARY KEY,
  image text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.splash_screens TO authenticated;
GRANT ALL ON public.splash_screens TO service_role;
ALTER TABLE public.splash_screens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage splash screens" ON public.splash_screens FOR ALL TO authenticated
  USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));