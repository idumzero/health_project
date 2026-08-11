/**
 * 모드별 “이름 붙여 읽기”
 *
 * 공통 레이어(카메라·MediaPipe·직립 보정)가 준 33점에
 * 정면/측면/후면용 관절 이름만 붙인다.
 *
 * 인식 게이트: MediaPipe가 사람을 잡으면 쉽게 풀리지 않게 완화한다.
 */

import {
  mapMediaPipeToAppJoints,
  stabilizeJointsAgainstPrevious,
} from "./mediapipeLandmarks";

function byId(joints = []) {
  return Object.fromEntries(joints.map((j) => [j.id, j]));
}

function jointDist(a, b) {
  if (!a || !b) return 999;
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** 정면: 어깨·골반이 실제 몸 크기로 잡혀야 통과 (가슴에 뭉친 붕괴 거부) */
export function isFrontJointsPlausible(joints) {
  const j = byId(joints);
  if (!j.lShoulder || !j.rShoulder || !j.lHip || !j.rHip) return false;
  const shoulderSpan = Math.abs(j.lShoulder.x - j.rShoulder.x);
  if (shoulderSpan < 12) return false;
  const midShoulderY = (j.lShoulder.y + j.rShoulder.y) / 2;
  const midHipY = (j.lHip.y + j.rHip.y) / 2;
  const torso = Math.abs(midHipY - midShoulderY);
  if (torso < 10) return false;
  // 극단적으로만 거부 (거의 뒤집힌 경우)
  if (midShoulderY > midHipY + 18) return false;
  return true;
}

/** 측면: 어깨·골반 길이가 너무 짧으면 붕괴로 본다 */
export function isSideJointsPlausible(joints) {
  const j = byId(joints);
  if (!j.shoulder || !j.hip) return false;
  const torso = jointDist(j.shoulder, j.hip);
  if (torso < 10) return false;
  if (j.knee) {
    const thigh = jointDist(j.hip, j.knee);
    if (thigh < 4) return false;
  }
  return true;
}

export function isBackJointsPlausible(joints) {
  const j = byId(joints);
  if (!j.lShoulder || !j.rShoulder || !j.lHip || !j.rHip) return false;
  const shoulderSpan = Math.abs(j.lShoulder.x - j.rShoulder.x);
  if (shoulderSpan < 12) return false;
  const midShoulderY = (j.lShoulder.y + j.rShoulder.y) / 2;
  const midHipY = (j.lHip.y + j.rHip.y) / 2;
  if (Math.abs(midHipY - midShoulderY) < 10) return false;
  return true;
}

export function isJointsPlausible(joints, viewId) {
  if (viewId === "side") return isSideJointsPlausible(joints);
  if (viewId === "back") return isBackJointsPlausible(joints);
  return isFrontJointsPlausible(joints);
}

/**
 * @param {Array} landmarks 직립 보정된 MediaPipe 33점 (0~1)
 * @param {'front'|'side'|'back'} viewId
 * @param {object} [sideState] 측면 L/R 잠금 상태
 */
export function readPoseJoints(landmarks, viewId, sideState) {
  const joints = mapMediaPipeToAppJoints(landmarks, viewId, sideState);
  // 체형측정은 머리~무릎 기준 — 발목은 정렬·판정에서 제외
  return joints.filter((j) => j.id !== "ankle" && j.id !== "lAnkle" && j.id !== "rAnkle");
}

/**
 * 측면은 몸에 더 빨리 붙이고(높은 alpha),
 * 좌↔우 전환으로 점프할 때만 강하게 막는다.
 */
export function smoothReadJoints(prevJoints, nextJoints, viewId) {
  if (!nextJoints?.length) return prevJoints || nextJoints;
  if (!prevJoints?.length) return nextJoints;

  const prevBy = Object.fromEntries(prevJoints.map((j) => [j.id, j]));
  const isSide = viewId === "side";

  const alphaTorso = isSide ? 0.9 : 0.8;
  const alphaLimb = isSide ? 0.92 : 0.88;

  // 측면 좌우가 바뀌면 shoulder/hip이 크게 점프 → 그 프레임은 버림
  if (isSide) {
    const prevS = prevBy.shoulder;
    const nextS = nextJoints.find((j) => j.id === "shoulder");
    if (prevS && nextS && jointDist(prevS, nextS) > 36) {
      return prevJoints;
    }
  }

  const smoothed = nextJoints.map((cur) => {
    const prev = prevBy[cur.id];
    if (!prev) return cur;
    const alpha = /Wrist|Ankle|elbow|wrist|ankle/i.test(cur.id) ? alphaLimb : alphaTorso;
    return {
      ...cur,
      x: prev.x + (cur.x - prev.x) * alpha,
      y: prev.y + (cur.y - prev.y) * alpha,
    };
  });

  return stabilizeJointsAgainstPrevious(prevJoints, smoothed, viewId);
}

/**
 * 측면 전용 상태.
 * 한번 고른 쪽(왼/오른)을 세션 동안 거의 유지해 뼈대가 몸에 붙어 있게 한다.
 */
export function createSideReadState() {
  return {
    preferredSide: null,
    sideSwitchMargin: 1.35,
    sideCandidate: null,
    sideCandidateCount: 0,
    selectedSide: null,
    switchHoldFrames: 18,
    lockHoldFrames: 2,
  };
}
