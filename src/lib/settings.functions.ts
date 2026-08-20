import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const settingsSchema = z.object({
  arkesel_api_key: z.string().max(500).optional(),
  arkesel_sender_id: z.string().max(20).optional(),
  nalo_auth_key: z.string().max(500).optional(),
  nalo_username: z.string().max(200).optional(),
  nalo_password: z.string().max(200).optional(),
  nalo_sender_id: z.string().max(20).optional(),
  test_phone: z.string().max(20).optional(),
  voucher_template: z.string().max(600).optional(),
  reminder_template: z.string().max(600).optional(),
  reminder_days: z.array(z.number().int().min(0).max(90)).max(6).optional(),
  reminder_send_times: z
    .array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/))
    .max(4)
    .optional(),
  reminder_timezone: z.string().max(60).optional(),
  admin_phone: z.string().max(20).optional(),
  admin_reminder_template: z.string().max(600).optional(),
});

export const getSmsSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { assertAdmin } = await import("./admin.server");
    await assertAdmin(context.supabase, context.userId);
    const { readMaskedSettings } = await import("./settings.server");
    return readMaskedSettings();
  });

export const saveSmsSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => settingsSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { assertAdmin } = await import("./admin.server");
    await assertAdmin(context.supabase, context.userId);
    const { writeSmsSettings } = await import("./settings.server");

    // The database stores the times as a comma-separated string.
    const payload: Record<string, unknown> = { ...data };
    if (Array.isArray(payload["reminder_send_times"])) {
      payload["reminder_send_time"] = (payload["reminder_send_times"] as string[]).join(",");
      delete payload["reminder_send_times"];
    }

    return writeSmsSettings(payload);
  });

export const sendTestSms = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ phone: z.string().min(6).max(20) }).parse(data))
  .handler(async ({ data, context }) => {
    const { assertAdmin } = await import("./admin.server");
    await assertAdmin(context.supabase, context.userId);
    const { sendTestMessage } = await import("./notifications.server");
    return sendTestMessage(data.phone);
  });
