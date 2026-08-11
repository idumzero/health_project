export const STABILITY_PRESETS = {
  fast: {
    id: "fast",
    label: "빠름",
    bodyLock: {
      acquireFrames: 3,
      releaseFrames: 10,
      minTrackedJoints: 3,
      maxCenterJump: 14,
      maxScaleDrift: 0.55,
      centerZone: { minX: 2, maxX: 98, minY: 2, maxY: 99 },
    },
    analysisFrameJumpMax: 28,
    bench: {
      phaseStableMs: 130,
      frameJumpMax: 24,
      bodyLock: {
        acquireFrames: 3,
        releaseFrames: 10,
        minTrackedJoints: 3,
        maxCenterJump: 14,
        maxScaleDrift: 0.55,
        centerZone: { minX: 2, maxX: 98, minY: 2, maxY: 99 },
      },
    },
  },
  balanced: {
    id: "balanced",
    label: "균형",
    bodyLock: {
      acquireFrames: 4,
      releaseFrames: 12,
      minTrackedJoints: 3,
      maxCenterJump: 12,
      maxScaleDrift: 0.5,
      centerZone: { minX: 5, maxX: 95, minY: 3, maxY: 98 },
    },
    analysisFrameJumpMax: 24,
    bench: {
      phaseStableMs: 140,
      frameJumpMax: 22,
      bodyLock: {
        acquireFrames: 4,
        releaseFrames: 12,
        minTrackedJoints: 3,
        maxCenterJump: 12,
        maxScaleDrift: 0.5,
        centerZone: { minX: 5, maxX: 95, minY: 4, maxY: 98 },
      },
    },
  },
  stable: {
    id: "stable",
    label: "안정",
    bodyLock: {
      acquireFrames: 6,
      releaseFrames: 14,
      minTrackedJoints: 4,
      maxCenterJump: 10,
      maxScaleDrift: 0.45,
      centerZone: { minX: 8, maxX: 92, minY: 5, maxY: 97 },
    },
    analysisFrameJumpMax: 20,
    bench: {
      phaseStableMs: 180,
      frameJumpMax: 20,
      bodyLock: {
        acquireFrames: 5,
        releaseFrames: 12,
        minTrackedJoints: 3,
        maxCenterJump: 11,
        maxScaleDrift: 0.48,
        centerZone: { minX: 8, maxX: 92, minY: 6, maxY: 97 },
      },
    },
  },
};

export const STABILITY_PRESET_ORDER = ["fast", "balanced", "stable"];
