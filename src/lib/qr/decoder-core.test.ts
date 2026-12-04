import { describe, expect, test } from "bun:test";
import { createQrDecoder } from "./decoder-core";

const image = {} as ImageData;

describe("QR decoder adapter", () => {
  test("returns the first decoded text", async () => {
    const decode = createQrDecoder(() => Promise.resolve([{ text: "" }, { text: "HQ1P.c2VjcmV0" }]));
    expect(await decode(image)).toBe("HQ1P.c2VjcmV0");
  });

  test("returns null for no result and for reader errors", async () => {
    expect(await createQrDecoder(() => Promise.resolve([]))(image)).toBeNull();
    expect(await createQrDecoder(() => Promise.reject(new Error("no code")))(image)).toBeNull();
  });
});
