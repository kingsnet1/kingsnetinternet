/** Server-only: Paystack + JuniPay checkout, verification and order fulfilment. */
import { createHmac, createPrivateKey, createSign, timingSafeEqual } from "node:crypto";

export type PaymentSettings = {
  paystack_enabled: boolean;
  paystack_secret_key: string | null;
  junipay_enabled: boolean;
  junipay_client_id: string | null;
  junipay_token: string | null;
  junipay_private_key: string | null;
  wifi_name: string | null;
  fee_percent: number;
};

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export async function readPaymentSettings(): Promise<PaymentSettings> {
  const { data } = await (await db()).from("payment_settings").select("*").eq("id", 1).maybeSingle();
  return {
    paystack_enabled: !!data?.paystack_enabled,
    paystack_secret_key: data?.paystack_secret_key || process.env["PAYSTACK_SECRET_KEY"] || null,
    junipay_enabled: !!data?.junipay_enabled,
    junipay_client_id: data?.junipay_client_id || null,
    junipay_token: data?.junipay_token || null,
    junipay_private_key: data?.junipay_private_key || null,
    wifi_name: data?.wifi_name || null,
    fee_percent: data?.fee_percent == null ? 10 : Number(data.fee_percent),
  };
}

/** Which gateway buyers use: the enabled one, Paystack first when both are on. */
export function activeGateway(s: PaymentSettings): "paystack" | "junipay" | null {
  if (s.paystack_enabled && s.paystack_secret_key) return "paystack";
  if (s.junipay_enabled && (s.junipay_private_key || s.junipay_token) && s.junipay_client_id) return "junipay";
  return null;
}

/** JuniPay Direct Access API: https://www.junipayments.com/docs/api.html */
export class PaymentConfigurationError extends Error {}

export function validateJunipayPrivateKey(value: string) {
  const key = value.replace(/\\n/g, "\n").trim();
  try {
    const parsed = createPrivateKey(key);
    if (parsed.asymmetricKeyType !== "rsa") throw new Error("RSA required");
    return key;
  } catch {
    throw new PaymentConfigurationError("JuniPay needs the complete RSA private key from Getting Started in your JuniPay dashboard, including the BEGIN and END lines. A Direct API Access Key is not an RSA private key.");
  }
}

export function junipayHeaders(settings: PaymentSettings) {
  const privateKey = settings.junipay_private_key?.trim()
    ? validateJunipayPrivateKey(settings.junipay_private_key)
    : null;
  let token = settings.junipay_token?.trim();
  if (privateKey) {
    const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
    const payload = Buffer.from(JSON.stringify({ payload: "payload_example", iat: Math.floor(Date.now() / 1000) })).toString("base64url");
    const unsigned = `${header}.${payload}`;
    const signer = createSign("RSA-SHA256");
    signer.update(unsigned);
    token = `${unsigned}.${signer.sign(privateKey, "base64url")}`;
  }
  if (!token || !settings.junipay_client_id?.trim()) throw new Error("JuniPay credentials are missing");
  return {
    Authorization: `Bearer ${token}`,
    clientid: settings.junipay_client_id.trim(),
    "Content-Type": "application/json",
  };
}

export type CheckoutResult =
  | { kind: "redirect"; url: string; gatewayRef: string }
  | { kind: "prompt"; gatewayRef: string };

export async function startCheckout(args: {
  gateway: "paystack" | "junipay";
  settings: PaymentSettings;
  reference: string;
  amountPesewas: number;
  phone: string;
  network: string;
  description: string;
  callbackUrl: string;
}): Promise<CheckoutResult> {
  const s = args.settings;
  if (args.gateway === "paystack") {
    const res = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${s.paystack_secret_key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: `buyer${args.phone.replace(/\D/g, "")}@kingsnetwifi.com`,
        amount: args.amountPesewas,
        currency: "GHS",
        reference: args.reference,
        callback_url: args.callbackUrl,
        channels: ["mobile_money", "card"],
        metadata: { phone: args.phone, network: args.network, description: args.description },
      }),
    });
    const json = (await res.json()) as { status: boolean; message: string; data?: { authorization_url: string } };
    if (!res.ok || !json.status || !json.data) throw new Error(`Paystack: ${json.message}`);
    return { kind: "redirect", url: json.data.authorization_url, gatewayRef: args.reference };
  }

  // JuniPay direct mobile-money prompt.
  const res = await fetch("https://api.junipayments.com/payment", {
    method: "POST",
    headers: junipayHeaders(s),
    body: JSON.stringify({
      channel: "mobile_money",
      provider: args.network,
      phoneNumber: args.phone,
      amount: args.amountPesewas / 100,
      tot_amnt: args.amountPesewas / 100,
      description: args.description,
      foreignID: args.reference,
      callbackUrl: args.callbackUrl,
      senderEmail: "",
    }),
  });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(text);
  } catch {
    /* keep raw */
  }
  const transId = (json["transID"] ?? json["trans_id"] ?? (json["data"] as Record<string, unknown>)?.["transID"]) as
    | string
    | undefined;
  if (!res.ok || !transId) throw new Error(`JuniPay: ${text.slice(0, 200)}`);
  return { kind: "prompt", gatewayRef: String(transId) };
}

/** Asks the gateway whether the payment succeeded. */
export async function verifyWithGateway(
  gateway: string,
  reference: string,
  gatewayRef: string | null,
  settings: PaymentSettings,
): Promise<{ status: "paid" | "failed" | "pending"; amountPesewas?: number }> {
  if (gateway === "paystack") {
    const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${settings.paystack_secret_key}` },
    });
    const json = (await res.json()) as { data?: { status: string; amount: number } };
    const st = json.data?.status;
    if (st === "success" && json.data) return { status: "paid", amountPesewas: json.data.amount };
    if (st === "failed" || st === "abandoned" || st === "reversed") return { status: "failed" };
    return { status: "pending" };
  }
  if (gateway === "junipay" && gatewayRef) {
    const res = await fetch("https://api.junipayments.com/checktranstatus", {
      method: "POST",
      headers: junipayHeaders(settings),
      body: JSON.stringify({ transID: gatewayRef }),
    });
    const text = (await res.text()).toLowerCase();
    if (/"status"\s*:\s*"(success|successful|completed)"/.test(text)) return { status: "paid" };
    if (/"status"\s*:\s*"(failed|declined|cancelled)"/.test(text)) return { status: "failed" };
  }
  return { status: "pending" };
}

export function verifyPaystackSignature(body: string, signature: string | null, secret: string) {
  if (!signature) return false;
  const expected = createHmac("sha512", secret).update(body).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Checks payment with the gateway and, once paid, fulfils the order exactly once
 * (voucher claim + subscription happen atomically in the database).
 */
export async function settleOrder(reference: string) {
  const client = await db();
  const { data: order } = await client.from("orders").select("*").eq("reference", reference).maybeSingle();
  if (!order) return null;

  if (order.status === "pending") {
    const settings = await readPaymentSettings();
    const v = await verifyWithGateway(order.gateway, order.reference, order.gateway_response, settings);
    if (v.status === "paid" && (v.amountPesewas === undefined || v.amountPesewas >= order.amount_pesewas)) {
      await client
        .from("orders")
        .update({ status: "paid", paid_at: new Date().toISOString() })
        .eq("id", order.id)
        .eq("status", "pending");
      order.status = "paid";
    } else if (v.status === "failed") {
      await client.from("orders").update({ status: "failed" }).eq("id", order.id);
      order.status = "failed";
    }
  }

  if ((order.status === "paid" || order.status === "no_stock") && !order.subscription_id) {
    const { data: subId, error } = await client.rpc("fulfil_order", { _order_id: order.id });
    if (error) console.error("fulfil_order", error);
    if (subId) {
      const { sendVoucherForSubscription } = await import("./notifications.server");
      await sendVoucherForSubscription(subId as string);
    }
  }

  const { data: fresh } = await client.from("orders").select("*").eq("id", order.id).single();
  return fresh;
}
