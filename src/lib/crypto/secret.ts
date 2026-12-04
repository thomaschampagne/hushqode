import { base64UrlEncode } from "../format";
import {
  AAD,
  ENCRYPTED_HEADER_BYTES,
  ENCRYPTED_PREFIX,
  EXPIRY_BYTES,
  IV_BYTES,
  PayloadError,
  SALT_BYTES,
  assertPassphrase,
  assertSecret,
  parseTransferPayload,
} from "./payload";
import { wipeBytes } from "./wipe";

const ITERATIONS = 600_000;
const KEY_BITS = 256;

const cryptoApi = (): SubtleCrypto => {
  if (typeof crypto === "undefined" || !crypto.subtle) {
    throw new PayloadError("Web Crypto is unavailable in this browser.");
  }
  return crypto.subtle;
};

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

function bufferSource(bytes: Uint8Array): BufferSource {
  return bytes as unknown as BufferSource;
}

function expiryBytes(expiresAt: number): Uint8Array {
  const bytes = new Uint8Array(EXPIRY_BYTES);
  new DataView(bytes.buffer).setBigUint64(0, BigInt(expiresAt));
  return bytes;
}

function additionalData(expiresAt: number): Uint8Array {
  return new Uint8Array([...encoder.encode(AAD), ...expiryBytes(expiresAt)]);
}

async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const material = await cryptoApi().importKey("raw", encoder.encode(passphrase), "PBKDF2", false, [
    "deriveKey",
  ]);
  return cryptoApi().deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: bufferSource(salt), iterations: ITERATIONS },
    material,
    { name: "AES-GCM", length: KEY_BITS },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptSecret(
  secret: string,
  passphrase: string,
  expiresAt = 0,
): Promise<string> {
  assertSecret(secret);
  assertPassphrase(passphrase);
  assertExpiry(expiresAt);

  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveKey(passphrase, salt);
  const encrypted = await cryptoApi().encrypt(
    {
      name: "AES-GCM",
      iv: bufferSource(iv),
      additionalData: bufferSource(additionalData(expiresAt)),
      tagLength: 128,
    },
    key,
    encoder.encode(secret),
  );

  const ciphertext = new Uint8Array(encrypted);
  const expiry = expiryBytes(expiresAt);
  const combined = new Uint8Array(ENCRYPTED_HEADER_BYTES + ciphertext.byteLength);
  combined.set(salt, 0);
  combined.set(iv, SALT_BYTES);
  combined.set(expiry, SALT_BYTES + IV_BYTES);
  combined.set(ciphertext, ENCRYPTED_HEADER_BYTES);
  const payload = ENCRYPTED_PREFIX + base64UrlEncode(combined);
  wipeBytes(combined);
  return payload;
}

export async function decryptSecret(
  text: string,
  passphrase: string,
  now = Date.now(),
): Promise<string> {
  const parsed = parseTransferPayload(text);
  if (parsed.kind !== "encrypted") {
    throw new PayloadError("This code is not passphrase protected.");
  }
  if (parsed.expiresAt !== 0 && now >= parsed.expiresAt * 1000) {
    throw new PayloadError("This code has expired. Ask the sender for a new one.");
  }

  try {
    const key = await deriveKey(passphrase, parsed.salt);
    const plaintext = await cryptoApi().decrypt(
      {
        name: "AES-GCM",
        iv: bufferSource(parsed.iv),
        additionalData: bufferSource(additionalData(parsed.expiresAt)),
        tagLength: 128,
      },
      key,
      bufferSource(parsed.ciphertext),
    );
    return decoder.decode(plaintext);
  } catch {
    throw new PayloadError("Unable to decrypt. Check the passphrase or scan the code again.");
  } finally {
    wipeBytes(parsed.salt);
    wipeBytes(parsed.iv);
    wipeBytes(parsed.ciphertext);
  }
}

function assertExpiry(expiresAt: number): void {
  if (!Number.isSafeInteger(expiresAt) || expiresAt < 0) {
    throw new PayloadError("Expiry must be a whole number of seconds.");
  }
}

