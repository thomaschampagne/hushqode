import { CameraError, toCameraError } from "./errors";

export type FacingMode = "user" | "environment";

export async function startCamera(
  deviceId: string | null,
  facingMode: FacingMode,
): Promise<MediaStream> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    throw toCameraError({ name: "NotSupportedError" });
  }

  const video: MediaTrackConstraints = deviceId
    ? { deviceId: { exact: deviceId } }
    : { facingMode: { ideal: facingMode } };

  try {
    return await navigator.mediaDevices.getUserMedia({ audio: false, video });
  } catch (error) {
    throw toCameraError(error);
  }
}

export function stopStream(stream: MediaStream | null | undefined): void {
  if (!stream) {
    return;
  }
  for (const track of stream.getTracks()) {
    track.stop();
  }
}

export function isCameraError(error: unknown): error is CameraError {
  return error instanceof CameraError;
}
