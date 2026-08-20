ALTER TABLE public.sms_settings
  ADD COLUMN IF NOT EXISTS admin_phone text,
  ADD COLUMN IF NOT EXISTS admin_reminder_template text NOT NULL DEFAULT 'Admin alert: {name} ({phone}) on {wifi} expires in {days} day(s) on {expiry}. Voucher: {voucher}';