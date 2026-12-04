import type { JSX } from "@solidjs/web";
import { Show, createMemo, createSignal, onSettled } from "solid-js";
import { decodeQrImage } from "../lib/qr/decoder";

export type ImageImportAdapters = {
  readImage: (blob: Blob) => Promise<ImageData>;
  decode: (image: ImageData) => Promise<string | null>;
};

export type ImageImportProps = {
  adapters?: ImageImportAdapters;
  onDecoded: (text: string) => void;
};

async function readImageData(blob: Blob): Promise<ImageData> {
  const bitmap = await createImageBitmap(blob);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) {
      throw new Error("Canvas is unavailable.");
    }
    context.drawImage(bitmap, 0, 0);
    return context.getImageData(0, 0, bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
}

const defaultAdapters: ImageImportAdapters = {
  readImage: readImageData,
  decode: decodeQrImage,
};

export function ImageImport(props: ImageImportProps): JSX.Element {
  const adapters = createMemo(() => props.adapters ?? defaultAdapters);
  let disposed = false;

  const [error, setError] = createSignal<string | null>(null);
  const [busy, setBusy] = createSignal(false);

  const decodeBlob = async (blob: Blob): Promise<void> => {
    if (!blob.type.startsWith("image/")) {
      setError("Choose an image file (PNG, JPEG, or WebP).");
      return;
    }
    setBusy(true);
    setError(null);
    let image: ImageData;
    try {
      image = await adapters().readImage(blob);
    } catch {
      if (!disposed) {
        setError("This image could not be read. Try another file.");
        setBusy(false);
      }
      return;
    }
    const text = await adapters().decode(image);
    if (disposed) {
      return;
    }
    setBusy(false);
    if (text) {
      props.onDecoded(text);
      return;
    }
    setError("No QR code found in this image. Try a sharper or closer photo.");
  };

  onSettled(() => {
    const onPaste = (event: ClipboardEvent): void => {
      const file = Array.from(event.clipboardData?.files ?? []).find((item) =>
        item.type.startsWith("image/"),
      );
      if (!file) {
        return;
      }
      event.preventDefault();
      void decodeBlob(file);
    };
    document.addEventListener("paste", onPaste);
    return () => {
      disposed = true;
      document.removeEventListener("paste", onPaste);
    };
  });

  return (
    <div class="image-import">
      <label class="field" for="receive-file">
        <span class="field__label">Upload or paste a QR image</span>
        <input
          id="receive-file"
          class="input"
          type="file"
          accept="image/*"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) {
              void decodeBlob(file);
            }
          }}
        />
      </label>
      <p class="meta">Paste an image with Ctrl+V (⌘V on Mac), or choose a file. Decoding stays on this device.</p>
      <Show when={busy()}>
        <p class="meta" role="status">
          Reading image…
        </p>
      </Show>
      <Show when={error()}>
        <p class="error" role="alert">
          {error()}
        </p>
      </Show>
    </div>
  );
}
