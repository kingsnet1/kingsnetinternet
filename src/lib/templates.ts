/** Shared SMS message templates (safe for both browser and server). */

export const DEFAULT_VOUCHER_TEMPLATE =
  "Hi {name}, your WiFi access code for {wifi} is {voucher}. Valid until {expiry}. Thank you!";

export const DEFAULT_REMINDER_TEMPLATE =
  "Hi {name}, your WiFi subscription expires in {days} day(s) on {expiry}. Please renew to stay connected.";

export const DEFAULT_ADMIN_REMINDER_TEMPLATE =
  "Admin alert: {name} ({phone}) on {wifi} expires in {days} day(s) on {expiry}. Voucher: {voucher}";

export const TEMPLATE_PLACEHOLDERS = ["{name}", "{voucher}", "{wifi}", "{expiry}", "{days}", "{phone}"];

export function renderTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match,
  );
}
