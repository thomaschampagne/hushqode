export type CameraErrorCode =
  | "denied"
  | "not-found"
  | "not-readable"
  | "constraints"
  | "unsupported"
  | "unknown";

export class CameraError extends Error {
  readonly code: CameraErrorCode;

  constructor(code: CameraErrorCode, message: string) {
    super(message);
    this.name = "CameraError";
    this.code = code;
  }
}

const messages: Record<CameraErrorCode, string> = {
  denied: "Camera permission was denied. Allow camera access in your browser settings and try again.",
  "not-found": "No camera was found on this device.",
  "not-readable": "The camera is busy or could not be read. Close other apps using it and try again.",
  constraints: "This camera does not support the requested mode. Try another camera.",
  unsupported: "This browser does not support camera access.",
  unknown: "The camera could not be started. Try again.",
};

export function cameraErrorName(error: unknown): string {
  if (typeof error === "object" && error !== null && "name" in error) {
    const name = (error as { name?: unknown }).name;
    if (typeof name === "string") {
      return name;
    }
  }
  return "";
}

export function cameraErrorCode(error: unknown): CameraErrorCode {
  switch (cameraErrorName(error)) {
    case "NotAllowedError":
    case "SecurityError":
      return "denied";
    case "NotFoundError":
    case "DevicesNotFoundError":
      return "not-found";
    case "NotReadableError":
    case "TrackStartError":
      return "not-readable";
    case "OverconstrainedError":
    case "ConstraintNotSatisfiedError":
      return "constraints";
    case "NotSupportedError":
      return "unsupported";
    default:
      return "unknown";
  }
}

export function normalizeCameraError(error: unknown): string {
  return messages[cameraErrorCode(error)];
}

export function toCameraError(error: unknown): CameraError {
  const code = cameraErrorCode(error);
  return new CameraError(code, messages[code]);
}
