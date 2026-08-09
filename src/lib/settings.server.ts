/** Server-only access to the SMS provider credentials stored in the database. */

export type SmsCredentials = {
  arkesel_api_key: string | null;
  arkesel_sender_id: string | null;
  nalo_auth_key: string | null;
  nalo_username: string | null;
  nalo_password: string | null;
  nalo_sender_id: string | null;
  test_phone: string | null;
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

export async function readSmsCredentials(): Promise<SmsCredentials> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("sms_settings")
    .select(
      "arkesel_api_key, arkesel_sender_id, nalo_auth_key, nalo_username, nalo_password, nalo_sender_id, test_phone",
    )
    .eq("id", 1)
    .maybeSingle();

  const row = (data ?? {}) as Partial<SmsCredentials>;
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

function mask(value: string | null): string | null {
  if (!value) return null;
  const tail = value.slice(-4);
  return `${"•".repeat(Math.max(4, Math.min(12, value.length - 4)))}${tail}`;
}

/** Never returns raw secrets to the browser — only whether they are set. */
export async function readMaskedSettings() {
  const c = await readSmsCredentials();
  return {
    arkesel_api_key: mask(c.arkesel_api_key),
    arkesel_sender_id: c.arkesel_sender_id,
    nalo_auth_key: mask(c.nalo_auth_key),
    nalo_username: c.nalo_username,
    nalo_password: mask(c.nalo_password),
    nalo_sender_id: c.nalo_sender_id,
    test_phone: c.test_phone,
  };
}

export async function writeSmsSettings(patch: Record<string, string | null>) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const clean: Record<string, string | null> = {};
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    // Empty string means "clear this field"; unchanged fields are simply not sent.
    clean[key] = value === "" ? null : value;
  }
  const { error } = await supabaseAdmin
    .from("sms_settings")
    .update({ ...clean, updated_at: new Date().toISOString() })
    .eq("id", 1);
  if (error) throw error;
  return { ok: true };
}
