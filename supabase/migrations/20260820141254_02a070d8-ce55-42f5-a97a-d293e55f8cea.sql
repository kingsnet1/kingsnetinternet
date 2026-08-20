ALTER TABLE public.sms_settings
  ALTER COLUMN reminder_send_time TYPE text,
  ALTER COLUMN reminder_send_time SET DEFAULT '08:00,19:00';

UPDATE public.sms_settings
  SET reminder_send_time = '08:00,19:00'
  WHERE id = 1;