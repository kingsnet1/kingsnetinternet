/** Server-only SMS delivery via Arkesel (primary) with Nalo fallback. */

export type SmsResult = {
  ok: boolean;
  provider: string;
  response: string;
};

async function sendViaArkesel(to: string, message: string): Promise<SmsResult | null> {
  const apiKey = process.env["ARKESEL_API_KEY"];
  if (!apiKey) return null;
  const sender = process.env["ARKESEL_SENDER_ID"] || "WiFi";

  try {
    const res = await fetch("https://sms.arkesel.com/api/v2/sms/send", {
      method: "POST",
      headers: { "api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ sender, message, recipients: [to] }),
    });
    const text = await res.text();
    return { ok: res.ok && !/error/i.test(text.slice(0, 200)), provider: "arkesel", response: text.slice(0, 800) };
  } catch (err) {
    return { ok: false, provider: "arkesel", response: String(err).slice(0, 800) };
  }
}

async function sendViaNalo(to: string, message: string): Promise<SmsResult | null> {
  const key = process.env["NALO_AUTH_KEY"];
  const username = process.env["NALO_USERNAME"];
  const password = process.env["NALO_PASSWORD"];
  if (!key && !(username && password)) return null;
  const sender = process.env["NALO_SENDER_ID"] || "WiFi";

  const payload: Record<string, string> = key
    ? { key, msisdn: to, message, sender_id: sender }
    : { username: username!, password: password!, msisdn: to, message, sender_id: sender };

  try {
    const res = await fetch("https://sms.nalosolutions.com/smsbackend/clientapi/Resl_Nalo/send-sms/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const text = await res.text();
    return { ok: res.ok && text.trim().startsWith("1701"), provider: "nalo", response: text.slice(0, 800) };
  } catch (err) {
    return { ok: false, provider: "nalo", response: String(err).slice(0, 800) };
  }
}

export async function sendSms(to: string, message: string): Promise<SmsResult> {
  const attempts: string[] = [];

  const arkesel = await sendViaArkesel(to, message);
  if (arkesel?.ok) return arkesel;
  if (arkesel) attempts.push(`arkesel: ${arkesel.response}`);

  const nalo = await sendViaNalo(to, message);
  if (nalo?.ok) return nalo;
  if (nalo) attempts.push(`nalo: ${nalo.response}`);

  if (attempts.length === 0) {
    return {
      ok: false,
      provider: "none",
      response: "No SMS provider configured. Add Arkesel or Nalo credentials to enable sending.",
    };
  }

  return { ok: false, provider: "all", response: attempts.join(" | ").slice(0, 900) };
}
