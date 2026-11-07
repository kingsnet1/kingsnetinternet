import { createFileRoute } from "@tanstack/react-router";

/**
 * JuniPay callback. The payload is never trusted: we only read our own reference
 * and then confirm the status directly with JuniPay before fulfilling.
 */
async function handle(request: Request) {
  const url = new URL(request.url);
  let reference = url.searchParams.get("ref") ?? "";
  if (!reference && request.method === "POST") {
    try {
      const body = (await request.json()) as Record<string, unknown>;
      reference = String(body["foreignID"] ?? body["foreign_id"] ?? "");
    } catch {
      /* ignore */
    }
  }
  reference = reference.replace(/[^A-Z0-9]/gi, "").slice(0, 40);
  if (!reference) return new Response("Missing reference", { status: 400 });
  const { settleOrder } = await import("@/lib/payments.server");
  await settleOrder(reference.toUpperCase());
  return new Response("ok");
}

export const Route = createFileRoute("/api/public/payments/junipay")({
  server: { handlers: { POST: ({ request }) => handle(request), GET: ({ request }) => handle(request) } },
});
