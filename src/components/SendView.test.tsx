import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { flush } from "solid-js";
import { render } from "@solidjs/web";
import { SendView } from "./SendView";

const originalGetContextDescriptor = Object.getOwnPropertyDescriptor(
  HTMLCanvasElement.prototype,
  "getContext",
);

beforeEach(() => {
  HTMLCanvasElement.prototype.getContext = function getContext() {
    return {
      fillStyle: "",
      fillRect: () => undefined,
    } as unknown as CanvasRenderingContext2D;
  } as unknown as typeof HTMLCanvasElement.prototype.getContext;
});

afterEach(() => {
  if (originalGetContextDescriptor) {
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", originalGetContextDescriptor);
  }
});

function mount(): { root: HTMLDivElement; dispose: () => void } {
  const root = document.createElement("div");
  document.body.append(root);
  const dispose = render(() => <SendView />, root);
  return { root, dispose };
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

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("SendView", () => {
  test("renders a plain QR for a secret", () => {
    const { root, dispose } = mount();
    expect(root.querySelector("canvas")).toBeNull();

    setInput(root, "send-secret", "hello");

    expect(root.querySelector("canvas")).not.toBeNull();
    expect(root.textContent).toContain("Plain");
    expect(root.textContent).toContain("507 bytes remaining");
    dispose();
    root.remove();
  });

  test("rejects secrets over the byte limit", () => {
    const { root, dispose } = mount();
    setInput(root, "send-secret", "é".repeat(300));
    expect(root.querySelector("canvas")).toBeNull();
    expect(root.textContent).toContain("512-byte limit");
    dispose();
    root.remove();
  });

  test("requires at least eight passphrase characters", () => {
    const { root, dispose } = mount();
    setInput(root, "send-secret", "hello");
    setInput(root, "send-passphrase", "short");
    expect(root.querySelector("canvas")).toBeNull();
    expect(root.textContent).toContain("at least 8 characters");
    dispose();
    root.remove();
  });

  test("renders an encrypted QR once the passphrase is long enough", async () => {
    const { root, dispose } = mount();
    setInput(root, "send-secret", "hello");
    setInput(root, "send-passphrase", "long-enough");
    await wait(700);
    flush();
    expect(root.querySelector("canvas")).not.toBeNull();
    expect(root.textContent).toContain("Encrypted");
    dispose();
    root.remove();
  });

  test("offers expiry only once a passphrase is set", () => {
    const { root, dispose } = mount();
    flush();
    const toggle = root.querySelector("#send-expiry");
    expect(toggle).not.toBeNull();
    expect((toggle as HTMLInputElement).disabled).toBe(true);

    setInput(root, "send-passphrase", "long-enough");
    expect((root.querySelector("#send-expiry") as HTMLInputElement).disabled).toBe(false);
    dispose();
    root.remove();
  });

  test("validates the expiry amount", () => {
    const { root, dispose } = mount();
    setInput(root, "send-secret", "hello");
    setInput(root, "send-passphrase", "long-enough");
    const toggle = root.querySelector("#send-expiry") as HTMLInputElement;
    toggle.checked = true;
    toggle.dispatchEvent(new Event("change", { bubbles: true }));
    flush();
    setInput(root, "send-expiry-amount", "0");
    expect(root.textContent).toContain("at least 1");
    dispose();
    root.remove();
  });

  test("reveals the secret on request and clears everything", () => {
    const { root, dispose } = mount();
    setInput(root, "send-secret", "hello");
    const reveal = root.querySelector("#send-reveal");
    expect(reveal).not.toBeNull();
    reveal?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    flush();
    expect((root.querySelector("#send-secret") as HTMLInputElement).type).toBe("text");

    const clear = [...root.querySelectorAll("button")].find(
      (button) => button.textContent?.trim() === "Wipe now",
    );
    clear?.click();
    flush();
    expect((root.querySelector("#send-secret") as HTMLInputElement).value).toBe("");
    expect(root.querySelector("canvas")).toBeNull();
    dispose();
    root.remove();
  });
});
