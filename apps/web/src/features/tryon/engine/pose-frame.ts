import type { Landmark, PoseFrame } from "./types";
import { POSE_LANDMARK_COUNT } from "./types";

export function lm(frame: PoseFrame, index: number): Landmark {
  const l = frame.landmarks[index];
  if (!l) throw new RangeError(`Landmark ${index} missing from pose frame`);
  return l;
}

export function worldLm(frame: PoseFrame, index: number): Landmark {
  const l = frame.worldLandmarks[index];
  if (!l) throw new RangeError(`World landmark ${index} missing from pose frame`);
  return l;
}

interface RawLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

function normalize(raw: readonly RawLandmark[]): Landmark[] {
  return raw.map((l) => ({ x: l.x, y: l.y, z: l.z, visibility: l.visibility ?? 0 }));
}

/** Converts MediaPipe output into our plain structure. Returns null for anything unusable. */
export function toPoseFrame(
  timestampMs: number,
  landmarks: readonly RawLandmark[] | undefined,
  worldLandmarks: readonly RawLandmark[] | undefined,
): PoseFrame | null {
  if (!landmarks || landmarks.length !== POSE_LANDMARK_COUNT) return null;
  const world =
    worldLandmarks && worldLandmarks.length === POSE_LANDMARK_COUNT ? worldLandmarks : landmarks;
  return { timestampMs, landmarks: normalize(landmarks), worldLandmarks: normalize(world) };
}

/** Mirrors left/right so the overlay lines up with a CSS-mirrored (selfie) video. */
export function mirrorPoseFrame(frame: PoseFrame): PoseFrame {
  return {
    timestampMs: frame.timestampMs,
    landmarks: frame.landmarks.map((l) => ({ ...l, x: 1 - l.x })),
    worldLandmarks: frame.worldLandmarks.map((l) => ({ ...l, x: -l.x })),
  };
}

/** MediaPipe rejects equal or decreasing timestamps; this guarantees strictly increasing integers. */
export function createMonotonicClock(): (nowMs: number) => number {
  let last = -1;
  return (nowMs) => {
    last = Math.max(last + 1, Math.round(nowMs));
    return last;
  };
}
