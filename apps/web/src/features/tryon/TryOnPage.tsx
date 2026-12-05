import { CameraView } from "./components/CameraView";
import { LoadingOverlay } from "./components/LoadingOverlay";
import { TryOnCanvas } from "./components/TryOnCanvas";
import { TryOnControls } from "./components/TryOnControls";
import { useTryOnEngine } from "./hooks/useTryOnEngine";

export function TryOnPage() {
  const engine = useTryOnEngine();
  const aspect = engine.videoSize ? `${engine.videoSize.width} / ${engine.videoSize.height}` : "16 / 9";

  return (
    <main className="page">
      <h1>Zero Change Trial</h1>
      <div className="stage" style={{ aspectRatio: aspect }}>
        <CameraView ref={engine.videoRef} />
        <TryOnCanvas ref={engine.canvasRef} />
        {engine.status === "starting" && <LoadingOverlay message="Starting camera and loading the pose model…" />}
        {engine.status === "idle" && <LoadingOverlay message="Press “Start camera” to begin." />}
      </div>
      <TryOnControls
        status={engine.status}
        error={engine.error}
        quality={engine.quality}
        metrics={engine.metrics}
        diagnostics={engine.diagnostics}
        debug={engine.debug}
        onDebugChange={engine.setDebug}
        onStart={() => void engine.start()}
        onStop={engine.stop}
      />
    </main>
  );
}
