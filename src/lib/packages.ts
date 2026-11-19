/** Client-safe helpers for sale packages (time-based voucher bundles). */
export type Package = {
  id: string;
  name: string;
  duration_minutes: number;
  price_pesewas: number;
  active: boolean;
  sort: number;
};

export const NETWORKS = [
  { value: "mtn", label: "MTN MoMo" },
  { value: "vodafone", label: "Telecel Cash" },
  { value: "airteltigo", label: "AT Money" },
] as const;

export function formatPrice(pesewas: number): string {
  const cedis = pesewas / 100;
  return `GH₵${Number.isInteger(cedis) ? cedis : cedis.toFixed(2)}`;
}

export function formatDuration(minutes: number): string {
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
  if (minutes % 10080 === 0 && minutes !== 40320) return plural(minutes / 10080, "week");
  if (minutes % 1440 === 0) return plural(minutes / 1440, "day");
  if (minutes % 60 === 0) return plural(minutes / 60, "hour");
  return plural(minutes, "minute");
}

/** Exact expiry moment for a package bought at `from`. */
export function packageExpiry(from: Date, minutes: number): Date {
  return new Date(from.getTime() + minutes * 60_000);
}

/** Whole days stored on the subscription (hour packages count as 0). */
export function packageDays(minutes: number): number {
  return Math.floor(minutes / 1440);
}

/** A reminder N days out is only useful when the package lasts longer than N days. */
export function shouldRemind(durationDays: number, remainingDays: number): boolean {
  return remainingDays < durationDays;
}

export function newReference(): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `KW${Date.now().toString(36).toUpperCase()}${rand}`;
}

/** Total a buyer pays: package price plus the percentage transaction fee, rounded to the pesewa. */
export function withFee(pricePesewas: number, feePercent: number): number {
  return pricePesewas + Math.round((pricePesewas * Math.max(0, feePercent)) / 100);
}
