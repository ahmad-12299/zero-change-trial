import type { Ref } from "react";

export function TryOnCanvas({ ref }: { ref: Ref<HTMLCanvasElement> }) {
  return <canvas ref={ref} className="stage__canvas" aria-label="Garment overlay" />;
}
