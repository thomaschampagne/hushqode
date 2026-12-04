import type { JSX } from "@solidjs/web";
import { For, Show, createEffect, createMemo, createSignal, onSettled } from "solid-js";
import {
  MAX_SECRET_BYTES,
  MIN_PASSPHRASE_CHARS,
  PayloadError,
  assertSecret,
  createPlainPayload,
} from "../lib/crypto/payload";
import { encryptSecret } from "../lib/crypto/secret";
import { utf8ByteLength } from "../lib/format";
import { encodeQr } from "../lib/qr/encoder";
import type { ErrorCorrectionLevel, QrMatrix } from "../lib/qr/types";
import { QrCanvas } from "./QrCanvas";
import { SecretField } from "./SecretField";

const LEVEL: ErrorCorrectionLevel = "M";
const AUTO_WIPE_OPTIONS = [15, 30, 60, 120] as const;
const DEFAULT_TIMEOUT = 60;

type PayloadState =
  | { kind: "none" }
  | { kind: "plain"; text: string }
  | { kind: "encrypted"; text: string };

export function SendView(): JSX.Element {
  const [secret, setSecret] = createSignal("");
  const [passphrase, setPassphrase] = createSignal("");
  const [reveal, setReveal] = createSignal(false);
  const [timeoutSeconds, setTimeoutSeconds] = createSignal<number>(DEFAULT_TIMEOUT);
  const [payload, setPayload] = createSignal<PayloadState>({ kind: "none" });
  const [error, setError] = createSignal<string | null>(null);
  const [busy, setBusy] = createSignal(false);
  const [notice, setNotice] = createSignal("");

  let generation = 0;
  let wipeTimer: ReturnType<typeof setTimeout> | undefined;

  const remaining = createMemo(() => MAX_SECRET_BYTES - utf8ByteLength(secret()));

  const passphraseError = createMemo(() => {
    const value = passphrase();
    if (value.length > 0 && value.length < MIN_PASSPHRASE_CHARS) {
      return `Passphrase must be at least ${MIN_PASSPHRASE_CHARS} characters.`;
    }
    return null;
  });

  const matrix = createMemo<QrMatrix | null>(() => {
    const state = payload();
    if (state.kind === "none") {
      return null;
    }
    try {
      return encodeQr(state.text, { errorCorrection: LEVEL });
    } catch {
      return null;
    }
  });

  const wipe = (message = ""): void => {
    generation += 1;
    if (wipeTimer) {
      clearTimeout(wipeTimer);
      wipeTimer = undefined;
    }
    setSecret("");
    setPassphrase("");
    setReveal(false);
    setPayload({ kind: "none" });
    setBusy(false);
    setError(null);
    setNotice(message);
  };

  createEffect(
    () => ({ secret: secret(), passphrase: passphrase() }),
    (state) => {
      const token = ++generation;
      setPayload({ kind: "none" });
      setError(null);
      setBusy(false);
      setNotice("");

      if (state.secret.length === 0) {
        return;
      }

      try {
        assertSecret(state.secret);
      } catch (failure) {
        setError(
          failure instanceof PayloadError
            ? `This secret is ${utf8ByteLength(state.secret)} bytes. The 512-byte limit is measured in UTF-8.`
            : "This secret could not be prepared.",
        );
        return;
      }

      if (state.passphrase.length === 0) {
        setPayload({ kind: "plain", text: createPlainPayload(state.secret) });
        return;
      }

      if (state.passphrase.length < MIN_PASSPHRASE_CHARS) {
        return;
      }

      setBusy(true);
      const timer = setTimeout(() => {
        void encryptSecret(state.secret, state.passphrase)
          .then((text) => {
            if (token === generation) {
              setPayload({ kind: "encrypted", text });
              setBusy(false);
            }
          })
          .catch(() => {
            if (token === generation) {
              setError("This secret could not be encrypted. Try again.");
              setBusy(false);
            }
          });
      }, 300);

      return () => clearTimeout(timer);
    },
  );

  createEffect(
    () => ({ state: payload(), seconds: timeoutSeconds() }),
    ({ state, seconds }) => {
      if (wipeTimer) {
        clearTimeout(wipeTimer);
        wipeTimer = undefined;
      }
      if (state.kind === "none") {
        return;
      }
      wipeTimer = setTimeout(() => {
        wipe(`The code was cleared after ${seconds} seconds.`);
      }, seconds * 1000);

      return () => {
        if (wipeTimer) {
          clearTimeout(wipeTimer);
          wipeTimer = undefined;
        }
      };
    },
  );

  onSettled(() => {
    const onHide = (): void => {
      if (document.visibilityState === "hidden") {
        wipe("The code was cleared when this page was hidden.");
      }
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
      wipe();
    };
  });

  return (
    <section class="view" aria-labelledby="send-title">
      <div class="view__intro">
        <h2 id="send-title">Send a secret</h2>
        <p>
          Show this code on your screen and scan it with another device. The secret is encoded
          locally and never leaves this browser.
        </p>
      </div>

      <div class="workspace">
        <form class="panel controls" onSubmit={(event) => event.preventDefault()}>
          <SecretField
            value={secret()}
            onChange={setSecret}
            reveal={reveal()}
            onRevealChange={setReveal}
            remaining={remaining()}
            error={error()}
          />

          <div class="field">
            <label class="field__label" for="send-passphrase">
              Passphrase <span class="field__hint">optional, 8+ characters</span>
            </label>
            <input
              id="send-passphrase"
              class="input"
              type="password"
              autocomplete="new-password"
              autocapitalize="off"
              spellcheck={false}
              value={passphrase()}
              placeholder="Encrypt this secret"
              onInput={(event) => setPassphrase(event.currentTarget.value)}
            />
            <Show when={passphraseError()}>
              <p class="error" role="alert">
                {passphraseError()}
              </p>
            </Show>
            <p class="meta">
              A passphrase encrypts the payload with AES-GCM. Share it out of band; it is not in
              the QR code.
            </p>
          </div>

          <label class="field">
            <span class="field__label">Auto-hide after</span>
            <select
              class="input"
              value={String(timeoutSeconds())}
              onChange={(event) => setTimeoutSeconds(Number(event.currentTarget.value))}
            >
              <For each={AUTO_WIPE_OPTIONS}>
                {(seconds) => <option value={String(seconds)}>{seconds} seconds</option>}
              </For>
            </select>
          </label>

          <div class="actions">
            <button type="button" class="button button--secondary" onClick={() => wipe()}>
              Wipe now
            </button>
          </div>

          <Show when={notice()}>
            <p class="notice" role="status">
              {notice()}
            </p>
          </Show>
          <Show when={busy()}>
            <p class="meta" role="status">
              Encrypting…
            </p>
          </Show>
        </form>

        <div class="panel preview">
          <Show when={payload().kind !== "none"}>
            <p class="badge-row">
              <span
                class={`badge ${payload().kind === "encrypted" ? "badge--encrypted" : "badge--plain"}`}
              >
                {payload().kind === "encrypted" ? "Encrypted" : "Plain"}
              </span>
              <span class="meta">Clears after {timeoutSeconds()} seconds or when this tab hides.</span>
            </p>
          </Show>
          <QrCanvas
            matrix={matrix()}
            moduleSize={8}
            quietZone={4}
            label={payload().kind === "encrypted" ? "Encrypted secret QR code" : "Secret QR code"}
            fileName="hushqode-secret.png"
          />
          <Show when={payload().kind === "none" && secret().length === 0}>
            <p class="placeholder">Your secret QR code will appear here.</p>
          </Show>
        </div>
      </div>
    </section>
  );
}
