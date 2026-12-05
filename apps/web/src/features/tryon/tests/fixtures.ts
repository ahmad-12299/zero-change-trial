import type { Landmark, PoseFrame } from "../engine/types";
import { POSE_LANDMARK, POSE_LANDMARK_COUNT } from "../engine/types";

type Patch = Partial<Record<keyof typeof POSE_LANDMARK, Partial<Landmark>>>;

const BASE: Record<string, Landmark> = {
  LEFT_SHOULDER: { x: 0.4, y: 0.3, z: 0, visibility: 1 },
  RIGHT_SHOULDER: { x: 0.6, y: 0.3, z: 0, visibility: 1 },
  LEFT_HIP: { x: 0.43, y: 0.6, z: 0, visibility: 1 },
  RIGHT_HIP: { x: 0.57, y: 0.6, z: 0, visibility: 1 },
};

/** (World landmarks assume the 1000x500 scene used by the driver tests.)
 * A person standing upright, facing the camera, in mirrored (selfie) landmark space. */
export function makeFrame(timestampMs = 0, patch: Patch = {}): PoseFrame {
  const landmarks: Landmark[] = Array.from({ length: POSE_LANDMARK_COUNT }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
    visibility: 1,
  }));
  for (const [name, index] of Object.entries(POSE_LANDMARK)) {
    const base = BASE[name];
    const override = patch[name as keyof typeof POSE_LANDMARK];
    if (base || override) landmarks[index] = { ...(base ?? landmarks[index]!), ...override };
  }
  // Metric world landmarks consistent with a 1000x500 scene (500 px per metre, y up, origin at centre).
  const worldLandmarks = landmarks.map((l) => ({
    x: (l.x - 0.5) * 2,
    y: -(l.y - 0.5),
    z: l.z * 2,
    visibility: l.visibility,
  }));
  return { timestampMs, landmarks, worldLandmarks };
}
