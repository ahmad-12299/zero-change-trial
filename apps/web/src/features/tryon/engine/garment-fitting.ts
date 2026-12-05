import { ENGINE_CONFIG } from "./config";
import type { SkeletonState, Vec3 } from "./types";

export interface TorsoFitConfig {
  widthPadding: number;
  heightPadding: number;
  depthRatio: number;
}

export interface TorsoFit {
  position: Vec3;
  /** Full box size in scene pixels. */
  size: Vec3;
  /** Euler angles in radians (three.js XYZ order). */
  rotation: Vec3;
}

/**
 * Phase 1: fits a placeholder torso volume (shoulders to hips) to the body.
 * Real garment meshes (rigged GLB) will replace the box but reuse these anchors.
 */
export function computeTorsoFit(
  s: SkeletonState,
  cfg: TorsoFitConfig = ENGINE_CONFIG.torsoFit,
): TorsoFit {
  const width = s.shoulderWidth * cfg.widthPadding;
  const height = s.torsoHeight * cfg.heightPadding;
  const spineDx = s.shoulderCenter.x - s.hipCenter.x;
  const spineDy = s.shoulderCenter.y - s.hipCenter.y;

  return {
    position: {
      x: (s.shoulderCenter.x + s.hipCenter.x) / 2,
      y: (s.shoulderCenter.y + s.hipCenter.y) / 2,
      z: (s.shoulderCenter.z + s.hipCenter.z) / 2,
    },
    size: { x: width, y: height, z: width * cfg.depthRatio },
    // Up vector (0,1) rotated CCW by t is (-sin t, cos t), so the spine lean is atan2(-dx, dy).
    rotation: { x: 0, y: s.yawRad, z: Math.atan2(-spineDx, spineDy) },
  };
}
