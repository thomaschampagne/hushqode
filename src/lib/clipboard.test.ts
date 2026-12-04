import { afterEach, describe, expect, test } from "bun:test";
import { copyImage, copyText, setClipboardAdapter } from "./clipboard";

afterEach(() => {
  setClipboardAdapter(null);
});

describe("clipboard adapter", () => {
  test("copies through the injected adapter", async () => {
    let copied = "";
    setClipboardAdapter({
      writeText: (text) => {
        copied = text;
        return Promise.resolve();
      },
    });
    expect(await copyText("secret")).toBe(true);
    expect(copied).toBe("secret");
  });

  test("reports failure without throwing", async () => {
    setClipboardAdapter({
      writeText: () => Promise.reject(new Error("denied")),
    });
    expect(await copyText("secret")).toBe(false);
  });

  test("copies PNG blobs when the adapter supports images", async () => {
    const copied: Blob[] = [];
    setClipboardAdapter({
      writeText: () => Promise.resolve(),
      writeImage: (blob) => {
        copied.push(blob);
        return Promise.resolve();
      },
    });
    const blob = new Blob(["png"], { type: "image/png" });
    expect(await copyImage(blob)).toBe(true);
    expect(copied).toEqual([blob]);
  });

  test("reports unsupported image copy without throwing", async () => {
    setClipboardAdapter({ writeText: () => Promise.resolve() });
    expect(await copyImage(new Blob(["png"], { type: "image/png" }))).toBe(false);
  });
});
