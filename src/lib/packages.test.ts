import { describe, expect, it } from "vitest";
import { formatPrice, packageDays, packageExpiry, shouldRemind } from "./packages";

const start = new Date("2026-11-07T09:00:00Z");

describe("package expiry", () => {
  it("3 hours expires 3 hours later", () => {
    expect(packageExpiry(start, 180).toISOString()).toBe("2026-11-07T12:00:00.000Z");
    expect(packageDays(180)).toBe(0);
  });
  it("1 week expires 7 days later", () => {
    expect(packageExpiry(start, 10080).toISOString()).toBe("2026-11-14T09:00:00.000Z");
  });
  it("28 days is stored as 28 days", () => {
    expect(packageDays(40320)).toBe(28);
  });
});

describe("prices", () => {
  it("formats pesewas as cedis", () => {
    expect(formatPrice(200)).toBe("GH₵2");
    expect(formatPrice(5000)).toBe("GH₵50");
    expect(formatPrice(250)).toBe("GH₵2.50");
  });
});

describe("reminders", () => {
  it("skips a 1-day reminder on a 1-day package", () => {
    expect(shouldRemind(1, 1)).toBe(false);
  });
  it("sends 3-day reminder on 28-day package", () => {
    expect(shouldRemind(28, 3)).toBe(true);
  });
});
