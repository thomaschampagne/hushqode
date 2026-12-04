import { afterEach, describe, expect, test } from "bun:test";
import { listCameras } from "./devices";
import { startCamera, stopStream } from "./stream";

const originalMediaDevices = navigator.mediaDevices;

function setMediaDevices(value: unknown): void {
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value,
  });
}

afterEach(() => {
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: originalMediaDevices,
  });
});

describe("camera devices", () => {
  test("lists only video inputs with fallback labels", async () => {
    setMediaDevices({
      enumerateDevices: () =>
        Promise.resolve([
          { kind: "audioinput", deviceId: "mic", label: "Mic" },
          { kind: "videoinput", deviceId: "cam-1", label: "" },
          { kind: "videoinput", deviceId: "cam-2", label: "Rear" },
        ]),
    });
    expect(await listCameras()).toEqual([
      { deviceId: "cam-1", label: "Camera 1" },
      { deviceId: "cam-2", label: "Rear" },
    ]);
  });

  test("returns an empty list when enumeration fails", async () => {
    setMediaDevices({
      enumerateDevices: () => Promise.reject(new Error("denied")),
    });
    expect(await listCameras()).toEqual([]);
  });
});

describe("camera stream", () => {
  test("requests the selected device", async () => {
    const requested: { current: MediaStreamConstraints | null } = { current: null };
    setMediaDevices({
      getUserMedia: (constraints: MediaStreamConstraints) => {
        requested.current = constraints;
        return Promise.resolve({} as MediaStream);
      },
    });
    await startCamera("cam-2", "user");
    expect(requested.current).toEqual({
      audio: false,
      video: { deviceId: { exact: "cam-2" } },
    });
  });

  test("uses facing mode when no device is selected", async () => {
    const requested: { current: MediaStreamConstraints | null } = { current: null };
    setMediaDevices({
      getUserMedia: (constraints: MediaStreamConstraints) => {
        requested.current = constraints;
        return Promise.resolve({} as MediaStream);
      },
    });
    await startCamera(null, "environment");
    expect(requested.current).toEqual({
      audio: false,
      video: { facingMode: { ideal: "environment" } },
    });
  });

  test("stops every track", () => {
    const stops = [0, 0] as [number, number];
    const stream = {
      getTracks: () => [
        { stop: () => (stops[0] += 1) },
        { stop: () => (stops[1] += 1) },
      ],
    } as unknown as MediaStream;
    stopStream(stream);
    stopStream(null);
    expect(stops).toEqual([1, 1]);
  });

  test("throws a normalized camera error", async () => {
    setMediaDevices({
      getUserMedia: () =>
        Promise.reject(Object.assign(new Error("denied"), { name: "NotAllowedError" })),
    });
    const error = await startCamera(null, "user").catch((reason: unknown) => reason);
    expect(error).toMatchObject({ code: "denied" });
  });
});
