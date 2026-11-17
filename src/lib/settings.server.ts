/** Server-only access to the SMS provider credentials stored in the database. */
import {
  DEFAULT_ADMIN_REMINDER_TEMPLATE,
  DEFAULT_REMINDER_TEMPLATE,
  DEFAULT_VOUCHER_TEMPLATE,
} from "./templates";


export type SmsCredentials = {
  arkesel_api_key: string | null;
  arkesel_sender_id: string | null;
  nalo_auth_key: string | null;
  nalo_username: string | null;
  nalo_password: string | null;
  nalo_sender_id: string | null;
  test_phone: string | null;
};

export type ReminderSettings = {
  voucher_template: string;
  reminder_template: string;
  reminder_days: number[];
  reminder_send_times: string[];
  reminder_timezone: string;
  admin_phone: string | null;
  admin_reminder_template: string;
};

const EMPTY: SmsCredentials = {
  arkesel_api_key: null,
  arkesel_sender_id: null,
  nalo_auth_key: null,
  nalo_username: null,
  nalo_password: null,
  nalo_sender_id: null,
  test_phone: null,
};

const SELECT_COLUMNS =
  "arkesel_api_key, arkesel_sender_id, nalo_auth_key, nalo_username, nalo_password, nalo_sender_id, test_phone, voucher_template, reminder_template, reminder_days, reminder_send_time, reminder_timezone, admin_phone, admin_reminder_template";

async function readRow(): Promise<Record<string, unknown>> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("sms_settings")
    .select(SELECT_COLUMNS)
    .eq("id", 1)
    .maybeSingle();
  return (data ?? {}) as Record<string, unknown>;
}

export async function readSmsCredentials(): Promise<SmsCredentials> {
  const row = (await readRow()) as Partial<SmsCredentials>;
  return {
    ...EMPTY,
    ...row,
    // Environment secrets remain a fallback when a field is not set in settings.
    arkesel_api_key: row.arkesel_api_key || process.env["ARKESEL_API_KEY"] || null,
    arkesel_sender_id: row.arkesel_sender_id || process.env["ARKESEL_SENDER_ID"] || null,
    nalo_auth_key: row.nalo_auth_key || process.env["NALO_AUTH_KEY"] || null,
    nalo_username: row.nalo_username || process.env["NALO_USERNAME"] || null,
    nalo_password: row.nalo_password || process.env["NALO_PASSWORD"] || null,
    nalo_sender_id: row.nalo_sender_id || process.env["NALO_SENDER_ID"] || null,
  };
}

export async function readReminderSettings(): Promise<ReminderSettings> {
  const row = await readRow();
  const days = Array.isArray(row["reminder_days"]) ? (row["reminder_days"] as number[]) : [3, 1];
  const timesString = (row["reminder_send_time"] as string) || "08:00,19:00";
  const parsedTimes = timesString
    .split(",")
    .map((t) => t.trim().slice(0, 5))
    .filter((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t));
  return {
    voucher_template: (row["voucher_template"] as string) || DEFAULT_VOUCHER_TEMPLATE,
    reminder_template: (row["reminder_template"] as string) || DEFAULT_REMINDER_TEMPLATE,
    reminder_days: days.length ? days : [3, 1],
    reminder_send_times: parsedTimes.length ? parsedTimes : ["08:00", "19:00"],
    reminder_timezone: (row["reminder_timezone"] as string) || "Africa/Accra",
    admin_phone: (row["admin_phone"] as string) || null,
    admin_reminder_template:
      (row["admin_reminder_template"] as string) || DEFAULT_ADMIN_REMINDER_TEMPLATE,
  };
}

function mask(value: string | null): string | null {
  if (!value) return null;
  const tail = value.slice(-4);
  return `${"•".repeat(Math.max(4, Math.min(12, value.length - 4)))}${tail}`;
}

/** Never returns raw secrets to the browser — only whether they are set. */
export async function readMaskedSettings() {
  const c = await readSmsCredentials();
  const r = await readReminderSettings();
  return {
    arkesel_api_key: mask(c.arkesel_api_key),
    arkesel_sender_id: c.arkesel_sender_id,
    nalo_auth_key: mask(c.nalo_auth_key),
    nalo_username: c.nalo_username,
    nalo_password: mask(c.nalo_password),
    nalo_sender_id: c.nalo_sender_id,
    test_phone: c.test_phone,
    ...r,
  };
}

export async function writeSmsSettings(patch: Record<string, unknown>) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    // Empty string means "clear this field"; unchanged fields are simply not sent.
    clean[key] = value === "" ? null : value;
  }
  // Upsert so the row is created when the table is empty (e.g. after a remix).
  const { error } = await supabaseAdmin
    .from("sms_settings")
    .upsert({ id: 1, ...clean, updated_at: new Date().toISOString() }, { onConflict: "id" });
  if (error) throw error;
  return { ok: true };
}
