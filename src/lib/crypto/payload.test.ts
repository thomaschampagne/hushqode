import { describe, expect, test } from "bun:test";
import {
  MAX_SECRET_BYTES,
  PayloadError,
  createPlainPayload,
  isTransferPayload,
  parseTransferPayload,
} from "./payload";

describe("transfer payloads", () => {
  test("round trips plain UTF-8 secrets", () => {
    const payload = createPlainPayload("héllo 🔐");
    expect(payload.startsWith("HQ1P.")).toBe(true);
    expect(parseTransferPayload(payload)).toEqual({ kind: "plain", secret: "héllo 🔐" });
  });

  test("rejects unknown prefixes and malformed base64url", () => {
    expect(() => parseTransferPayload("hello")).toThrow(PayloadError);
    expect(() => parseTransferPayload("HQ1P.abc$")).toThrow(PayloadError);
    expect(() => parseTransferPayload("HQ1E.")).toThrow(PayloadError);
    expect(isTransferPayload("hello")).toBe(false);
  });

  test("rejects over-limit secrets and empty secrets", () => {
    expect(() => createPlainPayload("")).toThrow(PayloadError);
    expect(() => createPlainPayload("a".repeat(MAX_SECRET_BYTES + 1))).toThrow(PayloadError);
    expect(() => createPlainPayload("🔐".repeat(MAX_SECRET_BYTES / 4 + 1))).toThrow(PayloadError);
  });

  test("rejects plain payloads that decode above the limit", () => {
    const oversized = "a".repeat(MAX_SECRET_BYTES + 1);
    const encoded = btoa(oversized).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
    expect(() => parseTransferPayload(`HQ1P.${encoded}`)).toThrow(PayloadError);
  });

  test("rejects invalid UTF-8 in plain payloads", () => {
    expect(() => parseTransferPayload("HQ1P.//8")).toThrow(PayloadError);
  });

  test("parses encrypted envelopes without decrypting", () => {
    const bytes = new Uint8Array(16 + 12 + 8 + 16);
    const encoded = btoa(String.fromCharCode(...bytes))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replace(/=+$/u, "");
    const parsed = parseTransferPayload(`HQ1E.${encoded}`);
    expect(parsed.kind).toBe("encrypted");
    if (parsed.kind === "encrypted") {
      expect(parsed.salt.byteLength).toBe(16);
      expect(parsed.iv.byteLength).toBe(12);
      expect(parsed.expiresAt).toBe(0);
      expect(parsed.ciphertext.byteLength).toBe(16);
    }
  });

  test("rejects encrypted envelopes that are too short", () => {
    const encoded = btoa(String.fromCharCode(...new Uint8Array(20)))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replace(/=+$/u, "");
    expect(() => parseTransferPayload(`HQ1E.${encoded}`)).toThrow(PayloadError);
  });
});
