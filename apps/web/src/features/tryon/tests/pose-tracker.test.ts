import { describe, expect, it, vi } from "vitest";

import { createMonotonicClock, mirrorPoseFrame, toPoseFrame } from "../engine/pose-frame";
import type { PoseBackend } from "../engine/pose-tracker";
import { PoseTracker } from "../engine/pose-tracker";
import { makeFrame } from "./fixtures";

const ASSETS = { wasmBaseUrl: "/w", modelUrl: "/m" };

function backend(kind: "worker" | "main", initError?: Error): PoseBackend {
  return {
    kind,
      delegate: "CPU" as const,
      
    init: vi.fn(() => (initError ? Promise.reject(initError) : Promise.resolve())),
    detect: vi.fn(() => Promise.resolve(makeFrame())),
    dispose: vi.fn(),
  };
}

describe("PoseTracker backend selection", () => {
  it("uses the worker when it starts", async () => {
    const worker = backend("worker");
    const main = backend("main");
    const t = new PoseTracker({ assets: ASSETS, factories: { worker: () => worker, main: () => main } });
    expect(await t.init()).toBe("worker");
    expect(main.init).not.toHaveBeenCalled();
  });

  it("falls back to the main thread when the worker fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const worker = backend("worker", new Error("boom"));
    const main = backend("main");
    const t = new PoseTracker({ assets: ASSETS, factories: { worker: () => worker, main: () => main } });
    expect(await t.init()).toBe("main");
    expect(worker.dispose).toHaveBeenCalled();
    expect(t.fallbackReason).toBe("boom");
  });

  it("goes straight to the main thread when the worker is not preferred", async () => {
    const worker = backend("worker");
    const t = new PoseTracker({
      assets: ASSETS,
      preferWorker: false,
      factories: { worker: () => worker, main: () => backend("main") },
    });
    expect(await t.init()).toBe("main");
    expect(worker.init).not.toHaveBeenCalled();
  });

  it("throws when even the main thread cannot start", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const t = new PoseTracker({
      assets: ASSETS,
      factories: {
        worker: () => backend("worker", new Error("w")),
        main: () => backend("main", new Error("m")),
      },
    });
    await expect(t.init()).rejects.toThrow("m");
  });

  it("refuses to detect before init and after dispose", async () => {
    const t = new PoseTracker({
      assets: ASSETS,
      factories: { worker: () => backend("worker"), main: () => backend("main") },
    });
    const video = {} as HTMLVideoElement;
    await expect(t.detect(video, 1)).rejects.toThrow();
    await t.init();
    t.dispose();
    await expect(t.detect(video, 2)).rejects.toThrow();
  });
});

describe("pose frame helpers", () => {
  it("rejects results that are not 33 landmarks", () => {
    expect(toPoseFrame(0, [], [])).toBeNull();
    expect(toPoseFrame(0, undefined, undefined)).toBeNull();
  });

  it("defaults missing visibility to 0", () => {
    const raw = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0 }));
    expect(toPoseFrame(5, raw, raw)?.landmarks[0]?.visibility).toBe(0);
  });

  it("mirrors x and keeps everything else", () => {
    const m = mirrorPoseFrame(makeFrame(0, { LEFT_SHOULDER: { x: 0.25 } }));
    expect(m.landmarks[11]?.x).toBeCloseTo(0.75);
    expect(m.landmarks[11]?.y).toBeCloseTo(0.3);
  });

  it("produces strictly increasing timestamps even for equal clock readings", () => {
    const clock = createMonotonicClock();
    const a = clock(100);
    const b = clock(100);
    const c = clock(99);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
  });
});
