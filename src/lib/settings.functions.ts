import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const settingsSchema = z.object({
  arkesel_api_key: z.string().max(500).optional(),
  arkesel_sender_id: z.string().max(20).optional(),
  nalo_auth_key: z.string().max(500).optional(),
  nalo_username: z.string().max(200).optional(),
  nalo_password: z.string().max(200).optional(),
  nalo_sender_id: z.string().max(20).optional(),
  test_phone: z.string().max(20).optional(),
});

export const getSmsSettings = createServerFn({ method: "GET" }).handler(async () => {
  const { readMaskedSettings } = await import("./settings.server");
  return readMaskedSettings();
});

export const saveSmsSettings = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => settingsSchema.parse(data))
  .handler(async ({ data }) => {
    const { writeSmsSettings } = await import("./settings.server");
    return writeSmsSettings(data as Record<string, string | null>);
  });

export const sendTestSms = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ phone: z.string().min(6).max(20) }).parse(data))
  .handler(async ({ data }) => {
    const { sendTestMessage } = await import("./notifications.server");
    return sendTestMessage(data.phone);
  });
