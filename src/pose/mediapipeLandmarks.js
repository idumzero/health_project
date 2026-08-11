/**
 * MediaPipe Pose Landmarker 33점 → 앱 가이드 관절 매핑
 * 좌표는 정규화 0~1 → 화면 % (0~100)
 *
 * 주의: 네이티브 플러그인은 visibility를 `orElse(0f)`로 내보낸다.
 * MediaPipe Tasks PoseLandmarker는 visibility를 비워서 주는 경우가 많아
 * 전부 0으로 도착할 수 있다. 따라서 visibility를 필수 조건으로 쓰지 않고,
 * 값이 실제로 들어온 경우에만 보조 지표로 쓴다.
 *
 * MP index: https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker
 */

const MP = {
  nose: 0,
  leftEye: 2,
  rightEye: 5,
  leftShoulder: 11,
  rightShoulder: 12,
  leftElbow: 13,
  rightElbow: 14,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
  leftKnee: 25,
  rightKnee: 26,
  leftAnkle: 27,
  rightAnkle: 28,
};

/** 인식 품질 판단에 쓰는 몸통·팔 핵심 점 */
const CORE_INDICES = [11, 12, 13, 14, 15, 16, 23, 24];

/** visibility 값이 실제로 채워져 도착했는지 */
export function hasVisibilityInfo(landmarks) {
  if (!landmarks?.length) return false;
  for (const p of landmarks) {
    if (typeof p?.visibility === "number" && p.visibility > 0) return true;
  }
  return false;
}

// 실사용: visibility가 낮아도 쉽게 끊기지 않게
const ANALYSIS_VISIBILITY_MIN = 0.28;
const ANALYSIS_KEYPOINTS = [
  { idx: MP.leftShoulder, label: "왼쪽 어깨" },
  { idx: MP.rightShoulder, label: "오른쪽 어깨" },
  { idx: MP.leftHip, label: "왼쪽 골반" },
  { idx: MP.rightHip, label: "오른쪽 골반" },
];

function pointDist(a, b) {
  if (!a || !b) return 0;
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function jointsById(joints = []) {
  return Object.fromEntries(joints.map((j) => [j.id, j]));
}

function segmentsCross2d(a, b, c, d) {
  if (!a || !b || !c || !d) return false;
  const cross = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const d1 = cross(a, b, c);
  const d2 = cross(a, b, d);
  const d3 = cross(c, d, a);
  const d4 = cross(c, d, b);
  return (
    ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) &&
    ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))
  );
}

function hasSkeletonTwist(joints, viewId) {
  if (!joints?.length) return false;
  const byId = jointsById(joints);

  if (viewId === "side") {
    const shoulder = byId.shoulder;
    const hip = byId.hip;
    const knee = byId.knee;
    const head = byId.head || byId.neck;
    if (!shoulder || !hip) return false;

    const torso = pointDist(shoulder, hip);
    if (torso < 10) return true;
    if (knee) {
      const thigh = pointDist(hip, knee);
      const ratio = torso > 0 ? thigh / torso : 99;
      if (thigh < 4) return true;
      if (ratio < 0.12 || ratio > 6) return true;
    }
    if (head && head.y > hip.y + 22) return true;
    return false;
  }

  const lShoulder = byId.lShoulder;
  const rShoulder = byId.rShoulder;
  const lHip = byId.lHip;
  const rHip = byId.rHip;
  const lKnee = byId.lKnee;
  const rKnee = byId.rKnee;
  if (!lShoulder || !rShoulder || !lHip || !rHip) return false;

  // 정면/후면: 가슴에 뭉친 붕괴(작은 shoulder/torso)는 꼬임으로 본다
  if (viewId === "front" || viewId === "back") {
    const shoulderSpan = Math.abs(lShoulder.x - rShoulder.x);
    const midShoulderY = (lShoulder.y + rShoulder.y) / 2;
    const midHipY = (lHip.y + rHip.y) / 2;
    const torso = Math.abs(midHipY - midShoulderY);
    if (shoulderSpan < 12 || torso < 10) return true;
    if (viewId === "front") {
      // 정면은 붕괴만 강하게 보고, 가벼운 교차는 허용
      return false;
    }
  }

  if (viewId === "back") {
    if (lShoulder.x > rShoulder.x + 18 || lHip.x > rHip.x + 18) return true;
  }

  if (segmentsCross2d(lHip, lKnee, rHip, rKnee)) return true;
  if (lHip.y < rShoulder.y - 20 || rHip.y < lShoulder.y - 20) return true;

  const torsoL = pointDist(lShoulder, lHip);
  const torsoR = pointDist(rShoulder, rHip);
  if (torsoL < 8 || torsoR < 8) return true;
  const torsoRatio = torsoL > torsoR ? torsoL / torsoR : torsoR / torsoL;
  if (torsoRatio > 5) return true;
  return false;
}

const LR_JOINT_PAIRS = [
  ["lShoulder", "rShoulder"],
  ["lElbow", "rElbow"],
  ["lWrist", "rWrist"],
  ["lHip", "rHip"],
  ["lKnee", "rKnee"],
  ["lAnkle", "rAnkle"],
];

/**
 * MediaPipe가 한두 프레임 L/R을 바꿔도 선이 교차하지 않도록 좌우를 안정화한다.
 * - front: 세션에서 처음 안정된 어깨 순서(sign)를 잠그고, 갑자기 뒤집히면 스왑으로 복구
 *   (정면은 해부학 L이 화면 오른쪽에 오는 것이 정상이라 l.x < r.x 를 강제하지 않음)
 * - back: 해부학 L이 화면 왼쪽(작은 x)이 되도록 맞춤
 */
export function normalizeJointLaterality(joints, viewId, state = undefined) {
  if (!joints?.length || viewId === "side") return joints;
  const byId = jointsById(joints);
  const ls = byId.lShoulder;
  const rs = byId.rShoulder;
  const lh = byId.lHip;
  const rh = byId.rHip;
  if (!ls || !rs) return joints;

  const gap = Math.abs(ls.x - rs.x);
  const currentSign = ls.x <= rs.x ? -1 : 1; // -1: l left of r in image

  let wantSwap = false;
  if (viewId === "back") {
    wantSwap = ls.x > rs.x;
    if (gap < 2 && lh && rh) wantSwap = lh.x > rh.x;
  } else if (state) {
    // front: lock first reliable order, only swap if order flipped strongly
    if (state.shoulderSign == null) {
      if (gap >= 3) state.shoulderSign = currentSign;
      return joints;
    }
    if (currentSign !== state.shoulderSign && gap >= 4) wantSwap = true;
  }

  if (state) {
    if (state.laterality === "normal" && wantSwap && gap < 5) wantSwap = false;
    if (state.laterality === "swapped" && !wantSwap && gap < 5) wantSwap = true;
    state.laterality = wantSwap ? "swapped" : "normal";
  }
  if (!wantSwap) return joints;

  const map = Object.fromEntries(joints.map((j) => [j.id, { ...j }]));
  for (const [a, b] of LR_JOINT_PAIRS) {
    if (!map[a] || !map[b]) continue;
    const ax = map[a].x;
    const ay = map[a].y;
    map[a].x = map[b].x;
    map[a].y = map[b].y;
    map[b].x = ax;
    map[b].y = ay;
  }
  return Object.values(map);
}

/**
 * 체형분석에서 프레임 품질 검증.
 * 1) visibility가 극히 낮은 핵심 관절만 제외
 * 2) 스켈레톤이 심하게 꼬인 경우만 제외
 */
export function validateAnalysisFrame({ landmarks, joints, viewId, source }) {
  if (source && source !== "mediapipe") return { ok: true };
  if (!landmarks?.length) {
    return { ok: false, reason: "랜드마크 수신 없음" };
  }
  // 네이티브가 visibility를 0으로만 주는 빌드에서는 이 체크를 건너뛴다.
  // (값이 실제로 채워진 프레임에서만 visibility를 품질 필터로 사용)
  if (hasVisibilityInfo(landmarks)) {
    for (const { idx, label } of ANALYSIS_KEYPOINTS) {
      const vis = Number(landmarks[idx]?.visibility);
      if (!Number.isFinite(vis) || vis < ANALYSIS_VISIBILITY_MIN) {
        return { ok: false, reason: `${label} 인식 불안정` };
      }
    }
  }
  if (hasSkeletonTwist(joints, viewId)) {
    return { ok: false, reason: "스켈레톤 꼬임 감지" };
  }
  return { ok: true };
}

function isFinitePoint(p) {
  return (
    p &&
    typeof p.x === "number" &&
    typeof p.y === "number" &&
    Number.isFinite(p.x) &&
    Number.isFinite(p.y)
  );
}

/** 센서 버퍼가 눕혀 있으면 랜드마크도 옆으로 온다. 직립 후보 변환 */
const UPRIGHT_TRANSFORMS = [
  { id: "id", map: (x, y) => ({ x, y }) },
  // 90° CW: 가로 버퍼 → 세로 화면 (Android CameraX에서 흔함)
  { id: "cw90", map: (x, y) => ({ x: y, y: 1 - x }) },
  // 90° CCW
  { id: "ccw90", map: (x, y) => ({ x: 1 - y, y: x }) },
  { id: "rot180", map: (x, y) => ({ x: 1 - x, y: 1 - y }) },
];

function applyLandmarkTransform(landmarks, mapFn) {
  return landmarks.map((p) => {
    if (!isFinitePoint(p)) return p;
    const { x, y } = mapFn(p.x, p.y);
    return { ...p, x, y };
  });
}

/**
 * 머리가 위·어깨가 가로·몸통이 세로인 정도를 점수로 본다.
 * (y는 아래로 증가)
 */
function scoreUprightLandmarks(landmarks) {
  const nose = landmarks[MP.nose];
  const ls = landmarks[MP.leftShoulder];
  const rs = landmarks[MP.rightShoulder];
  const lh = landmarks[MP.leftHip];
  const rh = landmarks[MP.rightHip];
  if (!isFinitePoint(ls) || !isFinitePoint(rs) || !isFinitePoint(lh) || !isFinitePoint(rh)) {
    return -1e9;
  }

  const midShoulder = {
    x: (ls.x + rs.x) / 2,
    y: (ls.y + rs.y) / 2,
  };
  const midHip = {
    x: (lh.x + rh.x) / 2,
    y: (lh.y + rh.y) / 2,
  };

  let score = 0;
  const head = isFinitePoint(nose) ? nose : midShoulder;
  // 머리·어깨가 골반보다 위
  score += head.y < midHip.y ? 4 : -6;
  score += midShoulder.y < midHip.y ? 3 : -5;

  const shoulderDx = Math.abs(ls.x - rs.x);
  const shoulderDy = Math.abs(ls.y - rs.y);
  // 어깨선은 가로가 정상
  score += shoulderDx > shoulderDy ? 4 : -4;
  score += shoulderDx > 0.06 ? 1 : 0;

  const torsoDx = Math.abs(midShoulder.x - midHip.x);
  const torsoDy = Math.abs(midShoulder.y - midHip.y);
  // 몸통은 세로가 정상
  score += torsoDy > torsoDx ? 4 : -4;

  return score;
}

/**
 * 프레임마다 변환이 바뀌면 관절이 꺾여 보이므로, 한번 고른 직립 변환을 잠근다.
 */
export function createUprightPoseLocker() {
  let lockedId = null;
  let candidateId = null;
  let candidateCount = 0;

  const run = (landmarks, transformId) => {
    const t = UPRIGHT_TRANSFORMS.find((x) => x.id === transformId) || UPRIGHT_TRANSFORMS[0];
    const mapped = t.id === "id" ? landmarks : applyLandmarkTransform(landmarks, t.map);
    return { mapped, transformId: t.id, score: scoreUprightLandmarks(mapped) };
  };

  return {
    reset() {
      lockedId = null;
      candidateId = null;
      candidateCount = 0;
    },
    /**
     * @param {Array<{x:number,y:number,z?:number,visibility?:number}>} landmarks
     * @returns {{ landmarks: typeof landmarks, transformId: string, score: number }}
     */
    apply(landmarks) {
      if (!landmarks?.length) {
        return { landmarks, transformId: lockedId || "id", score: -1e9 };
      }

      let bestId = "id";
      let bestScore = -1e9;
      for (const t of UPRIGHT_TRANSFORMS) {
        const { score } = run(landmarks, t.id);
        if (score > bestScore) {
          bestScore = score;
          bestId = t.id;
        }
      }

      if (!lockedId) {
        if (candidateId !== bestId) {
          candidateId = bestId;
          candidateCount = 1;
        } else {
          candidateCount += 1;
        }
        if (candidateCount >= 2) lockedId = candidateId;
        const pick = lockedId || bestId;
        const { mapped, transformId, score } = run(landmarks, pick);
        return { landmarks: mapped, transformId, score };
      }

      const locked = run(landmarks, lockedId);
      // 잠금 유지. 다른 변환이 확실히 나을 때만 후보 누적
      if (bestId !== lockedId && bestScore >= locked.score + 5) {
        if (candidateId !== bestId) {
          candidateId = bestId;
          candidateCount = 1;
        } else {
          candidateCount += 1;
        }
        if (candidateCount >= 8) {
          lockedId = bestId;
          candidateId = null;
          candidateCount = 0;
          const next = run(landmarks, lockedId);
          return { landmarks: next.mapped, transformId: next.transformId, score: next.score };
        }
      } else {
        candidateId = null;
        candidateCount = 0;
      }

      return {
        landmarks: locked.mapped,
        transformId: locked.transformId,
        score: locked.score,
      };
    },
  };
}

function pt(landmarks, index) {
  const p = landmarks?.[index];
  if (!isFinitePoint(p)) return null;
  // MediaPipe: x rightward, y downward, 0~1
  return {
    x: Math.max(0, Math.min(100, p.x * 100)),
    y: Math.max(0, Math.min(100, p.y * 100)),
    z: typeof p.z === "number" && Number.isFinite(p.z) ? p.z : undefined,
    visibility: typeof p.visibility === "number" ? p.visibility : 1,
  };
}

function mid(a, b) {
  if (!a || !b) return a || b || null;
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    visibility: Math.min(a.visibility ?? 1, b.visibility ?? 1),
  };
}

/**
 * 가이드 스켈레톤이 없는 화면(루틴 운동 등)에서 쓰는 인식 점수.
 *
 * visibility에 의존하지 않는다. 핵심 점이 몇 개나 화면 안에 잡혔는지와
 * 사람이 화면에서 차지하는 크기를 본다. 포즈가 조금이라도 잡히면 점수가 나온다.
 *
 * @param {Array<{x:number,y:number,visibility?:number}>} landmarks
 * @returns {number} 0~100
 */
export function computePoseDetectionScore(landmarks) {
  if (!landmarks?.length) return 0;

  const useVis = hasVisibilityInfo(landmarks);
  let present = 0;
  let inFrame = 0;
  let visSum = 0;
  const xs = [];
  const ys = [];

  for (const i of CORE_INDICES) {
    const p = landmarks[i];
    if (!isFinitePoint(p)) continue;
    present += 1;
    if (p.x >= -0.05 && p.x <= 1.05 && p.y >= -0.05 && p.y <= 1.05) {
      inFrame += 1;
      xs.push(p.x);
      ys.push(p.y);
    }
    if (useVis) visSum += Math.max(0, Math.min(1, p.visibility ?? 0));
  }

  if (!present) return 0;

  // 1) 핵심 점이 얼마나 화면 안에 잡혔나 (가장 큰 비중)
  // 절반 정도만 보여도 "인식됨"으로 볼 수 있게 완만한 곡선을 쓴다
  const coverage = inFrame / CORE_INDICES.length;
  const coverageFactor = Math.min(1, Math.sqrt(coverage) * 1.15);

  // 2) 사람이 화면에서 충분한 크기로 잡혔나 (너무 작으면 오검출일 가능성)
  let sizeFactor = 0.75;
  if (xs.length >= 2) {
    const spanY = Math.max(...ys) - Math.min(...ys);
    const spanX = Math.max(...xs) - Math.min(...xs);
    const span = Math.max(spanY, spanX);
    sizeFactor = Math.max(0.6, Math.min(1, span / 0.18));
  }

  // 3) visibility는 값이 실제로 있을 때만 가산 요소로 사용
  const visFactor = useVis ? Math.max(0.75, visSum / Math.max(1, present)) : 1;

  return Math.round(Math.max(0, Math.min(100, coverageFactor * sizeFactor * visFactor * 100)));
}

function sideScore(pts, useVis) {
  return pts.reduce((sum, p) => {
    if (!p) return sum;
    return sum + (useVis ? Math.max(0, Math.min(1, p.visibility ?? 0)) : 1);
  }, 0);
}

/**
 * @param {Array<{x:number,y:number,z?:number,visibility?:number}>} landmarks
 * @param {'front'|'side'|'back'} viewId
 * @param {{ preferredSide?: 'left'|'right', sideSwitchMargin?: number, selectedSide?: 'left'|'right' }=} sideState
 * @returns {{ id: string, x: number, y: number }[]}
 */
export function mapMediaPipeToAppJoints(landmarks, viewId, sideState = undefined) {
  if (!landmarks?.length) return [];

  const useVis = hasVisibilityInfo(landmarks);

  const nose = pt(landmarks, MP.nose);
  const lShoulder = pt(landmarks, MP.leftShoulder);
  const rShoulder = pt(landmarks, MP.rightShoulder);
  const lElbow = pt(landmarks, MP.leftElbow);
  const rElbow = pt(landmarks, MP.rightElbow);
  const lWrist = pt(landmarks, MP.leftWrist);
  const rWrist = pt(landmarks, MP.rightWrist);
  const lHip = pt(landmarks, MP.leftHip);
  const rHip = pt(landmarks, MP.rightHip);
  const lKnee = pt(landmarks, MP.leftKnee);
  const rKnee = pt(landmarks, MP.rightKnee);
  const lAnkle = pt(landmarks, MP.leftAnkle);
  const rAnkle = pt(landmarks, MP.rightAnkle);

  // MediaPipe 해부학 좌우를 유지. x로 강제 뒤집으면 전면 미러와 겹쳐 꼬인다.
  const neck = mid(lShoulder, rShoulder);
  const head = nose || neck;

  if (viewId === "side") {
    // 측면/벤치: 카메라에 가까운(잘 보이는) 한쪽만 쓰고, 세션 동안 잠근다.
    // 좌↔우가 프레임마다 바뀌면 뼈대가 몸에서 떨어져 꺾여 보인다.
    const nearerBonus = (pts) => {
      let n = 0;
      let zSum = 0;
      for (const p of pts) {
        if (p && typeof p.z === "number" && Number.isFinite(p.z)) {
          zSum += p.z;
          n += 1;
        }
      }
      if (!n) return 0;
      // z가 작을수록 카메라에 가까움 → 측면 실루엣에 유리
      return Math.max(0, 0.55 - zSum / n);
    };
    const chainQuality = (shoulder, hip, knee, ankle) => {
      if (!shoulder || !hip || !knee) return 0;
      let q = 1;
      if (shoulder.y < hip.y) q += 1.2;
      if (knee.y > hip.y) q += 1;
      if (ankle && ankle.y > knee.y) q += 0.6;
      const torso = Math.hypot(shoulder.x - hip.x, shoulder.y - hip.y);
      if (torso >= 8) q += 0.8;
      return q;
    };

    const leftCore = [lShoulder, lElbow, lWrist, lHip];
    const rightCore = [rShoulder, rElbow, rWrist, rHip];
    const leftScore =
      sideScore(leftCore, useVis) +
      nearerBonus(leftCore) +
      chainQuality(lShoulder, lHip, lKnee, lAnkle);
    const rightScore =
      sideScore(rightCore, useVis) +
      nearerBonus(rightCore) +
      chainQuality(rShoulder, rHip, rKnee, rAnkle);

    const margin = Number(sideState?.sideSwitchMargin ?? 1.35);
    const lockHold = Number(sideState?.lockHoldFrames ?? 2);
    const switchHold = Number(sideState?.switchHoldFrames ?? 18);
    const sideDelta = Math.abs(leftScore - rightScore);
    let useLeft = leftScore >= rightScore;

    // 이미 잠긴 쪽은 약한 점수 차로는 절대 안 바꿈
    if (sideState?.preferredSide === "left") useLeft = true;
    if (sideState?.preferredSide === "right") useLeft = false;

    if (sideState) {
      const rawPick = leftScore >= rightScore ? "left" : "right";
      sideState.selectedSide = rawPick;

      const reliable = sideDelta >= margin * 0.75 || Math.max(leftScore, rightScore) >= 3.2;
      const candidate = rawPick;

      if (sideState.sideCandidate !== candidate) {
        sideState.sideCandidate = candidate;
        sideState.sideCandidateCount = 1;
      } else {
        sideState.sideCandidateCount = (sideState.sideCandidateCount || 0) + 1;
      }

      // 빠른 초기 잠금 → 몸에 바로 붙음
      if (!sideState.preferredSide && reliable && sideState.sideCandidateCount >= lockHold) {
        sideState.preferredSide = candidate;
      } else if (
        sideState.preferredSide &&
        candidate !== sideState.preferredSide &&
        reliable &&
        // 반대쪽이 확실히 더 나을 때만
        ((candidate === "left" && leftScore - rightScore >= margin) ||
          (candidate === "right" && rightScore - leftScore >= margin)) &&
        sideState.sideCandidateCount >= switchHold
      ) {
        sideState.preferredSide = candidate;
      }

      if (sideState.preferredSide) useLeft = sideState.preferredSide === "left";
      sideState.selectedSide = useLeft ? "left" : "right";
    }

    const shoulder = useLeft ? lShoulder : rShoulder;
    const elbow = useLeft ? lElbow : rElbow;
    const wrist = useLeft ? lWrist : rWrist;
    const hip = useLeft ? lHip : rHip;
    const knee = useLeft ? lKnee : rKnee;
    const ankle = useLeft ? lAnkle : rAnkle;
    // 목은 양어깨 중점이 아니라, 고른 쪽 어깨·코에 붙여 실루엣에 맞게
    const sideNeck =
      head && shoulder
        ? {
            x: head.x * 0.35 + shoulder.x * 0.65,
            y: head.y * 0.45 + shoulder.y * 0.55,
          }
        : neck;

    return [
      head && { id: "head", x: head.x, y: head.y },
      sideNeck && { id: "neck", x: sideNeck.x, y: sideNeck.y },
      shoulder && { id: "shoulder", x: shoulder.x, y: shoulder.y },
      elbow && { id: "elbow", x: elbow.x, y: elbow.y },
      wrist && { id: "wrist", x: wrist.x, y: wrist.y },
      hip && { id: "hip", x: hip.x, y: hip.y },
      knee && { id: "knee", x: knee.x, y: knee.y },
      ankle && { id: "ankle", x: ankle.x, y: ankle.y },
    ].filter(Boolean);
  }

  if (viewId === "back") {
    return [
      head && { id: "head", x: head.x, y: head.y },
      neck && { id: "neck", x: neck.x, y: neck.y },
      lShoulder && { id: "lShoulder", x: lShoulder.x, y: lShoulder.y },
      rShoulder && { id: "rShoulder", x: rShoulder.x, y: rShoulder.y },
      lElbow && { id: "lElbow", x: lElbow.x, y: lElbow.y },
      rElbow && { id: "rElbow", x: rElbow.x, y: rElbow.y },
      lWrist && { id: "lWrist", x: lWrist.x, y: lWrist.y },
      rWrist && { id: "rWrist", x: rWrist.x, y: rWrist.y },
      lHip && { id: "lHip", x: lHip.x, y: lHip.y },
      rHip && { id: "rHip", x: rHip.x, y: rHip.y },
      lKnee && { id: "lKnee", x: lKnee.x, y: lKnee.y },
      rKnee && { id: "rKnee", x: rKnee.x, y: rKnee.y },
    ].filter(Boolean);
  }

  // front
  return [
    head && { id: "head", x: head.x, y: head.y },
    neck && { id: "neck", x: neck.x, y: neck.y },
    lShoulder && { id: "lShoulder", x: lShoulder.x, y: lShoulder.y },
    rShoulder && { id: "rShoulder", x: rShoulder.x, y: rShoulder.y },
    lElbow && { id: "lElbow", x: lElbow.x, y: lElbow.y },
    rElbow && { id: "rElbow", x: rElbow.x, y: rElbow.y },
    lWrist && { id: "lWrist", x: lWrist.x, y: lWrist.y },
    rWrist && { id: "rWrist", x: rWrist.x, y: rWrist.y },
    lHip && { id: "lHip", x: lHip.x, y: lHip.y },
    rHip && { id: "rHip", x: rHip.x, y: rHip.y },
    lKnee && { id: "lKnee", x: lKnee.x, y: lKnee.y },
    rKnee && { id: "rKnee", x: rKnee.x, y: rKnee.y },
    lAnkle && { id: "lAnkle", x: lAnkle.x, y: lAnkle.y },
    rAnkle && { id: "rAnkle", x: rAnkle.x, y: rAnkle.y },
  ].filter(Boolean);
}

/**
 * 좌우 사지가 뚜렷이 교차할 때만 L/R을 스왑한다.
 * 약하게 교차하거나 어깨 폭이 좁으면 건드리지 않는다 (프레임마다 꺾임 방지).
 */
export function sanitizeJointsForSkeleton(joints, viewId) {
  if (!joints?.length) return joints;
  if (viewId === "side") return joints;

  const byId = Object.fromEntries(joints.map((j) => [j.id, { ...j }]));
  const swapPair = (aId, bId) => {
    if (!byId[aId] || !byId[bId]) return;
    const ax = byId[aId].x;
    const ay = byId[aId].y;
    byId[aId].x = byId[bId].x;
    byId[aId].y = byId[bId].y;
    byId[bId].x = ax;
    byId[bId].y = ay;
  };

  const ls = byId.lShoulder;
  const rs = byId.rShoulder;
  const shoulderGap = ls && rs ? Math.abs(ls.x - rs.x) : 0;
  // 옆으로 누운 좌표·노이즈에서 어깨가 거의 겹치면 스왑하지 않는다
  if (shoulderGap < 4) return Object.values(byId);

  if (segmentsCross2d(byId.lHip, byId.lKnee, byId.rHip, byId.rKnee)) {
    swapPair("lKnee", "rKnee");
    swapPair("lAnkle", "rAnkle");
  }
  if (segmentsCross2d(byId.lShoulder, byId.lElbow, byId.rShoulder, byId.rElbow)) {
    swapPair("lElbow", "rElbow");
    swapPair("lWrist", "rWrist");
  }

  return Object.values(byId);
}

/**
 * 급격히 튀는 끝 관절만 클램프. 이전 프레임을 통째로 붙잡지 않는다.
 */
export function stabilizeJointsAgainstPrevious(prevJoints, nextJoints, viewId) {
  if (!nextJoints?.length) return prevJoints || nextJoints;
  if (!prevJoints?.length) return nextJoints;

  const prevBy = Object.fromEntries(prevJoints.map((j) => [j.id, j]));
  // 측면은 실루엣 점프만 막고, 정상 움직임은 따라가게 한도를 둠
  const jumpMax = viewId === "side" ? 22 : viewId === "front" ? 48 : 32;

  return nextJoints.map((j) => {
    const prev = prevBy[j.id];
    if (!prev) return j;
    const d = pointDist(prev, j);
    if (d <= jumpMax) return j;
    const t = jumpMax / d;
    return {
      ...j,
      x: prev.x + (j.x - prev.x) * t,
      y: prev.y + (j.y - prev.y) * t,
    };
  });
}
