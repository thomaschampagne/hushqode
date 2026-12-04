import { describe, expect, test } from "bun:test";
import { cameraErrorCode, normalizeCameraError } from "./errors";

describe("camera error normalization", () => {
  test("maps browser error names to friendly messages", () => {
    const denied = normalizeCameraError({ name: "NotAllowedError" });
    expect(denied).toContain("permission");
    expect(normalizeCameraError({ name: "NotFoundError" })).toContain("No camera");
    expect(normalizeCameraError({ name: "NotReadableError" })).toContain("busy");
    expect(normalizeCameraError({ name: "OverconstrainedError" })).toContain("does not support");
  });

  test("falls back for unknown and missing errors", () => {
    expect(cameraErrorCode({ name: "WeirdError" })).toBe("unknown");
    expect(cameraErrorCode(null)).toBe("unknown");
    expect(normalizeCameraError(undefined)).toContain("could not be started");
  });

  test("recognizes legacy aliases", () => {
    expect(cameraErrorCode({ name: "DevicesNotFoundError" })).toBe("not-found");
    expect(cameraErrorCode({ name: "TrackStartError" })).toBe("not-readable");
    expect(cameraErrorCode({ name: "ConstraintNotSatisfiedError" })).toBe("constraints");
  });
});
