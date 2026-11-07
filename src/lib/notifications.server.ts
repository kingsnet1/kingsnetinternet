import { sendSms } from "./sms.server";
import { daysRemaining, formatDate, normalisePhone } from "./subscriptions";
import { renderTemplate } from "./templates";
import { shouldRemind } from "./packages";
import { readReminderSettings } from "./settings.server";

type Outcome = { ok: boolean; provider: string; response: string };

async function deliverAndLog(args: {
  subscriptionId: string | null;
  customerId: string | null;
  phone: string;
  message: string;
  kind: string;
}): Promise<Outcome> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const to = normalisePhone(args.phone);
  const result = await sendSms(to, args.message);

  await db.from("sms_logs").insert({
    subscription_id: args.subscriptionId,
    customer_id: args.customerId,
    phone: to,
    message: args.message,
    kind: args.kind,
    provider: result.provider,
    status: result.ok ? "sent" : "failed",
    provider_response: result.response,
  });

  return result;
}

export async function sendTestMessage(phone: string): Promise<Outcome> {
  return deliverAndLog({
    subscriptionId: null,
    customerId: null,
    phone,
    message: `Test message from your WiFi Voucher Manager. If you received this, SMS delivery is working.`,
    kind: "test",
  });
}

export async function sendVoucherForSubscription(subscriptionId: string): Promise<Outcome> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: sub, error } = await db
    .from("subscriptions")
    .select("id, customer_id, voucher_code, wifi_name, expiry_date, customers(name, phone)")
    .eq("id", subscriptionId)
    .single();

  if (error || !sub) {
    return { ok: false, provider: "none", response: error?.message ?? "Subscription not found" };
  }

  const customer = sub.customers as unknown as { name: string; phone: string };
  const settings = await readReminderSettings();
  const expiry = sub.expiry_date as string;

  return deliverAndLog({
    subscriptionId: sub.id,
    customerId: sub.customer_id,
    phone: customer.phone,
    message: renderTemplate(settings.voucher_template, {
      name: customer.name,
      phone: customer.phone,
      voucher: sub.voucher_code,
      wifi: (sub.wifi_name as string) || "WiFi",
      expiry: formatDate(expiry),
      days: daysRemaining(expiry),
    }),
    kind: "voucher",
  });
}

/** Current HH:mm in the configured timezone. */
function localTime(timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(11, 16);
  }
}

/**
 * Sends expiry reminders on the days configured in settings.
 * Safe to run repeatedly — an already-sent reminder is skipped.
 */
export async function runExpiryReminders(
  options: { respectSchedule?: boolean } = {},
): Promise<{ sent: number; failed: number; skipped: number; ran: boolean }> {
  const settings = await readReminderSettings();

  if (options.respectSchedule) {
    const now = localTime(settings.reminder_timezone);
    // The scheduler ticks at the top of each configured hour, so match on the hour.
    if (!settings.reminder_send_times.some((t) => t.slice(0, 2) === now.slice(0, 2))) {
      return { sent: 0, failed: 0, skipped: 0, ran: false };
    }
  }

  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: subs } = await db
    .from("subscriptions")
    .select("id, customer_id, expiry_date, duration_days, cancelled, voucher_code, wifi_name, customers(name, phone)")
    .eq("cancelled", false);

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const sub of subs ?? []) {
    const expiry = sub.expiry_date as string;
    const remaining = daysRemaining(expiry);
    if (!settings.reminder_days.includes(remaining)) continue;
    // Short packages (hours, 1 day) are not worth a "N days left" reminder.
    if (!shouldRemind(sub.duration_days as number, remaining)) continue;

    const kind = `reminder_${remaining}d`;
    const { count } = await db
      .from("sms_logs")
      .select("id", { count: "exact", head: true })
      .eq("subscription_id", sub.id)
      .eq("kind", kind)
      .eq("status", "sent");

    if ((count ?? 0) > 0) {
      skipped += 1;
      continue;
    }

    const customer = sub.customers as unknown as { name: string; phone: string };
    const vars = {
      name: customer.name,
      phone: customer.phone,
      voucher: (sub.voucher_code as string) || "",
      wifi: (sub.wifi_name as string) || "WiFi",
      expiry: formatDate(expiry),
      days: remaining,
    };
    const result = await deliverAndLog({
      subscriptionId: sub.id,
      customerId: sub.customer_id,
      phone: customer.phone,
      message: renderTemplate(settings.reminder_template, { ...vars, voucher: "" }),
      kind,
    });
    if (result.ok) sent += 1;
    else failed += 1;

    // The admin gets a copy so they know whose access is expiring.
    if (settings.admin_phone) {
      const adminKind = `admin_${kind}`;
      const { count: adminCount } = await db
        .from("sms_logs")
        .select("id", { count: "exact", head: true })
        .eq("subscription_id", sub.id)
        .eq("kind", adminKind)
        .eq("status", "sent");

      if ((adminCount ?? 0) === 0) {
        await deliverAndLog({
          subscriptionId: sub.id,
          customerId: sub.customer_id,
          phone: settings.admin_phone,
          message: renderTemplate(settings.admin_reminder_template, vars),
          kind: adminKind,
        });
      }
    }
  }

  return { sent, failed, skipped, ran: true };
}
