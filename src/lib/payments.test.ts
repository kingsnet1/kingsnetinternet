import { generateKeyPairSync, createVerify } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { activeGateway, junipayHeaders, startCheckout, verifyWithGateway, type PaymentSettings } from "./payments.server";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const settings: PaymentSettings = {
  paystack_enabled: false, paystack_secret_key: null,
  junipay_enabled: true, junipay_client_id: "test-client",
  junipay_token: "stale-token",
  junipay_private_key: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
  wifi_name: null,
};

function assertSignedToken(headers: HeadersInit | undefined) {
  const token = new Headers(headers).get("Authorization")?.replace(/^Bearer /, "");
  expect(token).toBeDefined();
  const [header, payload, signature] = (token ?? "").split(".");
  if (!header || !payload || !signature) throw new Error("Missing JWT segments");
  expect(JSON.parse(Buffer.from(header, "base64url").toString())).toEqual({ alg: "RS256", typ: "JWT" });
  const verifier = createVerify("RSA-SHA256");
  verifier.update(`${header}.${payload}`);
  expect(verifier.verify(publicKey, Buffer.from(signature, "base64url"))).toBe(true);
  expect(new Headers(headers).get("clientid")).toBe("test-client");
}

afterEach(() => vi.unstubAllGlobals());

describe("JuniPay Direct Access authorization", () => {
  it("signs a token with the private key instead of reusing a stale token", () => {
    assertSignedToken(junipayHeaders(settings));
  });

  it("allows private-key checkout without a manually generated token", () => {
    expect(activeGateway({ ...settings, junipay_token: null })).toBe("junipay");
  });

  it("uses signed authorization to initialize the GH₵2 package", async () => {
    const fetchMock = vi.fn(async (_url, init) => {
      assertSignedToken(init.headers);
      expect(JSON.parse(init.body)).toMatchObject({ amount: 2, tot_amnt: 2, foreignID: "TEST123" });
      return new Response(JSON.stringify({ transID: "transaction-id" }));
    });
    vi.stubGlobal("fetch", fetchMock);
    expect(await startCheckout({ gateway: "junipay", settings, reference: "TEST123", amountPesewas: 200,
      phone: "0240000000", network: "mtn", description: "3 hours", callbackUrl: "https://example.com/callback" }))
      .toEqual({ kind: "prompt", gatewayRef: "transaction-id" });
  });

  it("uses signed authorization again to verify payment", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_url, init) => {
      assertSignedToken(init.headers);
      expect(JSON.parse(init.body)).toEqual({ transID: "transaction-id" });
      return new Response(JSON.stringify({ status: "success" }));
    }));
    expect(await verifyWithGateway("junipay", "TEST123", "transaction-id", settings)).toEqual({ status: "paid" });
  });
});