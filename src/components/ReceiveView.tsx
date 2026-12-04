import type { JSX } from "@solidjs/web";
import { Show, createSignal } from "solid-js";
import { CameraScanner } from "./CameraScanner";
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
        fallback={<CameraScanner onDecoded={(value) => setText(value)} />}
      >
        {(value) => (
          <ReceivedPayload text={value()} onScanAgain={() => setText(null)} />
        )}
      </Show>
    </section>
  );
}
