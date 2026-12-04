import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import { createQrDecoder } from "./decoder-core";

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const separator = dataUrl.indexOf(",");
  if (separator < 0 || !dataUrl.slice(0, separator).includes(";base64")) {
    throw new Error("Bundled QR decoder wasm is not base64 encoded.");
  }
  const binary = atob(dataUrl.slice(separator + 1));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

let ready: Promise<void> | null = null;

export function warmQrDecoder(): Promise<void> {
  ready ??= import("virtual:zxing-reader-wasm").then(({ default: wasmDataUrl }) =>
    prepareZXingModule({
      overrides: { wasmBinary: dataUrlToBytes(wasmDataUrl) },
      fireImmediately: true,
    }).then(() => undefined),
  );
  return ready;
}

const decode = createQrDecoder(async (image) => {
  await warmQrDecoder();
  return readBarcodes(image, {
    formats: ["QRCode"],
    textMode: "Plain",
    tryHarder: true,
  });
});

export async function decodeQrImage(image: ImageData): Promise<string | null> {
  return decode(image);
}
