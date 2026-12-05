import { describe, expect, it } from "vitest";

import { driveSkeleton } from "../engine/skeleton-driver";
import { makeFrame } from "./fixtures";

const SCENE = { width: 1000, height: 500 };

describe("driveSkeleton", () => {
  it("maps normalized coordinates to centred scene pixels with +y up", () => {
    const s = driveSkeleton(makeFrame(), SCENE);
    expect(s.joints.leftShoulder.x).toBeCloseTo(-100); // (0.4-0.5)*1000
    expect(s.joints.rightShoulder.x).toBeCloseTo(100);
    expect(s.joints.leftShoulder.y).toBeCloseTo(100); // (0.5-0.3)*500
    expect(s.joints.leftHip.y).toBeCloseTo(-50);
  });

  it("computes torso metrics for a frontal pose", () => {
    const s = driveSkeleton(makeFrame(), SCENE);
    expect(s.shoulderWidth).toBeCloseTo(200);
    expect(s.torsoHeight).toBeCloseTo(150);
    expect(s.rollRad).toBeCloseTo(0);
    expect(s.yawRad).toBeCloseTo(0);
  });

  it("measures roll when the right shoulder is higher", () => {
    const tilted = makeFrame(0, { RIGHT_SHOULDER: { y: 0.2 } }); // higher on screen = larger scene y
    expect(driveSkeleton(tilted, SCENE).rollRad).toBeGreaterThan(0.1);
  });

  it("measures yaw when the right shoulder moves away from the camera", () => {
    // Larger MediaPipe z = further away; right shoulder further => body turned, yaw > 0.
    const turned = makeFrame(0, { RIGHT_SHOULDER: { z: 0.1 } });
    expect(driveSkeleton(turned, SCENE).yawRad).toBeGreaterThan(0.2);
  });

  it("keeps the body width constant when turning sideways, even with noisy image depth", () => {
    const front = driveSkeleton(makeFrame(), SCENE);
    // Side view: shoulders overlap on screen, huge (wrong) image z, true metric width unchanged (0.4 m).
    const side = makeFrame(0, {
      LEFT_SHOULDER: { x: 0.49, z: -0.4 },
      RIGHT_SHOULDER: { x: 0.51, z: 0.4 },
    });
    side.worldLandmarks[11] = { x: 0, y: 0.2, z: -0.2, visibility: 1 };
    side.worldLandmarks[12] = { x: 0, y: 0.2, z: 0.2, visibility: 1 };
    const turned = driveSkeleton(side, SCENE);
    expect(turned.shoulderWidth).toBeCloseTo(front.shoulderWidth, 0);
  });

  it("clamps unreliable extreme yaw", () => {
    const extreme = makeFrame(0, { RIGHT_SHOULDER: { x: 0.41, z: 5 } });
    expect(Math.abs(driveSkeleton(extreme, SCENE).yawRad)).toBeLessThanOrEqual(1.2);
  });
});
