export type ClipboardAdapter = {
  writeText: (text: string) => Promise<void>;
};

const nativeAdapter: ClipboardAdapter = {
  async writeText(text: string): Promise<void> {
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
      throw new Error("Clipboard is unavailable.");
    }
    await navigator.clipboard.writeText(text);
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
