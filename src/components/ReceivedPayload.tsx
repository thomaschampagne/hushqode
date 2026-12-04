import type { JSX } from "@solidjs/web";
import { Show, createEffect, createMemo, createSignal, onSettled } from "solid-js";
import { copyText } from "../lib/clipboard";
import {
  ENCRYPTED_PREFIX,
  PayloadError,
  PLAIN_PREFIX,
  type ParsedPayload,
  parseTransferPayload,
} from "../lib/crypto/payload";
import { decryptSecret } from "../lib/crypto/secret";

export type ReceivedPayloadProps = {
  text: string;
  onScanAgain: () => void;
};

type Parsed =
  | { kind: "payload"; payload: ParsedPayload }
  | { kind: "text"; text: string }
  | { kind: "invalid" };

const MASK = "••••••••••••";

function parseIncoming(text: string): Parsed {
  try {
    return { kind: "payload", payload: parseTransferPayload(text) };
  } catch {
    if (text.startsWith(PLAIN_PREFIX) || text.startsWith(ENCRYPTED_PREFIX)) {
      return { kind: "invalid" };
    }
    return { kind: "text", text };
  }
}

export function ReceivedPayload(props: ReceivedPayloadProps): JSX.Element {
  let disposed = false;
  let copyTimer: ReturnType<typeof setTimeout> | null = null;

  const [revealed, setRevealed] = createSignal(false);
  const [decrypted, setDecrypted] = createSignal<string | null>(null);
  const [passphrase, setPassphrase] = createSignal("");
  const [error, setError] = createSignal<string | null>(null);
  const [busy, setBusy] = createSignal(false);
  const [copyNotice, setCopyNotice] = createSignal("");

  const parsed = createMemo(() => parseIncoming(props.text));

  const encrypted = createMemo(() => {
    const state = parsed();
    return state.kind === "payload" && state.payload.kind === "encrypted";
  });

  const expiresAt = createMemo(() => {
    const state = parsed();
    return state.kind === "payload" && state.payload.kind === "encrypted"
      ? state.payload.expiresAt
      : 0;
  });

  const secret = createMemo<string | null>(() => {
    const state = parsed();
    if (state.kind !== "payload" || state.payload.kind !== "plain") {
      return null;
    }
    return state.payload.secret;
  });

  const displayed = createMemo<string | null>(() => decrypted() ?? secret());

  const scannedText = createMemo<string | null>(() => {
    const state = parsed();
    return state.kind === "text" ? state.text : null;
  });

  const wipe = (): void => {
    if (copyTimer !== null) {
      clearTimeout(copyTimer);
      copyTimer = null;
    }
    setRevealed(false);
    setDecrypted(null);
    setPassphrase("");
    setError(null);
    setBusy(false);
    setCopyNotice("");
  };

  createEffect(
    () => props.text,
    () => wipe(),
  );

  const copy = (value: string): void => {
    if (value.length === 0) {
      return;
    }
    void copyText(value).then((copied) => {
      if (disposed) {
        return;
      }
      if (copyTimer !== null) {
        clearTimeout(copyTimer);
      }
      setCopyNotice(copied ? "Copied" : "Could not copy. Select the text and copy it manually.");
      copyTimer = setTimeout(() => {
        setCopyNotice("");
        copyTimer = null;
      }, 4000);
    });
  };

  const decrypt = (): void => {
    if (!encrypted() || busy()) {
      return;
    }
    if (passphrase().length === 0) {
      setError("Enter the passphrase to unlock this secret.");
      return;
    }
    const value = passphrase();
    setBusy(true);
    setError(null);
    setDecrypted(null);
    void decryptSecret(props.text, value)
      .then((next) => {
        if (disposed) {
          return;
        }
        setDecrypted(next);
        setBusy(false);
      })
      .catch((failure: unknown) => {
        if (disposed) {
          return;
        }
        setDecrypted(null);
        setError(
          failure instanceof PayloadError
            ? failure.message
            : "Unable to decrypt. Check the passphrase or scan the code again.",
        );
        setBusy(false);
      });
  };

  onSettled(() => {
    const onHide = (): void => {
      if (document.visibilityState === "hidden") {
        wipe();
      }
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", wipe);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", wipe);
      wipe();
    };
  });

  return (
    <section class="received" aria-labelledby="received-title">
      <header class="received__header">
        <h3 id="received-title">Scanned result</h3>
        <p class="badge-row">
          <Show when={parsed().kind === "text"}>
            <span class="badge badge--plain">Scanned text</span>
          </Show>
          <Show when={secret() !== null}>
            <span class="badge badge--plain">Plain secret</span>
          </Show>
          <Show when={encrypted()}>
            <span class="badge badge--encrypted">Encrypted secret</span>
          </Show>
          <Show when={expiresAt() > 0}>
            <span class="meta">
              {expiresAt() * 1000 <= Date.now()
                ? `Expired ${new Date(expiresAt() * 1000).toLocaleString()}`
                : `Expires ${new Date(expiresAt() * 1000).toLocaleString()}`}
            </span>
          </Show>
          <Show when={parsed().kind === "invalid"}>
            <span class="badge badge--danger">Invalid Hushqode code</span>
          </Show>
        </p>
      </header>

      <Show when={encrypted() && displayed() === null}>
        <form class="panel received__decrypt" onSubmit={(event) => event.preventDefault()}>
          <label class="field" for="receive-passphrase">
            <span class="field__label">Passphrase</span>
            <input
              id="receive-passphrase"
              class="input"
              type="password"
              autocomplete="off"
              autocapitalize="off"
              spellcheck={false}
              value={passphrase()}
              placeholder="Passphrase used by the sender"
              onInput={(event) => setPassphrase(event.currentTarget.value)}
            />
          </label>
          <div class="actions">
            <button type="button" class="button" onClick={decrypt} disabled={busy()}>
              {busy() ? "Decrypting…" : "Decrypt"}
            </button>
          </div>
          <Show when={error()}>
            <p class="error" role="alert">
              {error()}
            </p>
          </Show>
        </form>
      </Show>

      <Show when={displayed()}>
        {(value) => (
          <div class="received__secret">
            <p class="received__value" aria-live="polite">
              {revealed() ? value() : MASK}
            </p>
            <div class="actions">
              <button
                id="receive-reveal"
                type="button"
                class="button button--secondary"
                onClick={() => setRevealed((current) => !current)}
              >
                {revealed() ? "Hide" : "Reveal"}
              </button>
              <button type="button" class="button" onClick={() => copy(value())}>
                Copy
              </button>
            </div>
            <p class="meta" role="status">
              {copyNotice()}
            </p>
          </div>
        )}
      </Show>

      <Show when={scannedText()}>
        <div class="received__secret">
          <p class="received__value mono">{scannedText()}</p>
          <div class="actions">
            <button
              type="button"
              class="button"
              onClick={() => copy(scannedText() ?? "")}
            >
              Copy
            </button>
          </div>
          <p class="meta" role="status">
            {copyNotice()}
          </p>
        </div>
      </Show>

      <Show when={parsed().kind === "invalid"}>
        <p class="error" role="alert">
          This Hushqode code is damaged or unsupported. Scan it again from the original device.
        </p>
      </Show>

      <div class="actions">
        <button type="button" class="button button--secondary" onClick={() => props.onScanAgain()}>
          Scan again
        </button>
      </div>
    </section>
  );
}
