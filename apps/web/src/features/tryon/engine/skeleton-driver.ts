import { ENGINE_CONFIG } from "./config";
import { lm, worldLm } from "./pose-frame";
import type { JointName, Landmark, PoseFrame, SceneSize, SkeletonState, Vec3 } from "./types";
import { JOINT_LANDMARKS, JOINT_NAMES, POSE_LANDMARK } from "./types";

const mid = (a: Vec3, b: Vec3): Vec3 => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
  z: (a.z + b.z) / 2,
});

const dist = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/**
 * Converts a (smoothed, already mirrored) pose into scene space.
 * Scene: origin = video centre, +x right, +y up, +z towards camera, 1 unit = 1 video pixel.
 */
export function driveSkeleton(frame: PoseFrame, scene: SceneSize): SkeletonState {
  const toScene = (l: Landmark): Vec3 => ({
    x: (l.x - 0.5) * scene.width,
    y: (0.5 - l.y) * scene.height,
    z: -l.z * scene.width, // MediaPipe: smaller z = closer to camera
  });

  const joints = {} as Record<JointName, Vec3>;
  for (const name of JOINT_NAMES) joints[name] = toScene(lm(frame, JOINT_LANDMARKS[name]));

  const { leftShoulder: ls, rightShoulder: rs, leftHip: lh, rightHip: rh } = joints;
  const shoulderCenter = mid(ls, rs);
  const hipCenter = mid(lh, rh);

  // Shoulder vector points +x when facing the camera. Rotating +x by theta about +y gives
  // (cos t, 0, -sin t), hence yaw = atan2(-vz, vx).
  const vx = rs.x - ls.x;
  const vy = rs.y - ls.y;
  const vz = rs.z - ls.z;
  const maxYaw = ENGINE_CONFIG.maxYawRad;

  // Body size must not change when the person turns. Image-space z is noisy (and amplified by the
  // video width), so the shoulder width comes from MediaPipe's metric world landmarks (metres,
  // rotation-invariant) and is converted to pixels with the torso height as the ruler.
  const wls = worldLm(frame, POSE_LANDMARK.LEFT_SHOULDER);
  const wrs = worldLm(frame, POSE_LANDMARK.RIGHT_SHOULDER);
  const wlh = worldLm(frame, POSE_LANDMARK.LEFT_HIP);
  const wrh = worldLm(frame, POSE_LANDMARK.RIGHT_HIP);
  const worldShoulderWidth = Math.hypot(wrs.x - wls.x, wrs.y - wls.y, wrs.z - wls.z);
  const worldTorso = Math.hypot(
    (wls.x + wrs.x) / 2 - (wlh.x + wrh.x) / 2,
    (wls.y + wrs.y) / 2 - (wlh.y + wrh.y) / 2,
  );
  const torsoPx = Math.hypot(shoulderCenter.x - hipCenter.x, shoulderCenter.y - hipCenter.y);
  const pixelsPerMetre = worldTorso > 1e-3 ? torsoPx / worldTorso : 0;
  const shoulderWidth =
    pixelsPerMetre > 0 ? worldShoulderWidth * pixelsPerMetre : dist(ls, rs); // fallback: image space

  return {
    timestampMs: frame.timestampMs,
    joints,
    shoulderCenter,
    hipCenter,
    shoulderWidth,
    torsoHeight: torsoPx,
    rollRad: Math.atan2(vy, vx),
    yawRad: Math.max(-maxYaw, Math.min(maxYaw, Math.atan2(-vz, vx))),
  };
}
