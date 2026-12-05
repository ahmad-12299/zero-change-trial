import { describe, expect, it } from "vitest";

import { CameraError, mapCameraError } from "../engine/camera-manager";

describe("mapCameraError", () => {
  it.each([
    ["NotAllowedError", "permission-denied"],
    ["NotFoundError", "not-found"],
    ["NotReadableError", "in-use"],
    ["OverconstrainedError", "overconstrained"],
    ["SomethingElse", "unknown"],
  ])("maps %s to %s", (name, code) => {
    const err = mapCameraError({ name });
    expect(err).toBeInstanceOf(CameraError);
    expect(err.code).toBe(code);
    expect(err.message.length).toBeGreaterThan(0);
  });

  it("passes CameraError through and survives non-objects", () => {
    const original = new CameraError("unsupported", "x");
    expect(mapCameraError(original)).toBe(original);
    expect(mapCameraError(undefined).code).toBe("unknown");
    expect(mapCameraError("oops").code).toBe("unknown");
  });
});
