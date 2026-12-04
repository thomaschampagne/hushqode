import { afterEach, describe, expect, test } from "bun:test";
import { copyText, setClipboardAdapter } from "./clipboard";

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
});
