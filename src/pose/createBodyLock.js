function centerAndScale(joints = []) {
  if (!joints.length) return null;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let sumX = 0;
  let sumY = 0;
  let n = 0;
  for (const j of joints) {
    const x = Number(j?.x);
    const y = Number(j?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
    sumX += x;
    sumY += y;
    n += 1;
  }
  if (!n) return null;
  return {
    cx: sumX / n,
    cy: sumY / n,
    scale: Math.max(maxX - minX, maxY - minY),
    jointsCount: n,
  };
}

export function createBodyLock({
  acquireFrames = 8,
  releaseFrames = 6,
  minTrackedJoints = 5,
  maxCenterJump = 7,
  maxScaleDrift = 0.35,
  centerZone = null,
} = {}) {
  let locked = false;
  let acquireStreak = 0;
  let releaseStreak = 0;
  let sample = null;

  const isStable = (next, prev) => {
    if (!next || !prev) return false;
    const dx = next.cx - prev.cx;
    const dy = next.cy - prev.cy;
    const centerJump = Math.sqrt(dx * dx + dy * dy);
    const baseScale = Math.max(1, prev.scale);
    const scaleDrift = Math.abs(next.scale - prev.scale) / baseScale;
    return centerJump <= maxCenterJump && scaleDrift <= maxScaleDrift;
  };

  const inCenterZone = (next) => {
    if (!next || !centerZone) return true;
    const minX = Number.isFinite(centerZone.minX) ? centerZone.minX : 0;
    const maxX = Number.isFinite(centerZone.maxX) ? centerZone.maxX : 100;
    const minY = Number.isFinite(centerZone.minY) ? centerZone.minY : 0;
    const maxY = Number.isFinite(centerZone.maxY) ? centerZone.maxY : 100;
    return next.cx >= minX && next.cx <= maxX && next.cy >= minY && next.cy <= maxY;
  };

  return {
    reset() {
      locked = false;
      acquireStreak = 0;
      releaseStreak = 0;
      sample = null;
    },
    update(joints = []) {
      const next = centerAndScale(joints);
      const enoughJoints = (next?.jointsCount || 0) >= minTrackedJoints;
      const inCenter = inCenterZone(next);
      const stable = enoughJoints && inCenter && (!sample || isStable(next, sample));
      if (next) sample = next;

      if (!locked) {
        acquireStreak = stable ? acquireStreak + 1 : Math.max(0, acquireStreak - 1);
        releaseStreak = 0;
        if (acquireStreak >= acquireFrames) {
          locked = true;
          releaseStreak = 0;
        }
      } else if (!stable) {
        releaseStreak += 1;
        if (releaseStreak >= releaseFrames) {
          locked = false;
          acquireStreak = 0;
          releaseStreak = 0;
        }
      } else {
        releaseStreak = 0;
      }

      return {
        locked,
        acquireStreak,
        releaseStreak,
        inCenter,
      };
    },
  };
}
