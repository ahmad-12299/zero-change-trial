import { describe, expect, it } from "vitest";

import { assessPoseQuality, describeQuality } from "../engine/pose-quality";
import { makeFrame } from "./fixtures";

describe("assessPoseQuality", () => {
  it("accepts a clear upper body", () => {
    expect(assessPoseQuality(makeFrame())).toBe("ok");
  });

  it("reports no person", () => {
    expect(assessPoseQuality(null)).toBe("no-person");
  });

  it("rejects when both hips are barely visible", () => {
    const f = makeFrame(0, { LEFT_HIP: { visibility: 0.3 }, RIGHT_HIP: { visibility: 0.3 } });
    expect(assessPoseQuality(f)).toBe("low-visibility");
  });

  it("rejects a landmark that is essentially invisible", () => {
    expect(assessPoseQuality(makeFrame(0, { LEFT_HIP: { visibility: 0.05 } }))).toBe("low-visibility");
  });

  it("rejects a torso that leaves the frame", () => {
    expect(assessPoseQuality(makeFrame(0, { LEFT_HIP: { y: 1.2 } }))).toBe("out-of-frame");
  });

  it("rejects a person who is too far away (small torso)", () => {
    const far = makeFrame(0, {
      LEFT_SHOULDER: { y: 0.5 },
      RIGHT_SHOULDER: { y: 0.5 },
      LEFT_HIP: { y: 0.56 },
      RIGHT_HIP: { y: 0.56 },
    });
    expect(assessPoseQuality(far)).toBe("too-far");
  });

  it("accepts a side view: shoulders overlap and the far side is partly hidden", () => {
    const side = makeFrame(0, {
      LEFT_SHOULDER: { x: 0.5, z: -0.1, visibility: 0.95 },
      RIGHT_SHOULDER: { x: 0.51, z: 0.1, visibility: 0.35 },
      LEFT_HIP: { x: 0.5, z: -0.05, visibility: 0.9 },
      RIGHT_HIP: { x: 0.51, z: 0.05, visibility: 0.3 },
    });
    expect(assessPoseQuality(side)).toBe("ok");
  });

  it("has guidance text for every status", () => {
    for (const s of ["ok", "no-person", "low-visibility", "out-of-frame", "too-far"] as const) {
      expect(describeQuality(s).length).toBeGreaterThan(0);
    }
  });
});
