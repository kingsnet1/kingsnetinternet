import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { normalizePrivateKey } from "./payment-key";
import { validatePrivateKey } from "./payment-key.server";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();

describe("payment settings private-key validation", () => {
  it("accepts a complete usable RSA PKCS8 private key", () => {
    expect(validatePrivateKey(pem)).toBe(pem.trim());
  });
  it("accepts an RSA PKCS1 key", () => {
    const rsaPem = privateKey.export({ type: "pkcs1", format: "pem" }).toString();
    expect(validatePrivateKey(rsaPem)).toBe(rsaPem.trim());
  });
  it("restores escaped and flattened PEM newlines", () => {
    expect(validatePrivateKey(pem.replace(/\n/g, "\\n"))).toBe(pem.trim());
    expect(validatePrivateKey(pem.replace(/\n/g, ""))).toBe(pem.trim());
  });
  it("rejects tokens and missing key boundaries", () => {
    expect(normalizePrivateKey("invalid-api-token")).toBeNull();
    expect(validatePrivateKey(pem.replace("-----END PRIVATE KEY-----", ""))).toBeNull();
  });
  it("rejects a PEM-shaped value that cannot be decoded", () => {
    expect(validatePrivateKey("-----BEGIN PRIVATE KEY-----\nYWJjZA==\n-----END PRIVATE KEY-----")).toBeNull();
  });
  it("rejects public keys", () => {
    expect(validatePrivateKey(publicKey.export({ type: "spki", format: "pem" }).toString())).toBeNull();
  });
  it("rejects non-RSA private keys", () => {
    const { privateKey: ec } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
    expect(validatePrivateKey(ec.export({ type: "pkcs8", format: "pem" }).toString())).toBeNull();
  });
  it("preserves the existing ability to clear an optional key", () => {
    expect(validatePrivateKey("  ")).toBe("");
  });
});