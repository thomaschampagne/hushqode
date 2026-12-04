import type { JSX } from "@solidjs/web";
import { Show, createEffect, createSignal } from "solid-js";
import { copyImage } from "../lib/clipboard";
import { renderQrToCanvas } from "../lib/qr/render";
import type { QrMatrix } from "../lib/qr/types";

export type QrCanvasProps = {
  matrix: QrMatrix | null;
  moduleSize: number;
  quietZone: number;
  label?: string;
  fileName?: string;
};

function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob !== "function") {
      resolve(null);
      return;
    }
    canvas.toBlob(resolve, "image/png");
  });
}

export function QrCanvas(props: QrCanvasProps): JSX.Element {
  let canvas: HTMLCanvasElement | undefined;
  const [notice, setNotice] = createSignal("");

  createEffect(
    () => ({
      matrix: props.matrix,
      moduleSize: props.moduleSize,
      quietZone: props.quietZone,
    }),
    (state) => {
      if (!canvas || !state.matrix) {
        return;
      }
      renderQrToCanvas(canvas, state.matrix, {
        moduleSize: state.moduleSize,
        quietZone: state.quietZone,
      });
      setNotice("");
    },
  );

  const handleCopy = (): void => {
    void (async () => {
      if (!canvas) {
        return;
      }
      const blob = await canvasBlob(canvas);
      if (!blob) {
        setNotice("Image export is not supported in this browser. Use Download PNG instead.");
        return;
      }
      setNotice(
        (await copyImage(blob))
          ? "QR image copied to the clipboard."
          : "Could not copy the image. Use Download PNG instead.",
      );
    })();
  };

  const handleDownload = (): void => {
    void (async () => {
      if (!canvas) {
        return;
      }
      const blob = await canvasBlob(canvas);
      if (!blob) {
        setNotice("Image export is not supported in this browser.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = props.fileName ?? "hushqode-qr.png";
      link.rel = "noopener";
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setNotice("PNG download started.");
    })();
  };

  return (
    <Show when={props.matrix}>
      <figure class="qr">
        <div class="qr__frame">
          <canvas ref={canvas} role="img" aria-label={props.label ?? "QR code"} />
        </div>
        <div class="qr__actions">
          <button type="button" class="button button--secondary" onClick={handleCopy}>
            Copy image
          </button>
          <button type="button" class="button button--secondary" onClick={handleDownload}>
            Download PNG
          </button>
        </div>
        <figcaption class="qr__notice" aria-live="polite">
          {notice()}
        </figcaption>
      </figure>
    </Show>
  );
}
