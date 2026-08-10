import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/send-reminders")({
  server: {
    handlers: {
      POST: async () => {
        const { runExpiryReminders } = await import("@/lib/notifications.server");
        const result = await runExpiryReminders({ respectSchedule: true });
        return Response.json({ success: true, ...result });
      },
    },
  },
});
