import { ENGINE_CONFIG } from "./config";
import { lm } from "./pose-frame";
import type { Landmark, PoseFrame, PoseQualityStatus } from "./types";
import { POSE_LANDMARK } from "./types";

export interface QualityConfig {
  minVisibility: number;
  minVisibilityFloor: number;
  frameMargin: number;
  minTorsoHeight: number;
}

/**
 * Decides whether a pose is good enough to fit a garment. Never fit garbage.
 * Works for side views: one clear shoulder and one clear hip are enough, because the far side is
 * hidden behind the body when the person turns.
 */
export function assessPoseQuality(
  frame: PoseFrame | null,
  cfg: QualityConfig = ENGINE_CONFIG.quality,
): PoseQualityStatus {
  if (!frame) return "no-person";
  const ls = lm(frame, POSE_LANDMARK.LEFT_SHOULDER);
  const rs = lm(frame, POSE_LANDMARK.RIGHT_SHOULDER);
  const lh = lm(frame, POSE_LANDMARK.LEFT_HIP);
  const rh = lm(frame, POSE_LANDMARK.RIGHT_HIP);
  const torso: Landmark[] = [ls, rs, lh, rh];

  const lo = -cfg.frameMargin;
  const hi = 1 + cfg.frameMargin;
  if (torso.some((l) => l.x < lo || l.x > hi || l.y < lo || l.y > hi)) return "out-of-frame";

  const bestShoulder = Math.max(ls.visibility, rs.visibility);
  const bestHip = Math.max(lh.visibility, rh.visibility);
  const worst = Math.min(...torso.map((l) => l.visibility));
  if (bestShoulder < cfg.minVisibility || bestHip < cfg.minVisibility || worst < cfg.minVisibilityFloor) {
    return "low-visibility";
  }

  const torsoHeight = Math.hypot(
    (ls.x + rs.x) / 2 - (lh.x + rh.x) / 2,
    (ls.y + rs.y) / 2 - (lh.y + rh.y) / 2,
  );
  if (torsoHeight < cfg.minTorsoHeight) return "too-far";
  return "ok";
}

const GUIDANCE: Record<PoseQualityStatus, string> = {
  ok: "Tracking",
  "no-person": "No person detected. Step into the camera view.",
  "low-visibility": "Make sure your shoulders and hips are visible and well lit.",
  "out-of-frame": "Step back so your whole upper body fits in the frame.",
  "too-far": "Move a little closer to the camera.",
};

export function describeQuality(status: PoseQualityStatus): string {
  return GUIDANCE[status];
}
