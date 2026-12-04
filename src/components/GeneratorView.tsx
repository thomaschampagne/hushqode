import type { JSX } from "@solidjs/web";
import { For, Show, createMemo, createSignal } from "solid-js";
import { utf8ByteLength } from "../lib/format";
import { encodeQr } from "../lib/qr/encoder";
import { QrCapacityError, type ErrorCorrectionLevel, type QrMatrix } from "../lib/qr/types";
import { QrCanvas } from "./QrCanvas";

const LEVELS: ErrorCorrectionLevel[] = ["L", "M", "Q", "H"];
const DEFAULT_TEXT = "";

type QrState = {
  matrix: QrMatrix | null;
  error: string | null;
};

export function GeneratorView(): JSX.Element {
  const [text, setText] = createSignal(DEFAULT_TEXT);
  const [level, setLevel] = createSignal<ErrorCorrectionLevel>("M");
  const [moduleSize, setModuleSize] = createSignal(8);
  const [quietZone, setQuietZone] = createSignal(4);

  const qr = createMemo<QrState>(() => {
    const value = text();
    if (value.length === 0) {
      return { matrix: null, error: null };
    }
    try {
      return { matrix: encodeQr(value, { errorCorrection: level() }), error: null };
    } catch (error) {
      return {
        matrix: null,
        error:
          error instanceof QrCapacityError
            ? "This text is too long for the selected error correction level. Shorten it or choose a lower level."
            : "This text could not be encoded. Try shorter or simpler input.",
      };
    }
  });

  const feedback = createMemo(() => {
    const state = qr();
    if (state.error) {
      return state.error;
    }
    const value = text();
    if (value.length === 0) {
      return "Enter any text to render a QR code. Nothing leaves this device.";
    }
    const matrix = state.matrix;
    const size = matrix ? `${matrix.size}×${matrix.size} modules` : "QR";
    return `${utf8ByteLength(value)} bytes · ${size} · ${level()} correction`;
  });

  return (
    <section class="view" aria-labelledby="generator-title">
      <div class="view__intro">
        <h2 id="generator-title">Generate a QR code</h2>
        <p>Encode any text, URL, Wi-Fi string, or note. Everything stays in this browser.</p>
      </div>

      <div class="workspace">
        <form class="panel controls" onSubmit={(event) => event.preventDefault()}>
          <label class="field">
            <span class="field__label">Text</span>
            <textarea
              class="input input--area"
              rows={5}
              value={text()}
              placeholder="Paste a URL or type any text"
              onInput={(event) => setText(event.currentTarget.value)}
            />
          </label>

          <div class="grid-2">
            <label class="field">
              <span class="field__label">Error correction</span>
              <select
                class="input"
                value={level()}
                onChange={(event) => setLevel(event.currentTarget.value as ErrorCorrectionLevel)}
              >
                <For each={LEVELS}>
                  {(item) => <option value={item}>{item}</option>}
                </For>
              </select>
            </label>

            <label class="field">
              <span class="field__label">
                Module size <output class="field__value">{moduleSize()} px</output>
              </span>
              <input
                class="range"
                type="range"
                min="2"
                max="16"
                step="1"
                value={moduleSize()}
                onInput={(event) => setModuleSize(Number(event.currentTarget.value))}
              />
            </label>
          </div>

          <label class="field">
            <span class="field__label">
              Quiet zone <output class="field__value">{quietZone()} modules</output>
            </span>
            <input
              class="range"
              type="range"
              min="4"
              max="12"
              step="1"
              value={quietZone()}
              onInput={(event) => setQuietZone(Number(event.currentTarget.value))}
            />
          </label>

          <p class="meta" aria-live="polite">
            {feedback()}
          </p>

          <div class="actions">
            <button
              type="button"
              class="button button--secondary"
              onClick={() => setText("")}
            >
              Clear
            </button>
          </div>
        </form>

        <div class="panel preview">
          <QrCanvas
            matrix={qr().matrix}
            moduleSize={moduleSize()}
            quietZone={quietZone()}
            label="Generated QR code"
            fileName="hushqode-qr.png"
          />
          <Show when={!qr().matrix && !qr().error}>
            <p class="placeholder">Your QR code will appear here.</p>
          </Show>
        </div>
      </div>
    </section>
  );
}
