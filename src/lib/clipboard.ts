export type ClipboardAdapter = {
  writeText: (text: string) => Promise<void>;
  writeImage?: (blob: Blob) => Promise<void>;
};

const nativeAdapter: ClipboardAdapter = {
  async writeText(text: string): Promise<void> {
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
      throw new Error("Clipboard is unavailable.");
    }
    await navigator.clipboard.writeText(text);
  },
  async writeImage(blob: Blob): Promise<void> {
    if (
      typeof navigator === "undefined" ||
      !navigator.clipboard?.write ||
      typeof ClipboardItem === "undefined"
    ) {
      throw new Error("Image clipboard is unavailable.");
    }
    await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
  },
};

let adapter: ClipboardAdapter = nativeAdapter;

export function setClipboardAdapter(next: ClipboardAdapter | null): void {
  adapter = next ?? nativeAdapter;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await adapter.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export async function copyImage(blob: Blob): Promise<boolean> {
  try {
    if (!adapter.writeImage) {
      return false;
    }
    await adapter.writeImage(blob);
    return true;
  } catch {
    return false;
  }
}
