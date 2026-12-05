// Pure TypeScript: no React, no DOM-only types beyond Transferable/ImageBitmap in the worker protocol.

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** One MediaPipe landmark. Normalized image space: x,y in [0,1], z ~ same scale as x (smaller = closer). */
export interface Landmark {
  x: number;
  y: number;
  z: number;
  visibility: number;
}

export interface PoseFrame {
  /** Strictly increasing, in ms (MediaPipe requirement). */
  timestampMs: number;
  /** 33 landmarks, normalized image coordinates. */
  landmarks: Landmark[];
  /** 33 landmarks, metric coordinates (metres, origin at hip centre). */
  worldLandmarks: Landmark[];
}

export const POSE_LANDMARK_COUNT = 33;

export const POSE_LANDMARK = {
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
} as const;

export const JOINT_NAMES = [
  "leftShoulder",
  "rightShoulder",
  "leftElbow",
  "rightElbow",
  "leftWrist",
  "rightWrist",
  "leftHip",
  "rightHip",
  "leftKnee",
  "rightKnee",
  "leftAnkle",
  "rightAnkle",
] as const;
export type JointName = (typeof JOINT_NAMES)[number];

export const JOINT_LANDMARKS: Record<JointName, number> = {
  leftShoulder: POSE_LANDMARK.LEFT_SHOULDER,
  rightShoulder: POSE_LANDMARK.RIGHT_SHOULDER,
  leftElbow: POSE_LANDMARK.LEFT_ELBOW,
  rightElbow: POSE_LANDMARK.RIGHT_ELBOW,
  leftWrist: POSE_LANDMARK.LEFT_WRIST,
  rightWrist: POSE_LANDMARK.RIGHT_WRIST,
  leftHip: POSE_LANDMARK.LEFT_HIP,
  rightHip: POSE_LANDMARK.RIGHT_HIP,
  leftKnee: POSE_LANDMARK.LEFT_KNEE,
  rightKnee: POSE_LANDMARK.RIGHT_KNEE,
  leftAnkle: POSE_LANDMARK.LEFT_ANKLE,
  rightAnkle: POSE_LANDMARK.RIGHT_ANKLE,
};

/** Bone pairs used by the debug skeleton overlay. */
export const BONES: ReadonlyArray<readonly [JointName, JointName]> = [
  ["leftShoulder", "rightShoulder"],
  ["leftShoulder", "leftHip"],
  ["rightShoulder", "rightHip"],
  ["leftHip", "rightHip"],
  ["leftShoulder", "leftElbow"],
  ["leftElbow", "leftWrist"],
  ["rightShoulder", "rightElbow"],
  ["rightElbow", "rightWrist"],
  ["leftHip", "leftKnee"],
  ["leftKnee", "leftAnkle"],
  ["rightHip", "rightKnee"],
  ["rightKnee", "rightAnkle"],
];

export interface SceneSize {
  width: number;
  height: number;
}

/**
 * Body state in scene space: origin = video centre, +x right, +y up, +z towards the camera,
 * 1 unit = 1 video pixel. Angles in radians.
 */
export interface SkeletonState {
  timestampMs: number;
  joints: Record<JointName, Vec3>;
  shoulderCenter: Vec3;
  hipCenter: Vec3;
  shoulderWidth: number;
  torsoHeight: number;
  /** Tilt of the shoulder line, CCW positive. */
  rollRad: number;
  /** Body turn about the vertical axis; 0 = facing the camera. */
  yawRad: number;
}

export type PoseQualityStatus =
  | "ok"
  | "no-person"
  | "low-visibility"
  | "out-of-frame"
  | "too-far";

export type PoseDelegate = "GPU" | "CPU";

export interface PoseAssets {
  wasmBaseUrl: string;
  modelUrl: string;
  /** Force one delegate (for diagnosis). Default: try CPU, fall back to GPU. */
  delegate?: PoseDelegate;
}

export interface PoseDiagnostics {
  mode: PoseBackendKind;
  delegate: PoseDelegate | null;
  /** Why the worker could not be used, if we fell back to the main thread. */
  fallbackReason: string | null;
}

export type PoseBackendKind = "worker" | "main";

export type WorkerRequest =
  | { type: "init"; assets: PoseAssets }
  | { type: "detect"; id: number; bitmap: ImageBitmap; timestampMs: number };

export type WorkerResponse =
  | { type: "ready"; delegate: PoseDelegate }
  | { type: "result"; id: number; frame: PoseFrame | null }
  | { type: "error"; id?: number; message: string };

export type EngineStatus = "idle" | "starting" | "running" | "error";

export interface EngineMetrics {
  fps: number;
  detectMs: number;
  renderMs: number;
  droppedFrames: number;
}
