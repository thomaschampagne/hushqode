import { PayloadError } from "./crypto/payload";

export const EXPIRY_UNITS = {
  seconds: 1,
  minutes: 60,
  hours: 3600,
  days: 86400,
} as const;

export type ExpiryUnit = keyof typeof EXPIRY_UNITS;

export const MAX_EXPIRY_SECONDS = 365 * 86400;

export function expiryAt(amount: number, unit: ExpiryUnit, nowMs: number): number {
  if (!Number.isSafeInteger(amount) || amount < 1) {
    throw new PayloadError("Enter a whole number of at least 1.");
  }
  const seconds = amount * EXPIRY_UNITS[unit];
  if (seconds > MAX_EXPIRY_SECONDS) {
    throw new PayloadError("The longest expiry is 365 days.");
  }
  return Math.floor(nowMs / 1000) + seconds;
}
