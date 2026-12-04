import { describe, expect, test } from "bun:test";
import { base64UrlDecode, base64UrlEncode, utf8ByteLength } from "./format";

describe("byte and base64url helpers", () => {
  test("counts UTF-8 bytes", () => {
    expect(utf8ByteLength("abc")).toBe(3);
    expect(utf8ByteLength("é")).toBe(2);
    expect(utf8ByteLength("🔐")).toBe(4);
  });

  test("round trips bytes without padding", () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 251, 252, 253, 254, 255]);
    const encoded = base64UrlEncode(bytes);
    expect(encoded).not.toContain("=");
    expect(encoded).not.toContain("+");
    expect(encoded).not.toContain("/");
    expect([...base64UrlDecode(encoded)]).toEqual([...bytes]);
  });

  test("rejects malformed base64url", () => {
    expect(() => base64UrlDecode("abc$")).toThrow();
    expect(() => base64UrlDecode("a")).toThrow();
  });
});
