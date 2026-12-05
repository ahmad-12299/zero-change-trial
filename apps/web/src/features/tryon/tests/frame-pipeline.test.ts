import { describe, expect, it, vi } from "vitest";

import type { PipelineDeps, PipelineVideo } from "../engine/frame-pipeline";
import { FramePipeline } from "../engine/frame-pipeline";
import { PerfMetrics } from "../engine/perf-metrics";
import { LandmarkSmoother } from "../engine/smoothing";
import type { PoseFrame } from "../engine/types";
import { makeFrame } from "./fixtures";

function setup(detect: (ts: number) => Promise<PoseFrame | null>) {
  const video: PipelineVideo = { videoWidth: 640, videoHeight: 480, readyState: 4, currentTime: 0 };
  const render = vi.fn();
  const setSceneSize = vi.fn();
  const onUpdate = vi.fn();
  const onError = vi.fn();
  const smoother = new LandmarkSmoother();
  const reset = vi.spyOn(smoother, "reset");
  const deps: PipelineDeps = {
    video,
    source: { detect: (_v, ts) => detect(ts) },
    renderer: { render, setSceneSize },
    smoother,
    metrics: new PerfMetrics(),
    scheduler: { request: () => undefined, cancel: () => undefined },
    mirror: true,
    isDebug: () => false,
    onUpdate,
    onError,
  };
  const pipeline = new FramePipeline(deps);
  pipeline.start();
  const nextFrame = () => {
    video.currentTime += 1 / 30;
    return pipeline.processFrame();
  };
  return { video, render, setSceneSize, onUpdate, onError, reset, nextFrame, pipeline };
}

describe("FramePipeline", () => {
  it("renders a skeleton when the pose is good and sizes the scene from the video", async () => {
    const t = setup(() => Promise.resolve(makeFrame()));
    await t.nextFrame();
    expect(t.setSceneSize).toHaveBeenCalledWith({ width: 640, height: 480 });
    expect(t.render.mock.calls[0]?.[0]).not.toBeNull();
    expect(t.onUpdate.mock.calls[0]?.[0].quality).toBe("ok");
  });

  it("renders nothing and reports guidance when no person is found", async () => {
    const t = setup(() => Promise.resolve(null));
    await t.nextFrame();
    expect(t.render.mock.calls[0]?.[0]).toBeNull();
    expect(t.onUpdate.mock.calls[0]?.[0].quality).toBe("no-person");
  });

  it("drops frames while a detection is still running", async () => {
    let release: (f: PoseFrame | null) => void = () => undefined;
    const t = setup(() => new Promise((res) => (release = res)));
    const first = t.nextFrame();
    await t.nextFrame(); // arrives while busy
    release(makeFrame());
    await first;
    expect(t.render).toHaveBeenCalledTimes(1);
    expect(t.pipeline).toBeDefined();
  });

  it("skips a video frame it has already processed", async () => {
    const detect = vi.fn(() => Promise.resolve(makeFrame()));
    const t = setup(detect);
    await t.nextFrame();
    await t.pipeline.processFrame(); // same currentTime
    expect(detect).toHaveBeenCalledTimes(1);
  });

  it("feeds strictly increasing timestamps to the detector", async () => {
    const seen: number[] = [];
    const t = setup((ts) => {
      seen.push(ts);
      return Promise.resolve(makeFrame());
    });
    await t.nextFrame();
    await t.nextFrame();
    await t.nextFrame();
    expect(seen[1]!).toBeGreaterThan(seen[0]!);
    expect(seen[2]!).toBeGreaterThan(seen[1]!);
  });

  it("resets the smoother after tracking is lost for a while", async () => {
    const t = setup(() => Promise.resolve(null));
    await t.nextFrame();
    expect(t.reset).toHaveBeenCalled();
  });

  it("stops and reports errors from the detector", async () => {
    const t = setup(() => Promise.reject(new Error("inference failed")));
    await t.nextFrame();
    expect(t.onError).toHaveBeenCalledWith(expect.objectContaining({ message: "inference failed" }));
  });
});
