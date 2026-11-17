import { beforeEach, describe, expect, it, vi } from "vitest";
import { sendBroadcast } from "./broadcast.server";

const { sendSms, insert, rows } = vi.hoisted(() => ({
  sendSms: vi.fn(),
  insert: vi.fn(),
  rows: [] as Record<string, unknown>[],
}));

vi.mock("./sms.server", () => ({ sendSms }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: (table: string) => table === "subscriptions"
    ? { select: async () => ({ data: rows, error: null }) }
    : { insert } },
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-07T12:00:00Z"));
  rows.splice(0, rows.length);
  for (const [index, expiry, cancelled] of [
    [0, "2026-12-05", false], [1, "2026-11-09", false],
    [2, "2026-11-01", false], [3, "2026-12-05", true],
  ] as const) {
    rows.push({ id: `subscription-${index}`, customer_id: `customer-${index}`,
      start_date: "2026-10-01", created_at: "2026-10-01T10:00:00Z",
      expiry_date: expiry, cancelled, voucher_code: `voucher-${index}`, wifi_name: "KingsNetWifi",
      customers: { name: `Customer ${index}`, phone: `024000000${index}` } });
  }
  sendSms.mockResolvedValue({ ok: true, provider: "arkesel", response: "sent" });
  insert.mockResolvedValue({ error: null });
});

describe("Broadcast recipients", () => {
  it("sends to all subscribers across active, expiring, expired and cancelled statuses", async () => {
    expect(await sendBroadcast(["active", "expiring", "expired", "cancelled"], "Hi {name}"))
      .toEqual({ sent: 4, failed: 0, recipients: 4 });
    expect(sendSms.mock.calls.map(([phone]) => phone)).toEqual([
      "233240000000", "233240000001", "233240000002", "233240000003",
    ]);
    expect(insert).toHaveBeenCalledTimes(4);
  });

  it("sends only once per subscriber even when they have multiple subscriptions", async () => {
    rows.push({ ...rows[0], id: "older-subscription", start_date: "2026-09-01", expiry_date: "2026-09-29" });
    expect((await sendBroadcast(["active", "expiring", "expired", "cancelled"], "Hi {name}")).recipients).toBe(4);
    expect(sendSms).toHaveBeenCalledTimes(4);
  });

  it("preserves category-only broadcasts", async () => {
    expect((await sendBroadcast(["expired"], "Hi {name}")).recipients).toBe(1);
    expect(sendSms).toHaveBeenCalledWith("233240000002", "Hi Customer 2");
  });
});