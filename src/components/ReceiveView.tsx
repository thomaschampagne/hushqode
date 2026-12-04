import type { JSX } from "@solidjs/web";
import { Show, createSignal } from "solid-js";
import { CameraScanner } from "./CameraScanner";
import { ImageImport } from "./ImageImport";
import { ReceivedPayload } from "./ReceivedPayload";

export function ReceiveView(): JSX.Element {
  const [text, setText] = createSignal<string | null>(null);

  return (
    <section class="view" aria-labelledby="receive-title">
      <div class="view__intro">
        <h2 id="receive-title">Receive a secret</h2>
        <p>
          Scan a QR code with this device. Decoding, validation, and decryption happen locally;
          nothing is uploaded.
        </p>
      </div>

      <Show
        when={text()}
        fallback={
          <div class="receive-sources">
            <CameraScanner onDecoded={(value) => setText(value)} />
            <div class="panel">
              <ImageImport onDecoded={(value) => setText(value)} />
            </div>
          </div>
        }
      >
        {(value) => (
          <ReceivedPayload text={value()} onScanAgain={() => setText(null)} />
        )}
      </Show>
    </section>
  );
}
