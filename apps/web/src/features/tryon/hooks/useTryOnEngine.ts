import { useCallback, useEffect, useRef, useState } from "react";

import { ENGINE_CONFIG } from "../engine/config";
import { FramePipeline, createVideoScheduler } from "../engine/frame-pipeline";
import { PerfMetrics } from "../engine/perf-metrics";
import { TryOnRenderer } from "../engine/renderer";
import { LandmarkSmoother } from "../engine/smoothing";
import type { EngineMetrics, EngineStatus, PoseQualityStatus } from "../engine/types";
import { useCamera } from "./useCamera";
import { usePoseTracking } from "./usePoseTracking";

const MIRROR = true; // selfie view

export function useTryOnEngine() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { start: startCamera, stop: stopCamera } = useCamera(videoRef);
  const { diagnostics, load: loadTracker, unload: unloadTracker } = usePoseTracking();

  const [status, setStatus] = useState<EngineStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [quality, setQuality] = useState<PoseQualityStatus | null>(null);
  const [metrics, setMetrics] = useState<EngineMetrics | null>(null);
  const [videoSize, setVideoSize] = useState<{ width: number; height: number } | null>(null);
  const [debug, setDebug] = useState(true);

  const debugRef = useRef(debug);
  const pipelineRef = useRef<FramePipeline | null>(null);
  const rendererRef = useRef<TryOnRenderer | null>(null);
  const observerRef = useRef<ResizeObserver | null>(null);
  const startingRef = useRef(false);
  const runIdRef = useRef(0); // invalidates an in-flight start() when stop()/unmount happens

  useEffect(() => {
    debugRef.current = debug;
  }, [debug]);

  const teardown = useCallback(() => {
    runIdRef.current += 1;
    pipelineRef.current?.stop();
    pipelineRef.current = null;
    observerRef.current?.disconnect();
    observerRef.current = null;
    rendererRef.current?.dispose();
    rendererRef.current = null;
    stopCamera();
    unloadTracker();
  }, [stopCamera, unloadTracker]);

  const stop = useCallback(() => {
    teardown();
    setStatus("idle");
    setQuality(null);
    setMetrics(null);
    setVideoSize(null);
  }, [teardown]);

  const start = useCallback(async () => {
    if (startingRef.current || pipelineRef.current) return;
    startingRef.current = true;
    const runId = ++runIdRef.current;
    const cancelled = () => runIdRef.current !== runId;
    setStatus("starting");
    setError(null);

    try {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) throw new Error("Try-on view is not mounted");

      const renderer = new TryOnRenderer(canvas);
      rendererRef.current = renderer;

      const size = await startCamera(() => {
        setError("The camera was disconnected.");
        setStatus("error");
        teardown();
      });
      if (cancelled()) return;
      setVideoSize(size);

      const tracker = await loadTracker();
      if (cancelled()) return;

      const observer = new ResizeObserver(() =>
        renderer.resize(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio),
      );
      observer.observe(canvas);
      observerRef.current = observer;
      renderer.resize(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio);
      renderer.setSceneSize(size);

      const pipeline = new FramePipeline({
        video,
        source: tracker,
        renderer,
        smoother: new LandmarkSmoother(),
        metrics: new PerfMetrics(ENGINE_CONFIG.pipeline.metricsWindowMs),
        scheduler: createVideoScheduler(video),
        mirror: MIRROR,
        isDebug: () => debugRef.current,
        onUpdate: (u) => {
          setQuality(u.quality);
          setMetrics(u.metrics);
        },
        onError: (err) => {
          setError(err.message);
          setStatus("error");
          teardown();
        },
      });
      pipelineRef.current = pipeline;
      pipeline.start();
      setStatus("running");
    } catch (err) {
      if (!cancelled()) {
        teardown();
        setError(err instanceof Error ? err.message : "Could not start the try-on.");
        setStatus("error");
      }
    } finally {
      startingRef.current = false;
    }
  }, [startCamera, loadTracker, teardown]);

  useEffect(() => teardown, [teardown]);

  return { videoRef, canvasRef, status, error, quality, metrics, diagnostics, videoSize, debug, setDebug, start, stop };
}
