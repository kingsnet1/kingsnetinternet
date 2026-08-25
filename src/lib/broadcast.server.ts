/** Server-only bulk SMS to subscribers filtered by subscription status. */
import { sendSms } from "./sms.server";
import {
  daysRemaining,
  formatDate,
  normalisePhone,
  subscriptionStatus,
  type Subscription,
  type SubscriptionStatus,
} from "./subscriptions";
import { renderTemplate } from "./templates";

export type BroadcastResult = {
  sent: number;
  failed: number;
  recipients: number;
};

export async function sendBroadcast(
  statuses: SubscriptionStatus[],
  template: string,
): Promise<BroadcastResult> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");

  const { data: subs, error } = await db
    .from("subscriptions")
    .select("id, customer_id, voucher_code, wifi_name, expiry_date, start_date, duration_days, cancelled, created_at, customers(name, phone)");
  if (error) throw new Error(error.message);

  // Only the most recent subscription per customer decides their status.
  const latest = new Map<string, Record<string, unknown>>();
  for (const sub of subs ?? []) {
    const current = latest.get(sub.customer_id as string);
    if (
      !current ||
      String(sub.start_date) > String(current["start_date"]) ||
      (String(sub.start_date) === String(current["start_date"]) &&
        String(sub.created_at) > String(current["created_at"]))
    ) {
      latest.set(sub.customer_id as string, sub as unknown as Record<string, unknown>);
    }
  }

  let sent = 0;
  let failed = 0;
  let recipients = 0;

  for (const sub of latest.values()) {
    const status = subscriptionStatus(sub as unknown as Subscription);
    if (!statuses.includes(status)) continue;

    const customer = sub["customers"] as unknown as { name: string; phone: string } | null;
    if (!customer?.phone) continue;

    const expiry = sub["expiry_date"] as string;
    const message = renderTemplate(template, {
      name: customer.name,
      phone: customer.phone,
      voucher: (sub["voucher_code"] as string) || "",
      wifi: (sub["wifi_name"] as string) || "WiFi",
      expiry: formatDate(expiry),
      days: daysRemaining(expiry),
      status,
    });

    recipients += 1;
    const to = normalisePhone(customer.phone);
    const result = await sendSms(to, message);

    await db.from("sms_logs").insert({
      subscription_id: sub["id"] as string,
      customer_id: sub["customer_id"] as string,
      phone: to,
      message,
      kind: "broadcast",
      provider: result.provider,
      status: result.ok ? "sent" : "failed",
      provider_response: result.response,
    });

    if (result.ok) sent += 1;
    else failed += 1;
  }

  return { sent, failed, recipients };
}
