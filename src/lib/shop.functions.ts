import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { newReference, formatDuration, withFee } from "./packages";

/** Public: active packages with stock availability (no codes exposed). */
export const listPublicPackages = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { readPaymentSettings, activeGateway } = await import("./payments.server");
  const [{ data: pkgs }, { data: stock }, settings] = await Promise.all([
    supabaseAdmin
      .from("packages")
      .select("id, name, duration_minutes, price_pesewas, sort")
      .eq("active", true)
      .order("sort"),
    supabaseAdmin.from("voucher_stock").select("package_id").eq("used", false),
    readPaymentSettings(),
  ]);
  const counts = new Map<string, number>();
  for (const s of stock ?? []) if (s.package_id) counts.set(s.package_id, (counts.get(s.package_id) ?? 0) + 1);
  return {
    gateway: activeGateway(settings),
    feePercent: settings.fee_percent,
    packages: (pkgs ?? []).map((p) => ({ ...p, available: (counts.get(p.id) ?? 0) > 0 })),
  };
});

const orderSchema = z.object({
  packageId: z.string().uuid(),
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().regex(/^\+?\d{9,15}$/, "Enter a valid phone number"),
  network: z.enum(["mtn", "vodafone", "airteltigo"]),
});

/** Public: creates a pending order and starts checkout with the enabled gateway. */
export const createOrder = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => orderSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { readPaymentSettings, activeGateway, startCheckout, PaymentConfigurationError } = await import("./payments.server");
    const settings = await readPaymentSettings();
    const gateway = activeGateway(settings);
    if (!gateway) return { ok: false as const, error: "Online payment is not available right now." };

    const { data: pkg } = await supabaseAdmin
      .from("packages")
      .select("*")
      .eq("id", data.packageId)
      .eq("active", true)
      .maybeSingle();
    if (!pkg) return { ok: false as const, error: "That package is not available." };

    const { count } = await supabaseAdmin
      .from("voucher_stock")
      .select("id", { count: "exact", head: true })
      .eq("package_id", pkg.id)
      .eq("used", false);
    if (!count) return { ok: false as const, error: "This package is sold out. Please pick another." };

    const total = withFee(pkg.price_pesewas, settings.fee_percent);
    const reference = newReference();
    const origin = new URL(getRequest().url).origin;
    const { data: order, error } = await supabaseAdmin
      .from("orders")
      .insert({
        reference,
        package_id: pkg.id,
        package_name: pkg.name,
        duration_minutes: pkg.duration_minutes,
        amount_pesewas: total,
        name: data.name,
        phone: data.phone,
        network: data.network,
        gateway,
      })
      .select("id")
      .single();
    if (error) return { ok: false as const, error: "Could not start your order." };

    try {
      const result = await startCheckout({
        gateway,
        settings,
        reference,
        amountPesewas: total,
        phone: data.phone,
        network: data.network,
        description: `KingsNetWifi ${pkg.name} (${formatDuration(pkg.duration_minutes)})`,
        callbackUrl:
          gateway === "paystack"
            ? `${origin}/order/${reference}`
            : `${origin}/api/public/payments/junipay?ref=${reference}`,
      });
      await supabaseAdmin.from("orders").update({ gateway_response: result.gatewayRef }).eq("id", order.id);
      return {
        ok: true as const,
        reference,
        redirectUrl: result.kind === "redirect" ? result.url : null,
      };
    } catch (err) {
      console.error("checkout failed", err);
      await supabaseAdmin.from("orders").update({ status: "failed" }).eq("id", order.id);
      return { ok: false as const, error: err instanceof PaymentConfigurationError
        ? "JuniPay is not configured correctly. Please contact KingsNetWifi or try again after the payment settings are updated."
        : "The payment service did not respond. Please try again." };
    }
  });

/** Public: order status by reference; the voucher is only returned once paid. */
export const checkOrder = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ reference: z.string().trim().min(6).max(40) }).parse(d))
  .handler(async ({ data }) => {
    const { settleOrder } = await import("./payments.server");
    const order = await settleOrder(data.reference.toUpperCase());
    if (!order) return null;
    return {
      reference: order.reference,
      status: order.status,
      packageName: order.package_name,
      durationMinutes: order.duration_minutes,
      amountPesewas: order.amount_pesewas,
      voucher: order.status === "fulfilled" ? order.voucher_code : null,
      phoneTail: order.phone.slice(-3),
    };
  });

const paymentSettingsSchema = z.object({
  paystack_enabled: z.boolean().optional(),
  paystack_secret_key: z.string().max(200).optional(),
  junipay_enabled: z.boolean().optional(),
  junipay_client_id: z.string().max(200).optional(),
  junipay_token: z.string().max(2000).optional(),
  junipay_private_key: z.string().max(4000).optional(),
  wifi_name: z.string().max(80).optional(),
  fee_percent: z.number().min(0).max(100).optional(),
});

function mask(v: string | null) {
  return v ? `••••${v.slice(-4)}` : null;
}

export const getPaymentSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { assertAdmin } = await import("./admin.server");
    await assertAdmin(context.supabase, context.userId);
    const { readPaymentSettings, activeGateway, validateJunipayPrivateKey } = await import("./payments.server");
    const s = await readPaymentSettings();
    let junipay_configuration_error: string | null = null;
    if (s.junipay_private_key) {
      try { validateJunipayPrivateKey(s.junipay_private_key); }
      catch (error) { junipay_configuration_error = error instanceof Error ? error.message : "Invalid JuniPay private key."; }
    }
    return {
      paystack_enabled: s.paystack_enabled,
      paystack_secret_key: mask(s.paystack_secret_key),
      junipay_enabled: s.junipay_enabled,
      junipay_client_id: s.junipay_client_id,
      junipay_token: mask(s.junipay_token),
      junipay_private_key: mask(s.junipay_private_key),
      junipay_configuration_error,
      wifi_name: s.wifi_name,
      fee_percent: s.fee_percent,
      active: activeGateway(s),
    };
  });

export const savePaymentSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => paymentSettingsSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { assertAdmin } = await import("./admin.server");
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.junipay_private_key?.trim()) {
      const { validateJunipayPrivateKey } = await import("./payments.server");
      data.junipay_private_key = validateJunipayPrivateKey(data.junipay_private_key);
    }
    const patch: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(data)) {
      if (v === undefined) continue;
      patch[k] = v === "" ? null : v;
    }
    // Upsert so the row is created when the table is empty (e.g. after a remix).
    const { error } = await supabaseAdmin
      .from("payment_settings")
      .upsert({ id: 1, ...patch, updated_at: new Date().toISOString() }, { onConflict: "id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Admin: re-check a pending order or retry fulfilment after restocking. */
export const recheckOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ reference: z.string().min(6).max(40) }).parse(d))
  .handler(async ({ data, context }) => {
    const { assertAdmin } = await import("./admin.server");
    await assertAdmin(context.supabase, context.userId);
    const { settleOrder } = await import("./payments.server");
    const o = await settleOrder(data.reference);
    return { status: o?.status ?? "missing" };
  });
