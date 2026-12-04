import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { flush } from "solid-js";
import { render } from "@solidjs/web";
import { GeneratorView } from "./GeneratorView";

const paints: Array<{ x: number; y: number; width: number; height: number }> = [];

const originalGetContextDescriptor = Object.getOwnPropertyDescriptor(
  HTMLCanvasElement.prototype,
  "getContext",
);

beforeEach(() => {
  paints.length = 0;
  HTMLCanvasElement.prototype.getContext = function getContext() {
    return {
      fillStyle: "",
      fillRect: (x: number, y: number, width: number, height: number) => {
        paints.push({ x, y, width, height });
      },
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
  const dispose = render(() => <GeneratorView />, root);
  return { root, dispose };
}

function inputText(root: HTMLElement, value: string): void {
  const textarea = root.querySelector("textarea");
  if (!(textarea instanceof HTMLTextAreaElement)) {
    throw new Error("Generator textarea not found.");
  }
  textarea.value = value;
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
  flush();
}

describe("GeneratorView", () => {
  test("renders a QR canvas and capacity feedback for text", () => {
    const { root, dispose } = mount();
    expect(root.querySelector("canvas")).toBeNull();

    inputText(root, "https://example.com");

    expect(root.querySelector("canvas")).not.toBeNull();
    expect(root.textContent).toContain("19 bytes");
    expect(paints.length).toBeGreaterThan(0);
    dispose();
    root.remove();
  });

  test("shows a friendly error instead of a broken QR", () => {
    const { root, dispose } = mount();
    inputText(root, "A".repeat(3000));
    expect(root.querySelector("canvas")).toBeNull();
    expect(root.textContent).toContain("too long");
    dispose();
    root.remove();
  });

  test("clear empties the text and removes the QR", () => {
    const { root, dispose } = mount();
    inputText(root, "hello");
    const clear = [...root.querySelectorAll("button")].find(
      (button) => button.textContent?.trim() === "Clear",
    );
    clear?.click();
    flush();
    expect(root.querySelector("textarea")?.value).toBe("");
    expect(root.querySelector("canvas")).toBeNull();
    dispose();
    root.remove();
  });
});
