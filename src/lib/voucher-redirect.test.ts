import { describe, expect, it, vi } from "vitest";
import { copyVoucherAndRedirect } from "./voucher-redirect";

describe("paid voucher captive portal", () => {
  it("copies the voucher before opening a.com without sending the code in the URL", async () => {
    const actions: string[] = [];
    await copyVoucherAndRedirect("TEST-CODE", async (code) => {
      actions.push(`copy:${code}`);
    }, (url) => { actions.push(`open:${url}`); });
    expect(actions).toEqual(["copy:TEST-CODE", "open:http://a.com"]);
  });

  it("stays on the voucher page when copying fails", async () => {
    const navigate = vi.fn();
    await expect(copyVoucherAndRedirect("TEST-CODE", async () => {
      throw new Error("Clipboard denied");
    }, navigate)).rejects.toThrow("Clipboard denied");
    expect(navigate).not.toHaveBeenCalled();
  });
});