import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

import type { CameraStartResult } from "../engine/camera-manager";
import { CameraManager, mapCameraError } from "../engine/camera-manager";

export type CameraStatus = "idle" | "starting" | "active" | "error";

export function useCamera(videoRef: RefObject<HTMLVideoElement | null>) {
  const managerRef = useRef<CameraManager | null>(null);
  const [status, setStatus] = useState<CameraStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  const stop = useCallback(() => {
    managerRef.current?.stop();
    setStatus("idle");
  }, []);

  const start = useCallback(
    async (onEnded?: () => void): Promise<CameraStartResult> => {
      const video = videoRef.current;
      if (!video) throw new Error("Video element is not mounted");
      managerRef.current ??= new CameraManager();
      setStatus("starting");
      setError(null);
      try {
        const size = await managerRef.current.start(video, onEnded);
        setStatus("active");
        return size;
      } catch (err) {
        const mapped = mapCameraError(err);
        setError(mapped.message);
        setStatus("error");
        throw mapped;
      }
    },
    [videoRef],
  );

  useEffect(() => () => managerRef.current?.stop(), []);

  return { status, error, start, stop };
}
