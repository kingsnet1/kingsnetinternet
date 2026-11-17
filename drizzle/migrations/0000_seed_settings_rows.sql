insert into public.sms_settings (id) values (1) on conflict (id) do nothing;
insert into public.payment_settings (id) values (1) on conflict (id) do nothing;