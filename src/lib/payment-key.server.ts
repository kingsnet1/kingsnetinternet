import { createPrivateKey } from "node:crypto";
import { normalizePrivateKey } from "./payment-key";

/** Reject unusable keys before any settings write; never return crypto errors. */
export function validatePrivateKey(value: string): string | null {
  const normalized = normalizePrivateKey(value);
  if (normalized === null || normalized === "") return normalized;
  try {
    const key = createPrivateKey(normalized);
    return key.asymmetricKeyType === "rsa" ? normalized : null;
  } catch {
    return null;
  }
}