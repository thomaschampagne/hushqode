import { afterEach, describe, expect, test } from "bun:test";
import { flush } from "solid-js";
import { render } from "@solidjs/web";
import { setClipboardAdapter } from "../lib/clipboard";
import { createPlainPayload } from "../lib/crypto/payload";
import { encryptSecret } from "../lib/crypto/secret";
import { ReceivedPayload } from "./ReceivedPayload";

function mount(text: string): { root: HTMLDivElement; dispose: () => void; scanAgain: () => void } {
  let rescanned = 0;
  const root = document.createElement("div");
  document.body.append(root);
  const dispose = render(
    () => <ReceivedPayload text={text} onScanAgain={() => (rescanned += 1)} />,
    root,
  );
  return { root, dispose, scanAgain: () => (rescanned += 1) };
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function setInput(root: HTMLElement, id: string, value: string): void {
  const input = root.querySelector(`#${id}`);
  if (!(input instanceof HTMLInputElement)) {
    throw new Error(`Input ${id} not found.`);
  }
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  flush();
}

afterEach(() => {
  setClipboardAdapter(null);
});

describe("ReceivedPayload", () => {
  test("masks a plain secret until reveal, then copies it", async () => {
    const secret = "correct horse battery staple";
    const { root, dispose } = mount(createPlainPayload(secret));
    flush();
    expect(root.textContent).toContain("Plain secret");
    expect(root.textContent).not.toContain(secret);

    root.querySelector("#receive-reveal")?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    flush();
    expect(root.textContent).toContain(secret);

    let copied = "";
    setClipboardAdapter({
      writeText: (text) => {
        copied = text;
        return Promise.resolve();
      },
    });
    const copy = [...root.querySelectorAll("button")].find(
      (button) => button.textContent?.trim() === "Copy",
    );
    copy?.click();
    await wait(0);
    flush();
    expect(copied).toBe(secret);
    expect(root.textContent).toContain("Copied");
    dispose();
    root.remove();
  });

  test("decrypts an encrypted payload with the right passphrase", async () => {
    const payload = await encryptSecret("top secret", "passphrase");
    const { root, dispose } = mount(payload);
    flush();
    expect(root.textContent).toContain("Encrypted secret");
    expect(root.textContent).not.toContain("top secret");

    setInput(root, "receive-passphrase", "wrong-pass");
    const decrypt = [...root.querySelectorAll("button")].find(
      (button) => button.textContent?.trim() === "Decrypt",
    );
    decrypt?.click();
    await wait(700);
    flush();
    expect(root.textContent).toContain("Unable to decrypt");

    setInput(root, "receive-passphrase", "passphrase");
    decrypt?.click();
    await wait(700);
    flush();
    expect(root.textContent).not.toContain("Unable to decrypt");
    root.querySelector("#receive-reveal")?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    flush();
    expect(root.textContent).toContain("top secret");
    dispose();
    root.remove();
  });

  test("refuses an expired encrypted code and shows the expiry", async () => {
    const expiresAt = Math.floor(Date.now() / 1000) - 10;
    const payload = await encryptSecret("top secret", "passphrase", expiresAt);
    const { root, dispose } = mount(payload);
    flush();
    expect(root.textContent).toContain("Expired");

    setInput(root, "receive-passphrase", "passphrase");
    const decrypt = [...root.querySelectorAll("button")].find(
      (button) => button.textContent?.trim() === "Decrypt",
    );
    decrypt?.click();
    await wait(700);
    flush();
    expect(root.textContent).toContain("has expired");
    expect(root.textContent).not.toContain("top secret");
    dispose();
    root.remove();
  });

  test("shows non-Hushqode scans as plain text with copy", () => {
    const text = "https://example.com/not-a-secret";
    const { root, dispose } = mount(text);
    flush();
    expect(root.textContent).toContain(text);
    expect(root.textContent).toContain("Scanned text");
    expect(root.querySelector("canvas")).toBeNull();
    dispose();
    root.remove();
  });
});
