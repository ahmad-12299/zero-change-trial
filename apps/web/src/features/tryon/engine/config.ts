/** Every tunable number of the try-on engine lives here so tuning never touches logic. */
export const ENGINE_CONFIG = {
  /** One Euro filter. Higher beta = less lag on fast motion; lower minCutoff = less jitter at rest. */
  smoothing: { minCutoff: 1.5, beta: 20, dCutoff: 1.0 },
  quality: {
    /** The better shoulder and the better hip must reach this visibility (side views hide the far ones). */
    minVisibility: 0.6,
    /** Even the hidden far-side landmarks must stay above this, or the pose is garbage. */
    minVisibilityFloor: 0.2,
    /** Tolerance outside [0,1] before a landmark counts as out of frame. */
    frameMargin: 0.02,
    /** Shoulder-centre to hip-centre distance (fraction of frame) below which the user is too far.
     *  Torso height does not shrink when the body turns sideways, unlike shoulder width. */
    minTorsoHeight: 0.12,
  },
  /** After this long without a good pose the smoother forgets its history (no sliding in from the past). */
  trackingLossResetMs: 600,
  torsoFit: { widthPadding: 1.25, heightPadding: 1.15, depthRatio: 0.3 },
  pipeline: { uiEmitIntervalMs: 250, metricsWindowMs: 1000 },
  tracker: { workerInitTimeoutMs: 15_000 },
  /** Yaw beyond this is unreliable with a single RGB camera, so we clamp instead of trusting it. */
  maxYawRad: 1.2,
} as const;
