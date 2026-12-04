import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { flush } from "solid-js";
import { render } from "@solidjs/web";
import { CameraError } from "../lib/camera/errors";
import type { CameraDevice } from "../lib/camera/devices";
import { CameraScanner, type CameraScannerAdapters } from "./CameraScanner";

const cameras: CameraDevice[] = [{ deviceId: "cam-1", label: "Front camera" }];

function fakeStream(): MediaStream {
  return { getTracks: () => [] } as unknown as MediaStream;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function until(condition: () => boolean, timeoutMs = 1000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!condition()) {
    if (Date.now() > deadline) {
      throw new Error(
        `Timed out waiting for the camera state. Page: ${document.body.textContent?.slice(0, 200) ?? ""}`,
      );
    }
    await wait(5);
    flush();
  }
}

type Harness = {
  root: HTMLDivElement;
  dispose: () => void;
  started: Array<{ deviceId: string | null; facing: string }>;
  stopped: MediaStream[];
  decoded: string[];
};

function mount(overrides: Partial<CameraScannerAdapters> = {}): Harness {
  const started: Array<{ deviceId: string | null; facing: string }> = [];
  const stopped: MediaStream[] = [];
  const decoded: string[] = [];
  const adapters: CameraScannerAdapters = {
    listCameras: () => Promise.resolve(cameras),
    startCamera: (deviceId, facing) => {
      started.push({ deviceId, facing });
      return Promise.resolve(fakeStream());
    },
    stopStream: (stream) => {
      if (stream) {
        stopped.push(stream);
      }
    },
    decode: () => Promise.resolve(null),
    ...overrides,
  };
  const root = document.createElement("div");
  document.body.append(root);
  const dispose = render(
    () => <CameraScanner adapters={adapters} onDecoded={(text) => decoded.push(text)} />,
    root,
  );
  return { root, dispose, started, stopped, decoded };
}

const originalRaf = globalThis.requestAnimationFrame;
const originalCancelRaf = globalThis.cancelAnimationFrame;

beforeEach(() => {
  globalThis.requestAnimationFrame = (callback) => {
    queueMicrotask(() => callback(0));
    return 1;
  };
  globalThis.cancelAnimationFrame = () => undefined;
});

afterEach(() => {
  globalThis.requestAnimationFrame = originalRaf;
  globalThis.cancelAnimationFrame = originalCancelRaf;
});

function prepareVideo(root: HTMLElement): void {
  const video = root.querySelector("video");
  if (!(video instanceof HTMLVideoElement)) {
    throw new Error("Video preview not found.");
  }
  Object.defineProperty(video, "play", { configurable: true, value: () => Promise.resolve() });
  Object.defineProperty(video, "videoWidth", { configurable: true, value: 640 });
  Object.defineProperty(video, "videoHeight", { configurable: true, value: 480 });
  Object.defineProperty(video, "readyState", { configurable: true, value: 4 });
}

describe("CameraScanner", () => {
  test("starts the selected camera and releases it on dispose", async () => {
    const harness = mount();
    flush();
    expect(harness.root.textContent).toContain("Start camera");

    prepareVideo(harness.root);
    const start = [...harness.root.querySelectorAll("button")].find(
      (button) => button.textContent?.trim() === "Start camera",
    );
    start?.click();
    await until(() => harness.root.textContent?.includes("Scanning") ?? false);
    flush();

    expect(harness.started).toHaveLength(1);
    expect(harness.started[0]?.deviceId).toBeNull();
    expect(harness.root.textContent).toContain("Scanning");
    expect(harness.root.textContent).toContain("Front camera");

    harness.dispose();
    expect(harness.stopped).toHaveLength(1);
    harness.root.remove();
  });

  test("shows a friendly message when camera access is denied", async () => {
    const harness = mount({
      startCamera: () =>
        Promise.reject(
          new CameraError("denied", "Camera permission was denied. Allow camera access."),
        ),
    });
    flush();
    prepareVideo(harness.root);
    const start = [...harness.root.querySelectorAll("button")].find(
      (button) => button.textContent?.trim() === "Start camera",
    );
    start?.click();
    await until(() => harness.root.textContent?.includes("Camera permission") ?? false);
    flush();

    expect(harness.root.textContent).toContain("Camera permission was denied");
    expect(harness.stopped).toHaveLength(0);
    harness.dispose();
    harness.root.remove();
  });

  test("stops the stream and reports the decoded text", async () => {
    const harness = mount({ decode: () => Promise.resolve("HQ1P.c2VjcmV0") });
    flush();
    prepareVideo(harness.root);
    const start = [...harness.root.querySelectorAll("button")].find(
      (button) => button.textContent?.trim() === "Start camera",
    );
    start?.click();
    await until(() => harness.decoded.length > 0);
    flush();

    expect(harness.decoded).toEqual(["HQ1P.c2VjcmV0"]);
    expect(harness.stopped).toHaveLength(1);
    harness.dispose();
    harness.root.remove();
  });
});
