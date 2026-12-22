export const CAPTIVE_PORTAL_URL = "http://a.com";

// Keep navigation after a successful copy, so customers never lose their code.
export async function copyVoucherAndRedirect(
  code: string,
  writeText: (code: string) => Promise<void>,
  navigate: (url: string) => void,
) {
  await writeText(code);
  navigate(CAPTIVE_PORTAL_URL);
}