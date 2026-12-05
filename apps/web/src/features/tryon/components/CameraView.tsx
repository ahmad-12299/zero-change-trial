import type { Ref } from "react";

export function CameraView({ ref }: { ref: Ref<HTMLVideoElement> }) {
  // CSS mirrors the video (selfie view); the pipeline mirrors landmark x in maths so the overlay matches.
  return <video ref={ref} className="stage__video" playsInline muted aria-label="Camera preview" />;
}
