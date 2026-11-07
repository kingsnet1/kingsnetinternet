import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/payments/paystack")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = await request.text();
        const { readPaymentSettings, verifyPaystackSignature, settleOrder } = await import(
          "@/lib/payments.server"
        );
        const settings = await readPaymentSettings();
        if (
          !settings.paystack_secret_key ||
          !verifyPaystackSignature(body, request.headers.get("x-paystack-signature"), settings.paystack_secret_key)
        ) {
          return new Response("Invalid signature", { status: 401 });
        }
        let reference = "";
        try {
          const evt = JSON.parse(body) as { event?: string; data?: { reference?: string } };
          reference = String(evt.data?.reference ?? "").slice(0, 40);
        } catch {
          return new Response("Bad payload", { status: 400 });
        }
        // settleOrder re-verifies with Paystack before fulfilling.
        if (reference) await settleOrder(reference);
        return new Response("ok");
      },
    },
  },
});
