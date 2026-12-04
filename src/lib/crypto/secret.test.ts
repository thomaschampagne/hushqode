import { describe, expect, test } from "bun:test";
import { PayloadError } from "./payload";
import { decryptSecret, encryptSecret } from "./secret";

describe("encrypted transfer payloads", () => {
  test("round trips with a passphrase", async () => {
    const payload = await encryptSecret("correct horse battery staple", "hunter22");
    expect(payload.startsWith("HQ1E.")).toBe(true);
    expect(await decryptSecret(payload, "hunter22")).toBe("correct horse battery staple");
  });

  test("uses a fresh salt and IV for every payload", async () => {
    const first = await encryptSecret("same secret", "passphrase");
    const second = await encryptSecret("same secret", "passphrase");
    expect(first).not.toBe(second);
  });

  test("rejects a wrong passphrase with one generic error", async () => {
    const payload = await encryptSecret("secret", "passphrase");
    const failures = await Promise.allSettled([
      decryptSecret(payload, "wrong-pass"),
      decryptSecret(payload, "wrong-pass"),
    ]);
    const messages = failures.map((result) =>
      result.status === "rejected" ? (result.reason as Error).message : "",
    );
    expect(messages[0]).toBe(messages[1]);
    expect(messages[0]).toContain("Unable to decrypt");
  });

  test("rejects tampered ciphertext with the same generic error", async () => {
    const payload = await encryptSecret("secret", "passphrase");
    const prefix = "HQ1E.";
    const raw = payload.slice(prefix.length);
    const middle = Math.floor(raw.length / 2);
    const flipped = raw.slice(0, middle) + (raw[middle] === "A" ? "B" : "A") + raw.slice(middle + 1);
    const tampered = await decryptSecret(prefix + flipped, "passphrase").catch(
      (error: unknown) => error,
    );
    expect(tampered).toBeInstanceOf(PayloadError);
  });

  test("enforces passphrase length and plain payloads", async () => {
    const shortPassphrase = await encryptSecret("secret", "short").catch((error: unknown) => error);
    const plainPayload = await decryptSecret("HQ1P.c2VjcmV0", "passphrase").catch(
      (error: unknown) => error,
    );
    expect(shortPassphrase).toBeInstanceOf(PayloadError);
    expect(plainPayload).toBeInstanceOf(PayloadError);
  });
});
