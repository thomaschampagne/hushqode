import type { JSX } from "@solidjs/web";
import { For, Show, createMemo, createSignal, onSettled } from "solid-js";
import { listCameras as defaultListCameras, type CameraDevice } from "../lib/camera/devices";
import { CameraError, normalizeCameraError } from "../lib/camera/errors";
import {
  type FacingMode,
  startCamera as defaultStartCamera,
  stopStream as defaultStopStream,
} from "../lib/camera/stream";
import { decodeQrImage } from "../lib/qr/decoder";

export type CameraScannerAdapters = {
  listCameras: () => Promise<CameraDevice[]>;
  startCamera: (deviceId: string | null, facing: FacingMode) => Promise<MediaStream>;
  stopStream: (stream: MediaStream | null | undefined) => void;
  decode: (image: ImageData) => Promise<string | null>;
};

export type CameraScannerProps = {
  adapters?: CameraScannerAdapters;
  onDecoded: (text: string) => void;
};

const SCAN_INTERVAL_MS = 180;

const defaultAdapters: CameraScannerAdapters = {
  listCameras: defaultListCameras,
  startCamera: defaultStartCamera,
  stopStream: defaultStopStream,
  decode: decodeQrImage,
};

function cameraMessage(failure: unknown): string {
  if (failure instanceof CameraError) {
    return failure.message;
  }
  return normalizeCameraError(failure);
}

function captureFrame(video: HTMLVideoElement, width: number, height: number): ImageData | null {
  if (width <= 0 || height <= 0) {
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    return new ImageData(width, height);
  }
  context.drawImage(video, 0, 0, width, height);
  return context.getImageData(0, 0, width, height);
}

export function CameraScanner(props: CameraScannerProps): JSX.Element {
  const adapters = createMemo(() => props.adapters ?? defaultAdapters);

  let videoEl: HTMLVideoElement | undefined;
  let stream: MediaStream | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let attempt = 0;
  let disposed = false;
  let decoding = false;

  const [cameras, setCameras] = createSignal<CameraDevice[]>([]);
  const [selected, setSelected] = createSignal("");
  const [facing, setFacing] = createSignal<FacingMode>("environment");
  const [streaming, setStreaming] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  const release = (): void => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    adapters().stopStream(stream);
    stream = null;
    if (videoEl) {
      videoEl.srcObject = null;
    }
    setStreaming(false);
  };

  const schedule = (): void => {
    if (disposed || !stream) {
      return;
    }
    timer = setTimeout(scanFrame, SCAN_INTERVAL_MS);
  };

  const scanFrame = (): void => {
    timer = null;
    if (disposed || !stream || !videoEl || decoding) {
      return;
    }
    const width = videoEl.videoWidth;
    const height = videoEl.videoHeight;
    if (width <= 0 || height <= 0 || videoEl.readyState < 2) {
      schedule();
      return;
    }
    const image = (() => {
      try {
        return captureFrame(videoEl, width, height);
      } catch {
        return null;
      }
    })();
    if (!image) {
      schedule();
      return;
    }

    decoding = true;
    void adapters()
      .decode(image)
      .then((text) => {
        if (disposed) {
          return;
        }
        if (text) {
          release();
          props.onDecoded(text);
          return;
        }
        schedule();
      })
      .catch(() => {
        if (!disposed) {
          schedule();
        }
      })
      .finally(() => {
        decoding = false;
      });
  };

  const start = (): void => {
    if (stream || disposed) {
      return;
    }
    const token = ++attempt;
    setError(null);
    void adapters()
      .startCamera(selected() === "" ? null : selected(), facing())
      .then((next) => {
        if (disposed || token !== attempt) {
          adapters().stopStream(next);
          return;
        }
        stream = next;
        if (videoEl && typeof MediaStream !== "undefined" && next instanceof MediaStream) {
          videoEl.srcObject = next;
          void videoEl.play().catch(() => undefined);
        }
        setStreaming(true);
        scanFrame();
      })
      .catch((failure: unknown) => {
        if (disposed || token !== attempt) {
          return;
        }
        setError(cameraMessage(failure));
      });
  };

  const switchCamera = (deviceId: string): void => {
    if (deviceId === selected()) {
      return;
    }
    setSelected(deviceId);
    if (stream) {
      attempt += 1;
      release();
      start();
    }
  };

  const toggleFacing = (): void => {
    setFacing((current) => (current === "environment" ? "user" : "environment"));
    if (stream) {
      attempt += 1;
      release();
      start();
    }
  };

  onSettled(() => {
    void adapters().listCameras().then(
      (devices) => {
        if (!disposed) {
          setCameras(devices);
        }
      },
      () => {
        if (!disposed) {
          setCameras([]);
        }
      },
    );

    return () => {
      disposed = true;
      attempt += 1;
      release();
    };
  });

  return (
    <div class="scanner">
      <div class="scanner__toolbar">
        <label class="field field--compact">
          <span class="field__label">Camera</span>
          <select
            class="input"
            value={selected()}
            disabled={streaming()}
            onChange={(event) => switchCamera(event.currentTarget.value)}
          >
            <option value="">Default camera</option>
            <For each={cameras()}>
              {(camera) => <option value={camera.deviceId}>{camera.label}</option>}
            </For>
          </select>
        </label>

        <button
          type="button"
          class="button button--secondary"
          onClick={toggleFacing}
        >
          {facing() === "environment" ? "Use front camera" : "Use rear camera"}
        </button>
      </div>

      <div class="scanner__stage">
        <video
          ref={videoEl}
          class="scanner__video"
          muted
          playsinline
          aria-label="Camera preview"
        />
        <Show when={!streaming()}>
          <div class="scanner__overlay">
            <p class="meta">Point the camera at a Hushqode or any QR code.</p>
            <button type="button" class="button" onClick={start}>
              Start camera
            </button>
          </div>
        </Show>
      </div>

      <div class="scanner__footer">
        <Show when={streaming()}>
          <p class="meta" role="status">
            Scanning… Hold the code steady inside the frame.
          </p>
          <button
            type="button"
            class="button button--secondary"
            onClick={() => {
              attempt += 1;
              release();
            }}
          >
            Stop camera
          </button>
        </Show>
        <Show when={error()}>
          <p class="error" role="alert">
            {error()}
          </p>
        </Show>
        <Show when={cameras().length === 0 && !error()}>
          <p class="meta">No camera was detected yet. Allow access, then start the camera.</p>
        </Show>
      </div>
    </div>
  );
}
