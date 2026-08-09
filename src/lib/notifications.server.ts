import { getServerDb } from "./db.server";
import { sendSms } from "./sms.server";
import {
  daysRemaining,
  normalisePhone,
  reminderMessage,
  voucherMessage,
} from "./subscriptions";

type Outcome = { ok: boolean; provider: string; response: string };

async function deliverAndLog(args: {
  subscriptionId: string | null;
  customerId: string | null;
  phone: string;
  message: string;
  kind: string;
}): Promise<Outcome> {
  const db = getServerDb();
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

  const db = getServerDb();
  const { data: sub, error } = await db
    .from("subscriptions")
    .select("id, customer_id, voucher_code, expiry_date, customers(name, phone)")
    .eq("id", subscriptionId)
    .single();

  if (error || !sub) {
    return { ok: false, provider: "none", response: error?.message ?? "Subscription not found" };
  }

  const customer = sub.customers as unknown as { name: string; phone: string };
  return deliverAndLog({
    subscriptionId: sub.id,
    customerId: sub.customer_id,
    phone: customer.phone,
    message: voucherMessage(customer.name, sub.voucher_code, sub.expiry_date as string),
    kind: "voucher",
  });
}

/** Sends expiry reminders 3 days and 1 day before expiry. Safe to run repeatedly. */
export async function runExpiryReminders(): Promise<{ sent: number; failed: number; skipped: number }> {
  const db = getServerDb();
  const { data: subs } = await db
    .from("subscriptions")
    .select("id, customer_id, expiry_date, cancelled, customers(name, phone)")
    .eq("cancelled", false);

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const sub of subs ?? []) {
    const remaining = daysRemaining(sub.expiry_date as string);
    if (remaining !== 3 && remaining !== 1) continue;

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
    const result = await deliverAndLog({
      subscriptionId: sub.id,
      customerId: sub.customer_id,
      phone: customer.phone,
      message: reminderMessage(customer.name, sub.expiry_date as string, remaining),
      kind,
    });
    if (result.ok) sent += 1;
    else failed += 1;
  }

  return { sent, failed, skipped };
}
