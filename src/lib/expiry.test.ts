import { describe, expect, test } from "bun:test";
import { expiryAt } from "./expiry";

describe("expiryAt", () => {
  test("converts amount and unit into a Unix timestamp in seconds", () => {
    const nowMs = 1_000_000;
    expect(expiryAt(30, "seconds", nowMs)).toBe(1030);
    expect(expiryAt(2, "minutes", nowMs)).toBe(1120);
    expect(expiryAt(1, "hours", nowMs)).toBe(4600);
    expect(expiryAt(3, "days", nowMs)).toBe(1000 + 3 * 86400);
  });

  test("rejects zero, fractional, and over-long expiries", () => {
    const nowMs = 1_000_000;
    expect(() => expiryAt(0, "minutes", nowMs)).toThrow();
    expect(() => expiryAt(1.5, "hours", nowMs)).toThrow();
    expect(() => expiryAt(366, "days", nowMs)).toThrow();
    expect(() => expiryAt(Number.NaN, "days", nowMs)).toThrow();
  });
});
