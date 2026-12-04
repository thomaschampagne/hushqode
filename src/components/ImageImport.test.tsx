import { afterEach, describe, expect, test } from "bun:test";
import { flush } from "solid-js";
import { render } from "@solidjs/web";
import { ImageImport, type ImageImportAdapters } from "./ImageImport";

const pixels = { width: 1, height: 1, data: new Uint8ClampedArray(4) } as unknown as ImageData;

function mount(overrides: Partial<ImageImportAdapters> = {}): {
  root: HTMLDivElement;
  dispose: () => void;
  decoded: string[];
} {
  const decoded: string[] = [];
  const adapters: ImageImportAdapters = {
    readImage: () => Promise.resolve(pixels),
    decode: () => Promise.resolve("HQ1P.c2VjcmV0"),
    ...overrides,
  };
  const root = document.createElement("div");
  document.body.append(root);
  const dispose = render(
    () => <ImageImport adapters={adapters} onDecoded={(text) => decoded.push(text)} />,
    root,
  );
  return { root, dispose, decoded };
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function chooseFile(root: HTMLElement, file: File): void {
  const input = root.querySelector("#receive-file");
  if (!(input instanceof HTMLInputElement)) {
    throw new Error("File input not found.");
  }
  Object.defineProperty(input, "files", { configurable: true, value: [file] });
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

function pasteFile(file: File): void {
  const event = new Event("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", {
    value: { files: [file], items: [] },
  });
  document.dispatchEvent(event);
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("ImageImport", () => {
  test("decodes a chosen image file", async () => {
    const harness = mount();
    flush();
    chooseFile(harness.root, new File(["png"], "code.png", { type: "image/png" }));
    await wait(0);
    flush();
    expect(harness.decoded).toEqual(["HQ1P.c2VjcmV0"]);
    harness.dispose();
  });

  test("decodes an image pasted from the clipboard", async () => {
    const harness = mount();
    flush();
    pasteFile(new File(["png"], "paste.png", { type: "image/png" }));
    await wait(0);
    flush();
    expect(harness.decoded).toEqual(["HQ1P.c2VjcmV0"]);
    harness.dispose();
  });

  test("reports when the image has no QR code", async () => {
    const harness = mount({ decode: () => Promise.resolve(null) });
    flush();
    chooseFile(harness.root, new File(["png"], "photo.png", { type: "image/png" }));
    await wait(0);
    flush();
    expect(harness.decoded).toEqual([]);
    expect(harness.root.textContent).toContain("No QR code found");
    harness.dispose();
  });

  test("rejects non-image files without decoding", async () => {
    let calls = 0;
    const harness = mount({
      decode: () => {
        calls += 1;
        return Promise.resolve("x");
      },
    });
    flush();
    chooseFile(harness.root, new File(["text"], "notes.txt", { type: "text/plain" }));
    await wait(0);
    flush();
    expect(calls).toBe(0);
    expect(harness.root.textContent).toContain("Choose an image");
    harness.dispose();
  });

  test("reports unreadable images without throwing", async () => {
    const harness = mount({ readImage: () => Promise.reject(new Error("broken")) });
    flush();
    chooseFile(harness.root, new File(["png"], "bad.png", { type: "image/png" }));
    await wait(0);
    flush();
    expect(harness.decoded).toEqual([]);
    expect(harness.root.textContent).toContain("could not be read");
    harness.dispose();
  });
});
