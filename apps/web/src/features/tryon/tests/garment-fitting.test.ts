import { describe, expect, it } from "vitest";

import { computeTorsoFit } from "../engine/garment-fitting";
import { driveSkeleton } from "../engine/skeleton-driver";
import { makeFrame } from "./fixtures";

const SCENE = { width: 1000, height: 500 };
const CFG = { widthPadding: 1.2, heightPadding: 1.1, depthRatio: 0.3 };

describe("computeTorsoFit", () => {
  it("centres the volume between shoulders and hips and applies padding", () => {
    const fit = computeTorsoFit(driveSkeleton(makeFrame(), SCENE), CFG);
    expect(fit.position.y).toBeCloseTo((100 + -50) / 2);
    expect(fit.size.x).toBeCloseTo(200 * 1.2);
    expect(fit.size.y).toBeCloseTo(150 * 1.1);
    expect(fit.size.z).toBeCloseTo(200 * 1.2 * 0.3);
    expect(fit.rotation.z).toBeCloseTo(0, 1);
  });

  it("leans with the spine", () => {
    // Shoulders shifted right of the hips: spine leans clockwise => negative z rotation.
    const lean = makeFrame(0, { LEFT_SHOULDER: { x: 0.5 }, RIGHT_SHOULDER: { x: 0.7 } });
    expect(computeTorsoFit(driveSkeleton(lean, SCENE), CFG).rotation.z).toBeLessThan(-0.1);
  });

  it("scales with body size", () => {
    const near = makeFrame(0, { LEFT_SHOULDER: { x: 0.3 }, RIGHT_SHOULDER: { x: 0.7 } });
    const a = computeTorsoFit(driveSkeleton(makeFrame(), SCENE), CFG);
    const b = computeTorsoFit(driveSkeleton(near, SCENE), CFG);
    expect(b.size.x).toBeGreaterThan(a.size.x);
  });
});
