export const PRIVATE_KEY_ERROR = "Enter a complete, unencrypted RSA private key in PEM format, including its BEGIN PRIVATE KEY and END PRIVATE KEY lines. Public keys and API tokens are not accepted.";

/** Safe to use in the browser: never include entered values in errors. */
export function normalizePrivateKey(value: string): string | null {
  const trimmed = value.replace(/\\r\\n|\\n/g, "\n").trim();
  if (!trimmed) return "";
  const match = trimmed.match(/^-----BEGIN (RSA )?PRIVATE KEY-----\s*([A-Za-z0-9+/=\s]+)\s*-----END (RSA )?PRIVATE KEY-----$/);
  if (!match || match[1] !== match[3] || !match[2]) return null;
  const body = match[2].replace(/\s/g, "");
  if (!body || body.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(body)) return null;
  const lines = body.match(/.{1,64}/g);
  if (!lines) return null;
  const label = `${match[1] ?? ""}PRIVATE KEY`;
  return `-----BEGIN ${label}-----\n${lines.join("\n")}\n-----END ${label}-----`;
}