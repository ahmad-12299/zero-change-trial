import { describe, expect, it } from "vitest";

import { LandmarkSmoother, OneEuroFilter } from "../engine/smoothing";
import { makeFrame } from "./fixtures";

const CFG = { minCutoff: 1.5, beta: 20, dCutoff: 1 };

describe("OneEuroFilter", () => {
  it("returns the first value unchanged", () => {
    expect(new OneEuroFilter(CFG).filter(0.7, 0)).toBe(0.7);
  });

  it("reduces jitter around a stationary value", () => {
    const f = new OneEuroFilter(CFG);
    const rawNoise: number[] = [];
    const smoothNoise: number[] = [];
    for (let i = 0; i < 120; i++) {
      const noisy = 0.5 + (i % 2 === 0 ? 0.004 : -0.004);
      const out = f.filter(noisy, i / 30);
      if (i > 30) {
        rawNoise.push(Math.abs(noisy - 0.5));
        smoothNoise.push(Math.abs(out - 0.5));
      }
    }
    const avg = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
    expect(avg(smoothNoise)).toBeLessThan(avg(rawNoise) / 3);
  });

  it("follows fast motion with little lag", () => {
    const f = new OneEuroFilter(CFG);
    let out = 0;
    for (let i = 0; i < 30; i++) out = f.filter(i * 0.03, i / 30); // 0.9 units/s
    expect(Math.abs(out - 29 * 0.03)).toBeLessThan(0.05);
  });

  it("ignores duplicate or backwards timestamps", () => {
    const f = new OneEuroFilter(CFG);
    f.filter(0.2, 1);
    const held = f.filter(0.9, 1);
    expect(held).toBe(0.2);
    expect(Number.isFinite(f.filter(0.9, 0.5))).toBe(true);
  });
});

describe("LandmarkSmoother", () => {
  it("smooths all 33 landmarks and keeps visibility untouched", () => {
    const s = new LandmarkSmoother(CFG);
    const out = s.smooth(makeFrame(0));
    expect(out.landmarks).toHaveLength(33);
    expect(out.worldLandmarks).toHaveLength(33);
    expect(out.landmarks[11]?.visibility).toBe(1);
  });

  it("reset() forgets history", () => {
    const s = new LandmarkSmoother(CFG);
    s.smooth(makeFrame(0));
    s.reset();
    const moved = makeFrame(1000, { LEFT_SHOULDER: { x: 0.9 } });
    expect(s.smooth(moved).landmarks[11]?.x).toBe(0.9);
  });
});
