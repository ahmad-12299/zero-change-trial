import { describe, expect, it } from "vitest";

import { PerfMetrics } from "../engine/perf-metrics";

describe("PerfMetrics", () => {
  it("computes fps over the window", () => {
    let t = 0;
    const m = new PerfMetrics(1000, () => t);
    for (let i = 0; i < 31; i++) {
      t = i * (1000 / 30);
      m.recordFrame();
    }
    expect(m.snapshot().fps).toBeCloseTo(30, 0);
  });

  it("drops frames that left the window", () => {
    let t = 0;
    const m = new PerfMetrics(1000, () => t);
    m.recordFrame();
    t = 5000;
    expect(m.snapshot().fps).toBe(0);
  });

  it("smooths timings and counts dropped frames", () => {
    const m = new PerfMetrics();
    m.recordDetect(10);
    m.recordDetect(20);
    m.recordDropped();
    const s = m.snapshot();
    expect(s.detectMs).toBeCloseTo(12);
    expect(s.droppedFrames).toBe(1);
  });
});
