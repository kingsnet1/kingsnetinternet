import { describe, expect, it } from "vitest";
import { withFee } from "./packages";
describe("transaction fee", () => {
  it("adds 10% to GH₵50", () => expect(withFee(5000, 10)).toBe(5500));
  it("adds nothing at 0%", () => expect(withFee(200, 0)).toBe(200));
  it("rounds to the pesewa", () => expect(withFee(250, 10)).toBe(275));
});
