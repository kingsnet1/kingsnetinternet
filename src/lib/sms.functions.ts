import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const idSchema = z.object({ subscriptionId: z.string().uuid() });

export const sendVoucherSms = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => idSchema.parse(data))
  .handler(async ({ data }) => {
    const { sendVoucherForSubscription } = await import("./notifications.server");
    return sendVoucherForSubscription(data.subscriptionId);
  });

export const runRemindersNow = createServerFn({ method: "POST" }).handler(async () => {
  const { runExpiryReminders } = await import("./notifications.server");
  return runExpiryReminders();
});
