import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const idSchema = z.object({ subscriptionId: z.string().uuid() });

const broadcastSchema = z.object({
  statuses: z.array(z.enum(["active", "expiring", "expired", "cancelled"])).min(1),
  message: z.string().trim().min(1).max(600),
});

export const sendBroadcastSms = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => broadcastSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { assertAdmin } = await import("./admin.server");
    await assertAdmin(context.supabase, context.userId);
    const { sendBroadcast } = await import("./broadcast.server");
    return sendBroadcast(data.statuses, data.message);
  });

export const sendVoucherSms = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => idSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { assertAdmin } = await import("./admin.server");
    await assertAdmin(context.supabase, context.userId);
    const { sendVoucherForSubscription } = await import("./notifications.server");
    return sendVoucherForSubscription(data.subscriptionId);
  });

export const runRemindersNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { assertAdmin } = await import("./admin.server");
    await assertAdmin(context.supabase, context.userId);
    const { runExpiryReminders } = await import("./notifications.server");
    return runExpiryReminders({ respectSchedule: false });
  });
