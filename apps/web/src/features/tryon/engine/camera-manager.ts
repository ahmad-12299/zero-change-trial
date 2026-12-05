export type CameraErrorCode =
  | "insecure-context"
  | "unsupported"
  | "permission-denied"
  | "not-found"
  | "in-use"
  | "overconstrained"
  | "unknown";

export class CameraError extends Error {
  constructor(
    readonly code: CameraErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "CameraError";
  }
}

const MESSAGES: Record<CameraErrorCode, string> = {
  "insecure-context": "The camera needs HTTPS (or localhost).",
  unsupported: "This browser does not support camera access.",
  "permission-denied": "Camera permission was denied. Allow camera access in the browser and retry.",
  "not-found": "No camera was found on this device.",
  "in-use": "The camera is being used by another application.",
  overconstrained: "The camera could not satisfy the requested settings.",
  unknown: "The camera could not be started.",
};

export function mapCameraError(err: unknown): CameraError {
  if (err instanceof CameraError) return err;
  const name = typeof err === "object" && err !== null && "name" in err ? String(err.name) : "";
  const code: CameraErrorCode =
    name === "NotAllowedError" || name === "SecurityError"
      ? "permission-denied"
      : name === "NotFoundError" || name === "DevicesNotFoundError"
        ? "not-found"
        : name === "NotReadableError" || name === "TrackStartError" || name === "AbortError"
          ? "in-use"
          : name === "OverconstrainedError"
            ? "overconstrained"
            : "unknown";
  return new CameraError(code, MESSAGES[code]);
}

const DEFAULT_CONSTRAINTS: MediaStreamConstraints = {
  audio: false, // we never record sound
  video: {
    facingMode: "user",
    width: { ideal: 640 },
    height: { ideal: 480 },
    frameRate: { ideal: 30 },
  },
};

export interface CameraStartResult {
  width: number;
  height: number;
}

export class CameraManager {
  private stream: MediaStream | null = null;
  private video: HTMLVideoElement | null = null;

  async start(
    video: HTMLVideoElement,
    onEnded?: () => void,
    constraints: MediaStreamConstraints = DEFAULT_CONSTRAINTS,
  ): Promise<CameraStartResult> {
    this.stop();
    if (!globalThis.isSecureContext) throw new CameraError("insecure-context", MESSAGES["insecure-context"]);
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new CameraError("unsupported", MESSAGES.unsupported);
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia(constraints);
    } catch (err) {
      throw mapCameraError(err);
    }

    this.stream = stream;
    this.video = video;
    for (const track of stream.getVideoTracks()) {
      track.addEventListener("ended", () => onEnded?.(), { once: true });
    }

    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    try {
      await video.play();
      if (video.videoWidth === 0) await waitForMetadata(video);
    } catch (err) {
      this.stop();
      throw mapCameraError(err);
    }
    return { width: video.videoWidth, height: video.videoHeight };
  }

  /** Releases the camera (turns the hardware light off). Safe to call repeatedly. */
  stop(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (this.video) this.video.srcObject = null;
    this.video = null;
  }
}

function waitForMetadata(video: HTMLVideoElement, timeoutMs = 5000): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Camera produced no video")), timeoutMs);
    video.addEventListener(
      "loadedmetadata",
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });
}
