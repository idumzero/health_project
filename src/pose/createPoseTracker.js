/**
 * Pose Tracker 추상화
 *
 * - Expo Go: mock
 * - Dev Build / APK (Vision Camera): 실카메라 + (MediaPipe 플러그인 있으면) 실측
 * - MediaPipe 프레임은 poseBus로 들어오면 createMediaPipePoseTracker가 구독
 */

import { getPoseRuntimeMode, isMediaPipeNativeAvailable, isVisionCameraAvailable } from "./poseAvailability";
import { subscribePoseFrames } from "./poseBus";

export const ALIGN_THRESHOLD = 28;
/** 임계값보다 이만큼 낮으면 아직 "거의 맞음"으로 보고 유지 게이지를 깎지 않는다 */
export const ALIGN_KEEP_MARGIN = 22;
export const HOLD_MS = 10000; // 가이드 정렬 후 10초 유지 시 측정

/** 정규화 후 남은 오차 1%p당 깎이는 점수 */
const SHAPE_PENALTY = 2.2;
/** 모양 비교에 최소한 필요한 공통 관절 수 */
const MIN_PAIRS = 3;
/** 폰만 들고 비스듬히 찍어도 감점하지 않는 범위 (각도 허용) */
const MAX_ROTATION_DEG = 50;
/** 손목·발목처럼 잘 튀는 점 때문에 전체 점수가 무너지지 않도록 버리는 비율 */
const TRIM_RATIO = 0.35;

function centroid(points) {
  let sx = 0;
  let sy = 0;
  for (const p of points) {
    sx += p.x;
    sy += p.y;
  }
  return { x: sx / points.length, y: sy / points.length };
}

function spread(points, c) {
  let sum = 0;
  for (const p of points) {
    const dx = p.x - c.x;
    const dy = p.y - c.y;
    sum += dx * dx + dy * dy;
  }
  return Math.sqrt(sum / points.length);
}

/**
 * 위치·크기를 맞춘 뒤 남은 오차로 점수를 낸다.
 * @param {boolean} flipX 좌우 반전 후 비교할지 여부
 */
function shapeScore(livePts, idealPts, flipX) {
  const src = flipX ? livePts.map((p) => ({ x: 100 - p.x, y: p.y })) : livePts;
  const cs = centroid(src);
  const ci = centroid(idealPts);
  const ss = spread(src, cs);
  const si = spread(idealPts, ci);
  if (ss < 1e-6) return 0;
  const scale = si / ss;

  // 기울기는 일정 범위까지 맞춰 준다 (카메라를 비스듬히 들었을 때 감점 방지)
  let num = 0;
  let den = 0;
  for (let i = 0; i < src.length; i += 1) {
    const x = (src[i].x - cs.x) * scale;
    const y = (src[i].y - cs.y) * scale;
    const tx = idealPts[i].x - ci.x;
    const ty = idealPts[i].y - ci.y;
    num += x * ty - y * tx;
    den += x * tx + y * ty;
  }
  const maxRot = (MAX_ROTATION_DEG * Math.PI) / 180;
  const theta = Math.max(-maxRot, Math.min(maxRot, Math.atan2(num, den)));
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);

  const perJoint = [];
  for (let i = 0; i < src.length; i += 1) {
    const x = (src[i].x - cs.x) * scale;
    const y = (src[i].y - cs.y) * scale;
    const nx = x * cos - y * sin + ci.x;
    const ny = x * sin + y * cos + ci.y;
    const dx = nx - idealPts[i].x;
    const dy = ny - idealPts[i].y;
    perJoint.push(Math.max(0, 100 - Math.sqrt(dx * dx + dy * dy) * SHAPE_PENALTY));
  }

  perJoint.sort((a, b) => b - a);
  const keep = Math.max(MIN_PAIRS, Math.round(perJoint.length * (1 - TRIM_RATIO)));
  let sum = 0;
  for (let i = 0; i < keep; i += 1) sum += perJoint[i];
  return sum / keep;
}

/**
 * 프레임마다 튀는 점수를 부드럽게 만든다.
 * 올라갈 때는 빠르게, 떨어질 때는 천천히 → 한 프레임 흔들려도 인식이 끊기지 않는다.
 */
export function createScoreSmoother({ rise = 0.65, fall = 0.08 } = {}) {
  let value = null;
  return (next) => {
    const n = Number.isFinite(next) ? next : 0;
    // 미검출(0)은 바로 리셋 — 미검출인데 정렬%가 남는 현상 방지
    if (n <= 0) {
      value = 0;
      return 0;
    }
    if (value == null) value = n;
    else value += (n - value) * (n > value ? rise : fall);
    return Math.round(value);
  };
}

/**
 * 가이드와 자세를 비교한 정렬 점수 (0~100).
 *
 * 모양 비교는 하되, 화면에서 사람이 너무 작게(가슴에 뭉친 붕괴) 잡히면 감점한다.
 * 위치는 점수에 거의 반영하지 않는다.
 */
export function scoreAgainstIdeal(live, ideal) {
  if (!live?.length || !ideal?.length) return 0;
  const byId = Object.fromEntries(live.map((j) => [j.id, j]));
  const livePts = [];
  const idealPts = [];
  for (const target of ideal) {
    const cur = byId[target.id];
    if (!cur) continue;
    livePts.push({ x: cur.x, y: cur.y });
    idealPts.push({ x: target.x, y: target.y });
  }
  if (livePts.length < MIN_PAIRS) return 0;

  const shape = Math.max(shapeScore(livePts, idealPts, false), shapeScore(livePts, idealPts, true));

  // 절대 크기: 가이드 spread의 ~45% 미만이면 붕괴로 보고 크게 감점
  const liveSpread = spread(livePts, centroid(livePts));
  const idealSpread = spread(idealPts, centroid(idealPts));
  let sizeFactor = 1;
  if (idealSpread > 1e-3) {
    const ratio = liveSpread / idealSpread;
    if (ratio < 0.35) sizeFactor = 0.15;
    else if (ratio < 0.5) sizeFactor = 0.4;
    else if (ratio < 0.65) sizeFactor = 0.7;
  }

  // 어깨 폭이 너무 좁으면 추가 감점 (정면/후면)
  const ls = byId.lShoulder;
  const rs = byId.rShoulder;
  if (ls && rs) {
    const span = Math.abs(ls.x - rs.x);
    if (span < 12) sizeFactor = Math.min(sizeFactor, 0.2);
    else if (span < 18) sizeFactor = Math.min(sizeFactor, 0.55);
  }

  return Math.round(Math.max(0, Math.min(100, shape * sizeFactor)));
}

function stepJoints(current, ideal, alignedBoost) {
  return ideal.map((target, i) => {
    const cur = current[i] || target;
    const pull = alignedBoost ? 0.35 : 0.12;
    const noise = alignedBoost ? 0.15 : 0.55;
    return {
      id: target.id,
      x: cur.x + (target.x - cur.x) * pull + (Math.random() - 0.5) * noise,
      y: cur.y + (target.y - cur.y) * pull + (Math.random() - 0.5) * noise,
    };
  });
}

/** Expo Go 확인용 mock tracker */
export function createMockPoseTracker(getIdealJoints) {
  let timer = null;
  let joints = [];
  let holdBoost = false;
  const listeners = new Set();

  const emit = (frame) => {
    listeners.forEach((cb) => cb(frame));
  };

  return {
    mode: "mock",
    start() {
      if (timer) return;
      const ideal = getIdealJoints();
      joints = ideal.map((j) => ({
        ...j,
        x: j.x + (Math.random() - 0.5) * 14,
        y: j.y + (Math.random() - 0.5) * 14,
      }));

      timer = setInterval(() => {
        const idealNow = getIdealJoints();
        joints = stepJoints(joints, idealNow, holdBoost);
        const score = scoreAgainstIdeal(joints, idealNow);
        holdBoost = score >= ALIGN_THRESHOLD;
        emit({ joints: [...joints], score, source: "mock" });
      }, 100);
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
      joints = [];
      holdBoost = false;
    },
    subscribe(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}

/**
 * MediaPipe / Vision Camera 버스 구독형 트래커
 * - 실측 프레임이 오면 그대로 사용
 * - 플러그인 전이면 mock assist로 UI 흐름 유지
 */
export function createMediaPipePoseTracker(getIdealJoints) {
  let unsubBus = null;
  let mock = null;
  let lastNativeAt = 0;
  const listeners = new Set();
  const hasPlugin = isMediaPipeNativeAvailable();
  const smooth = createScoreSmoother();

  const emit = (frame) => {
    listeners.forEach((cb) => cb(frame));
  };

  return {
    mode: hasPlugin ? "mediapipe" : "vision-camera",
    start() {
      unsubBus = subscribePoseFrames((frame) => {
        lastNativeAt = Date.now();
        const ideal = getIdealJoints() || [];
        const joints = frame.joints || [];
        const raw =
          typeof frame.score === "number" ? frame.score : scoreAgainstIdeal(joints, ideal);
        emit({
          joints,
          score: smooth(raw),
          landmarks: frame.landmarks || null,
          frameWidth: frame.frameWidth || null,
          frameHeight: frame.frameHeight || null,
          side: frame.side || null,
          source: frame.source || "mediapipe",
        });
      });

      // MediaPipe 플러그인 빌드 전(비전만 있는 경우)에만 mock 보조
      if (!hasPlugin) {
        mock = createMockPoseTracker(getIdealJoints);
        mock.subscribe((frame) => {
          if (Date.now() - lastNativeAt < 400) return;
          emit({ ...frame, source: "mock-assist" });
        });
        mock.start();
      }
    },
    stop() {
      if (unsubBus) unsubBus();
      unsubBus = null;
      if (mock) {
        mock.stop();
        mock = null;
      }
    },
    subscribe(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}

/**
 * 런타임 자동 선택:
 * - Expo Go → mock
 * - Dev Build/APK → MediaPipe 트래커(실카메라 + 플러그인 또는 assist)
 */
export function createPoseTracker(getIdealJoints) {
  const mode = getPoseRuntimeMode();
  if (mode === "mock") {
    return createMockPoseTracker(getIdealJoints);
  }
  return createMediaPipePoseTracker(getIdealJoints);
}

export { isVisionCameraAvailable, isMediaPipeNativeAvailable, getPoseRuntimeMode };
