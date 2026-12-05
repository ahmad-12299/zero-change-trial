import { describeQuality } from "../engine/pose-quality";
import type { EngineMetrics, EngineStatus, PoseDiagnostics, PoseQualityStatus } from "../engine/types";

interface Props {
  status: EngineStatus;
  error: string | null;
  quality: PoseQualityStatus | null;
  metrics: EngineMetrics | null;
  diagnostics: PoseDiagnostics | null;
  debug: boolean;
  onDebugChange: (value: boolean) => void;
  onStart: () => void;
  onStop: () => void;
}

export function TryOnControls({
  status,
  error,
  quality,
  metrics,
  diagnostics,
  debug,
  onDebugChange,
  onStart,
  onStop,
}: Props) {
  const running = status === "running";
  return (
    <section className="controls" aria-label="Try-on controls">
      <div className="controls__row">
        {running ? (
          <button type="button" onClick={onStop}>
            Stop camera
          </button>
        ) : (
          <button type="button" onClick={onStart} disabled={status === "starting"}>
            {status === "starting" ? "Starting…" : "Start camera"}
          </button>
        )}
        <label>
          <input type="checkbox" checked={debug} onChange={(e) => onDebugChange(e.target.checked)} />
          Show skeleton
        </label>
      </div>

      {error && (
        <p className="controls__error" role="alert">
          {error}
        </p>
      )}
      {running && quality && (
        <p className={quality === "ok" ? "controls__ok" : "controls__hint"} role="status">
          {describeQuality(quality)}
        </p>
      )}
      {running && metrics && (
        <p className="controls__metrics">
          {metrics.fps.toFixed(0)} fps · detect {metrics.detectMs.toFixed(0)} ms · render{" "}
          {metrics.renderMs.toFixed(1)} ms · dropped {metrics.droppedFrames} · {diagnostics?.mode ?? "?"} thread ·{" "}
          {diagnostics?.delegate ?? "?"}
        </p>
      )}
      {running && diagnostics?.fallbackReason && (
        <p className="controls__metrics">Worker unavailable: {diagnostics.fallbackReason}</p>
      )}
      <p className="controls__privacy">Camera frames are processed on this device and never uploaded.</p>
    </section>
  );
}
