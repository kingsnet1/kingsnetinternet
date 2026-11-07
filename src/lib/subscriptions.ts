export const DEFAULT_DURATION_DAYS = 28;

export type Customer = {
  id: string;
  name: string;
  phone: string;
  notes: string | null;
  phone_model: string | null;
  mac_address: string | null;
  created_at: string;
};

export type Subscription = {
  id: string;
  customer_id: string;
  voucher_code: string;
  wifi_name: string | null;
  start_date: string;
  duration_days: number;
  expiry_date: string;
  package_id?: string | null;
  expires_at?: string | null;
  cancelled: boolean;
  created_at: string;
};

export type SmsLog = {
  id: string;
  subscription_id: string | null;
  customer_id: string | null;
  phone: string;
  message: string;
  kind: string;
  provider: string | null;
  status: string;
  provider_response: string | null;
  created_at: string;
};

export type VoucherStock = {
  id: string;
  code: string;
  used: boolean;
  package_id: string | null;
  subscription_id: string | null;
  assigned_at: string | null;
  created_at: string;
};


export type SubscriptionStatus = "active" | "expiring" | "expired" | "cancelled";

/** Days remaining until expiry (inclusive of today counting forward). */
export function daysRemaining(expiryDate: string, today = new Date()): number {
  const expiry = new Date(`${expiryDate}T00:00:00`);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((expiry.getTime() - start.getTime()) / 86_400_000);
}

export function subscriptionStatus(sub: Subscription, today = new Date()): SubscriptionStatus {
  if (sub.cancelled) return "cancelled";
  const remaining = daysRemaining(sub.expiry_date, today);
  if (remaining < 0) return "expired";
  if (remaining <= 3) return "expiring";
  return "active";
}

export function statusLabel(status: SubscriptionStatus): string {
  return { active: "Active", expiring: "Expiring soon", expired: "Expired", cancelled: "Cancelled" }[
    status
  ];
}

export function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function toISODate(d: Date): string {
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function formatDate(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00`);
  const day = `${d.getDate()}`.padStart(2, "0");
  const month = `${d.getMonth() + 1}`.padStart(2, "0");
  return `${day}/${month}/${d.getFullYear()}`;
}

/** Normalise a Ghanaian phone number to international format, e.g. 0244123456 -> 233244123456 */
export function normalisePhone(raw: string): string {
  let p = raw.replace(/[^\d+]/g, "").replace(/^\+/, "");
  if (p.startsWith("00")) p = p.slice(2);
  if (p.startsWith("0")) p = `233${p.slice(1)}`;
  if (p.length === 9) p = `233${p}`;
  return p;
}

export function voucherMessage(name: string, voucher: string, expiry: string): string {
  return `Hi ${name}, your WiFi access code is ${voucher}. Valid until ${formatDate(expiry)}. Thank you!`;
}

export function reminderMessage(name: string, expiry: string, days: number): string {
  return days <= 1
    ? `Hi ${name}, your WiFi subscription expires tomorrow (${formatDate(expiry)}). Please renew to stay connected.`
    : `Hi ${name}, your WiFi subscription expires in ${days} days on ${formatDate(expiry)}. Please renew to stay connected.`;
}
