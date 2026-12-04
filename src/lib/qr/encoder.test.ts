import { describe, expect, test } from "bun:test";
import { encodeQr } from "./encoder";
import { QrCapacityError } from "./types";

describe("QR encoder", () => {
  test("encodes UTF-8 text into a square matrix", () => {
    const matrix = encodeQr("héllo 🔐", { errorCorrection: "M" });
    expect(matrix.size).toBeGreaterThanOrEqual(21);
    expect(matrix.modules).toHaveLength(matrix.size);
    expect(matrix.modules[0]).toHaveLength(matrix.size);
  });

  test("raises a capacity error instead of a broken QR", () => {
    expect(() => encodeQr("x".repeat(5000), { errorCorrection: "H" })).toThrow(QrCapacityError);
  });

  test("rejects empty input", () => {
    expect(() => encodeQr("", { errorCorrection: "L" })).toThrow(QrCapacityError);
  });

  test("accepts more data at a lower error correction level", () => {
    const low = encodeQr("x".repeat(2000), { errorCorrection: "L" });
    expect(low.size).toBeGreaterThan(0);
    expect(() => encodeQr("x".repeat(2000), { errorCorrection: "H" })).toThrow(QrCapacityError);
  });
});
