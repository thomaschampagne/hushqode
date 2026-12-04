import { base64UrlDecode, base64UrlEncode, utf8ByteLength } from "../format";

export const PLAIN_PREFIX = "HQ1P.";
export const ENCRYPTED_PREFIX = "HQ1E.";
export const AAD = "HQ1E";
export const SALT_BYTES = 16;
export const IV_BYTES = 12;
export const EXPIRY_BYTES = 8;
export const TAG_BYTES = 16;
export const MAX_SECRET_BYTES = 512;
export const MIN_PASSPHRASE_CHARS = 8;
export const MAX_PAYLOAD_CHARS = 4096;
export const ENCRYPTED_HEADER_BYTES = SALT_BYTES + IV_BYTES + EXPIRY_BYTES;

export class PayloadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PayloadError";
  }
}

export type ParsedPayload =
  | { kind: "plain"; secret: string }
  | {
      kind: "encrypted";
      salt: Uint8Array;
      iv: Uint8Array;
      expiresAt: number;
      ciphertext: Uint8Array;
    };

const decoder = new TextDecoder("utf-8", { fatal: true });

export function assertSecret(secret: string): void {
  const bytes = utf8ByteLength(secret);
  if (bytes === 0) {
    throw new PayloadError("Enter a secret to send.");
  }
  if (bytes > MAX_SECRET_BYTES) {
    throw new PayloadError(`Secret is ${bytes} bytes. The limit is ${MAX_SECRET_BYTES} bytes.`);
  }
}

export function assertPassphrase(passphrase: string): void {
  if (passphrase.length < MIN_PASSPHRASE_CHARS) {
    throw new PayloadError(`Passphrase must be at least ${MIN_PASSPHRASE_CHARS} characters.`);
  }
}

export function createPlainPayload(secret: string): string {
  assertSecret(secret);
  return PLAIN_PREFIX + base64UrlEncode(new TextEncoder().encode(secret));
}

export function parseTransferPayload(text: string): ParsedPayload {
  if (typeof text !== "string" || text.length === 0 || text.length > MAX_PAYLOAD_CHARS) {
    throw new PayloadError("Not a valid Hushqode payload.");
  }

  if (text.startsWith(PLAIN_PREFIX)) {
    const bytes = decodePart(text.slice(PLAIN_PREFIX.length));
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_SECRET_BYTES) {
      throw new PayloadError("Not a valid Hushqode payload.");
    }
    try {
      return { kind: "plain", secret: decoder.decode(bytes) };
    } catch {
      throw new PayloadError("Not a valid Hushqode payload.");
    }
  }

  if (text.startsWith(ENCRYPTED_PREFIX)) {
    const bytes = decodePart(text.slice(ENCRYPTED_PREFIX.length));
    if (bytes.byteLength < ENCRYPTED_HEADER_BYTES + TAG_BYTES) {
      throw new PayloadError("Not a valid Hushqode payload.");
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const expiresAt = Number(view.getBigUint64(SALT_BYTES + IV_BYTES));
    return {
      kind: "encrypted",
      salt: bytes.slice(0, SALT_BYTES),
      iv: bytes.slice(SALT_BYTES, SALT_BYTES + IV_BYTES),
      expiresAt,
      ciphertext: bytes.slice(ENCRYPTED_HEADER_BYTES),
    };
  }

  throw new PayloadError("Not a valid Hushqode payload.");
}

export function isTransferPayload(text: string): boolean {
  try {
    parseTransferPayload(text);
    return true;
  } catch {
    return false;
  }
}

function decodePart(value: string): Uint8Array {
  try {
    return base64UrlDecode(value);
  } catch {
    throw new PayloadError("Not a valid Hushqode payload.");
  }
}
