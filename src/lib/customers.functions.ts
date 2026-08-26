import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const customerIdSchema = z.object({ customerId: z.string().uuid() });

export const deleteCustomer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => customerIdSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { assertAdmin } = await import("./admin.server");
    await assertAdmin(context.supabase, context.userId);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: subs } = await supabaseAdmin
      .from("subscriptions")
      .select("id")
      .eq("customer_id", data.customerId);

    const subscriptionIds = subs?.map((s) => s.id) ?? [];

    if (subscriptionIds.length > 0) {
      await supabaseAdmin
        .from("voucher_stock")
        .update({
          used: false,
          subscription_id: null,
          assigned_at: null,
        })
        .in("subscription_id", subscriptionIds);
    }

    await supabaseAdmin.from("sms_logs").delete().eq("customer_id", data.customerId);
    await supabaseAdmin.from("subscriptions").delete().eq("customer_id", data.customerId);
    const { error } = await supabaseAdmin.from("customers").delete().eq("id", data.customerId);

    if (error) throw error;
    return { ok: true };
  });
