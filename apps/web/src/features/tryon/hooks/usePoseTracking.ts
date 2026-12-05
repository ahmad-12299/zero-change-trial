import { useCallback, useEffect, useRef, useState } from "react";

import { getPoseAssets, isWorkerEnabled } from "../../../shared/config/env";
import { PoseTracker } from "../engine/pose-tracker";
import type { PoseDiagnostics } from "../engine/types";

export function usePoseTracking() {
  const trackerRef = useRef<PoseTracker | null>(null);
  const [diagnostics, setDiagnostics] = useState<PoseDiagnostics | null>(null);

  const load = useCallback(async (): Promise<PoseTracker> => {
    if (trackerRef.current?.mode) return trackerRef.current;
    const tracker = new PoseTracker({ assets: getPoseAssets(), preferWorker: isWorkerEnabled() });
    trackerRef.current = tracker;
    try {
      await tracker.init();
      setDiagnostics(tracker.diagnostics);
    } catch (err) {
      tracker.dispose();
      if (trackerRef.current === tracker) trackerRef.current = null;
      throw err;
    }
    return tracker;
  }, []);

  const unload = useCallback(() => {
    trackerRef.current?.dispose();
    trackerRef.current = null;
    setDiagnostics(null);
  }, []);

  useEffect(() => () => trackerRef.current?.dispose(), []);

  return { diagnostics, load, unload };
}
