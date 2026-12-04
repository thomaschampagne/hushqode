export type QrReader = (image: ImageData) => Promise<readonly { text: string }[]>;

export type QrDecoder = (image: ImageData) => Promise<string | null>;

export function createQrDecoder(read: QrReader): QrDecoder {
  return async (image: ImageData): Promise<string | null> => {
    try {
      const results = await read(image);
      for (const result of results) {
        if (typeof result.text === "string" && result.text.length > 0) {
          return result.text;
        }
      }
      return null;
    } catch {
      return null;
    }
  };
}
