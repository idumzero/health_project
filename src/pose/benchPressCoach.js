/**
 * 벤치프레스 전용 코치 (1차)
 * - 자세가 가이드에 조금 맞으면 "운동 시작합니다"
 * - 바벨이 가슴(하단) → 올라오면 횟수 카운트 (하나, 둘, …)
 * - 하단에 12초 이상 머물면 위급 알림
 *
 * Expo Go: mock 시뮬레이션
 * Dev Build + MediaPipe: poseBus 관절로 추정
 */

import { createScoreSmoother } from "./createPoseTracker";
import { createBodyLock } from "./createBodyLock";
import { subscribePoseFrames } from "./poseBus";
import { STABILITY_PRESETS } from "./stabilityPresets";
import {
  speak,
  speakRepCount,
  speakTargetReps,
  speakEmergencyLoop,
  stopSpeaking,
} from "./speak";

export const BENCH_ALIGN_SOFT = 18; // 너무 낮으면 노이즈로 바로 시작·카운트됨
/** 점수가 낮아도 이 시간 동안 사람이 계속 잡히면 시작한다 */
export const BENCH_START_GRACE_MS = 1400;
export const BENCH_EMERGENCY_MS = 12000;
/**
 * 하단에서 잠깐 벗어난 것으로 보여도 이 시간 안에 돌아오면 같은 체류로 이어서 센다.
 * (꼬인 프레임이 하단으로 오인되면 타이머가 안 꺼지므로, 짧게 유지)
 */
export const BENCH_BOTTOM_RESET_GRACE_MS = 700;
/** 신뢰할 수 있는 프레임이 이 시간 끊기면 하단 체류·카운트 무장 해제 */
export const BENCH_SIGNAL_LOST_MS = 900;
export const FORM_WARN_COOLDOWN_MS = 5000;
const PHASE_STABLE_FRAMES = 4;
const REP_MIN_INTERVAL_MS = 900;
const REP_MIN_ANGLE_DELTA = 22;
const ANGLE_EMA = 0.28;
/** 한 프레임 각도 급변이면 꼬임으로 보고 무시 */
const ANGLE_JUMP_MAX = 38;

function elbowAngle(shoulder, elbow, wrist) {
  if (!shoulder || !elbow || !wrist) return null;
  const ax = shoulder.x - elbow.x;
  const ay = shoulder.y - elbow.y;
  const bx = wrist.x - elbow.x;
  const by = wrist.y - elbow.y;
  const dot = ax * bx + ay * by;
  const na = Math.sqrt(ax * ax + ay * ay);
  const nb = Math.sqrt(bx * bx + by * by);
  if (!na || !nb) return null;
  const cos = Math.max(-1, Math.min(1, dot / (na * nb)));
  return (Math.acos(cos) * 180) / Math.PI;
}

/**
 * 벤치 자세 이상 추정 (측면/간략 관절)
 * @returns {{ id: string, message: string, severity: 'caution'|'risk' }[]}
 */
export function analyzeBenchForm(joints, alignScore = 100) {
  if (!joints?.length) return [];
  const byId = Object.fromEntries(joints.map((j) => [j.id, j]));
  const shoulder = byId.shoulder || byId.lShoulder || byId.rShoulder;
  const elbow = byId.elbow || byId.lElbow || byId.rElbow;
  const wrist = byId.wrist || byId.lWrist || byId.rWrist;
  const hip = byId.hip || byId.lHip || byId.rHip;
  const issues = [];

  if (alignScore < 25) {
    issues.push({
      id: "align-low",
      message: "카메라 가이드와 자세가 많이 어긋났습니다. 몸을 가이드에 맞춰 주세요.",
      severity: "caution",
    });
  }

  const ang = elbowAngle(shoulder, elbow, wrist);
  if (ang != null && ang < 55) {
    issues.push({
      id: "elbow-collapse",
      message: "팔꿈치가 과도하게 접혔습니다. 바벨을 너무 깊게 내리지 마세요.",
      severity: "risk",
    });
  }

  // 벤치에 누우면 몸통이 화면에서 가로로 눕는다. 세로 자세 기준 판정을 그대로 쓰면
  // 정상 자세에도 계속 경고가 뜨므로, 몸통 방향을 먼저 구분한다.
  const lyingDown =
    shoulder && hip ? Math.abs(shoulder.x - hip.x) > Math.abs(shoulder.y - hip.y) : false;

  // 좌우로 벌어지는 정도는 정면/후면에서만 볼 수 있다
  if (!lyingDown && shoulder && elbow) {
    const flare = Math.abs(elbow.x - shoulder.x);
    if (flare > 26) {
      issues.push({
        id: "elbow-flare",
        message: "팔꿈치가 바깥으로 과도하게 벌어졌습니다. 어깨 부상 위험이 있습니다.",
        severity: "risk",
      });
    } else if (flare > 19) {
      issues.push({
        id: "elbow-flare-soft",
        message: "팔꿈치가 조금 벌어져 있습니다. 몸통 쪽으로 모아 주세요.",
        severity: "caution",
      });
    }
  }

  if (shoulder && wrist && !lyingDown) {
    const barPath = Math.abs(wrist.x - shoulder.x);
    if (barPath > 24) {
      issues.push({
        id: "bar-path",
        message: "바 경로가 어깨 수직선에서 벗어났습니다. 바벨을 어깨 위로 유지하세요.",
        severity: "caution",
      });
    }
  }

  if (shoulder && hip) {
    // 엉덩이가 어깨보다 뚜렷하게 위로 올라온 경우만 브릿지로 본다 (y는 아래로 증가)
    if (hip.y < shoulder.y - 14) {
      issues.push({
        id: "hip-bridge",
        message: "엉덩이가 뜬 것 같습니다. 엉덩이를 벤치에 고정하세요.",
        severity: "caution",
      });
    }
    if (!lyingDown && shoulder.y - hip.y < 2 && Math.abs(shoulder.x - hip.x) > 28) {
      issues.push({
        id: "trunk-shift",
        message: "몸통이 흔들리거나 밀린 자세입니다. 코어를 고정하세요.",
        severity: "caution",
      });
    }
  }

  const lS = byId.lShoulder;
  const rS = byId.rShoulder;
  if (lS && rS && Math.abs(lS.y - rS.y) > 10) {
    issues.push({
      id: "shoulder-asym",
      message: "좌우 어깨 높이가 불균형합니다. 양쪽을 고르게 밀어 주세요.",
      severity: "caution",
    });
  }

  return issues;
}

/** 벤치 판정에 쓰는 팔꿈치 각도 (없으면 null) */
export function benchElbowAngle(joints) {
  if (!joints?.length) return null;
  const byId = Object.fromEntries(joints.map((j) => [j.id, j]));
  return elbowAngle(
    byId.shoulder || byId.lShoulder || byId.rShoulder,
    byId.elbow || byId.lElbow || byId.rElbow,
    byId.wrist || byId.lWrist || byId.rWrist,
  );
}

/**
 * 관절로 bottom/top 추정 (측면 벤치 가정)
 *
 * 고정 각도만 쓰면 사람마다 ROM이 달라 누락/과다 카운트가 난다.
 * 세션 min/max 각도를 추적해 상대 ROM으로 판정한다.
 * 꼬인 스켈레톤에서는 손목 거리 폴백을 쓰지 않는다 (오카운트·가짜 위급 원인).
 *
 * @param {object[]} joints
 * @param {{ angle?: number|null, currentPhase?: string, romMin?: number|null, romMax?: number|null, allowFallback?: boolean }} opts
 */
export function estimateBenchPhase(joints, opts = {}) {
  if (!joints?.length) return null;
  const byId = Object.fromEntries(joints.map((j) => [j.id, j]));
  const shoulder = byId.shoulder || byId.lShoulder || byId.rShoulder;
  const wrist = byId.wrist || byId.lWrist || byId.rWrist;
  const angle = opts.angle != null ? opts.angle : benchElbowAngle(joints);
  const cur = opts.currentPhase;
  const romMin = opts.romMin;
  const romMax = opts.romMax;

  if (angle != null) {
    // 비정상 각도는 위상 판정에 쓰지 않음 (꼬임)
    if (angle < 35 || angle > 178) return null;

    const hasRom =
      romMin != null &&
      romMax != null &&
      Number.isFinite(romMin) &&
      Number.isFinite(romMax) &&
      romMax - romMin >= 22;

    if (hasRom) {
      const span = romMax - romMin;
      const bottomCeil = romMin + span * 0.28;
      // 상단: 완전 락아웃(거의 180°)까지 안 가도 인정
      const topFloor = romMin + span * 0.68;
      const bottomAt = cur === "bottom" ? bottomCeil + span * 0.1 : bottomCeil;
      const topAt = cur === "top" ? topFloor - span * 0.08 : topFloor;
      if (angle <= bottomAt) return "bottom";
      if (angle >= topAt) return "top";
      return "mid";
    }

    // ROM 시드 전: 절대 각도
    // top ~142°면 팔이 충분히 펴진 것으로 봄 (예전 158°는 과도한 락아웃 요구)
    const bottomAt = cur === "bottom" ? 105 : 95;
    const topAt = cur === "top" ? 132 : 142;
    if (angle < bottomAt) return "bottom";
    if (angle > topAt) return "top";
    return "mid";
  }

  // 폴백은 명시적으로 허용된 경우만 (기본 OFF — 꼬인 좌표로 위급/카운트 나던 경로)
  if (opts.allowFallback && shoulder && wrist) {
    const dy = wrist.y - shoulder.y;
    const dist = Math.hypot(wrist.x - shoulder.x, wrist.y - shoulder.y);
    if (dy > (cur === "bottom" ? 4 : 7)) return "bottom";
    if (dy < (cur === "top" ? 0 : -2)) return "top";
    if (dist < (cur === "bottom" ? 10 : 7)) return "bottom";
    if (dist > (cur === "top" ? 22 : 26)) return "top";
    return "mid";
  }
  return null;
}

/**
 * @param {{
 *   onAlign?: (score:number)=>void,
 *   onStart?: ()=>void,
 *   onRep?: (count:number)=>void,
 *   onComplete?: (count:number)=>void,
 *   onEmergency?: ()=>void,
 *   onPhase?: (phase:string)=>void,
 *   onFormWarning?: (issue:{id:string,message:string,severity:string})=>void,
 *   targetReps?: number,
 * }} handlers
 */
export function createBenchPressCoach(handlers = {}) {
  const presetId = handlers.stabilityPreset || "balanced";
  const preset = STABILITY_PRESETS[presetId] || STABILITY_PRESETS.balanced;
  const PHASE_STABLE_MS = preset.bench?.phaseStableMs ?? 220;
  const FRAME_JUMP_MAX = preset.bench?.frameJumpMax ?? 15;
  let running = false;
  let started = false;
  let phase = "unknown";
  let repCount = 0;
  let targetReps = Math.max(1, Number(handlers.targetReps) || 10);
  let completed = false;
  let bottomSince = null;
  let bottomLeftAt = null;
  let bottomSeen = false;
  let emergencyFired = false;
  let unsub = null;
  let mockTimer = null;
  let pinWatchTimer = null;
  let pendingSpeakTimer = null;
  let pendingCompleteTimer = null;
  let alignScore = 0;
  let firstDetectAt = null;
  let smoothAngle = null;
  let smoothScore = createScoreSmoother();
  let phaseCandidate = null;
  let phaseCandidateCount = 0;
  let phaseCandidateSince = 0;
  let lastRepAt = 0;
  let bottomAngle = null;
  let peakAngle = null;
  let romMin = null;
  let romMax = null;
  let preLockPlausibleStreak = 0;
  let lastGoodJoints = null;
  let lastPlausibleAt = 0;
  let lastRawAngle = null;
  let bottomPlausibleMs = 0;
  let lastBottomTickAt = 0;
  const bodyLock = createBodyLock(preset.bench?.bodyLock);
  const lastFormAt = {};

  const isPlausibleBenchFrame = (joints) => {
    if (!joints?.length) return false;
    const byId = Object.fromEntries(joints.map((j) => [j.id, j]));
    const shoulder = byId.shoulder || byId.lShoulder || byId.rShoulder;
    const elbow = byId.elbow || byId.lElbow || byId.rElbow;
    const wrist = byId.wrist || byId.lWrist || byId.rWrist;
    const hip = byId.hip || byId.lHip || byId.rHip;
    if (!shoulder || !elbow || !wrist || !hip) return false;
    const seg = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const upper = seg(shoulder, elbow);
    const fore = seg(elbow, wrist);
    const torso = seg(shoulder, hip);
    if (upper < 3 || fore < 3 || torso < 4) return false;
    if (upper > 48 || fore > 48 || torso > 70) return false;

    // 벤치에 누운 자세: 몸통이 대체로 가로 (꼬여 세로로 뭉친 스틱은 거부)
    const lyingDown = Math.abs(shoulder.x - hip.x) >= Math.abs(shoulder.y - hip.y) * 0.85;
    if (!lyingDown) return false;

    const ang = elbowAngle(shoulder, elbow, wrist);
    if (ang == null || ang < 40 || ang > 175) return false;

    // 팔이 어깨-골반 선에서 극단적으로 벗어나면 꼬임
    const armAway = Math.abs(elbow.y - (shoulder.y + hip.y) / 2);
    if (armAway > 42) return false;

    return true;
  };

  const clearBottomHold = () => {
    bottomSince = null;
    bottomLeftAt = null;
    bottomPlausibleMs = 0;
    lastBottomTickAt = 0;
    clearPinWatch();
  };

  const meanJointJump = (prev, next) => {
    if (!prev?.length || !next?.length) return 0;
    const prevById = Object.fromEntries(prev.map((j) => [j.id, j]));
    let sum = 0;
    let n = 0;
    for (const j of next) {
      const p = prevById[j.id];
      if (!p) continue;
      const dx = j.x - p.x;
      const dy = j.y - p.y;
      sum += Math.sqrt(dx * dx + dy * dy);
      n += 1;
    }
    return n ? sum / n : 0;
  };

  const clearDeferredTimers = () => {
    if (pendingSpeakTimer) {
      clearTimeout(pendingSpeakTimer);
      pendingSpeakTimer = null;
    }
    if (pendingCompleteTimer) {
      clearTimeout(pendingCompleteTimer);
      pendingCompleteTimer = null;
    }
  };

  const clearPinWatch = () => {
    if (pinWatchTimer) {
      clearInterval(pinWatchTimer);
      pinWatchTimer = null;
    }
  };

  const syncPinWatch = () => {
    clearPinWatch();
    if (!bottomSince || emergencyFired) return;
    pinWatchTimer = setInterval(() => {
      checkBottomHold();
    }, 250);
  };

  const fireEmergency = () => {
    if (emergencyFired) return;
    emergencyFired = true;
    clearPinWatch();
    clearDeferredTimers();
    if (mockTimer) {
      clearInterval(mockTimer);
      mockTimer = null;
    }
    speakEmergencyLoop();
    handlers.onEmergency?.();
  };

  const emitFormIssues = (joints, score) => {
    const issues = analyzeBenchForm(joints, score);
    const now = Date.now();
    for (const issue of issues) {
      const last = lastFormAt[issue.id] || 0;
      if (now - last < FORM_WARN_COOLDOWN_MS) continue;
      lastFormAt[issue.id] = now;
      if (!emergencyFired) {
        speak(issue.severity === "risk" ? "자세 위험" : "자세 주의", { rate: 1.05 });
      }
      handlers.onFormWarning?.(issue);
    }
  };

  /**
   * 깔림 판정: wall-clock만 믿지 않고,
   * "신뢰 가능한 하단 프레임"이 실제로 쌓인 시간으로 판정한다.
   * (스켈레톤 꼬임으로 bottom에 고정되면 가짜 위급이 나던 문제)
   */
  const checkBottomHold = () => {
    if (emergencyFired || !bottomSince) {
      clearPinWatch();
      return;
    }
    const now = Date.now();
    // 신호가 끊기면 체류 취소
    if (lastPlausibleAt && now - lastPlausibleAt > BENCH_SIGNAL_LOST_MS) {
      clearBottomHold();
      bottomSeen = false;
      return;
    }
    if (bottomLeftAt && now - bottomLeftAt > BENCH_BOTTOM_RESET_GRACE_MS) {
      clearBottomHold();
      return;
    }
    if (bottomPlausibleMs >= BENCH_EMERGENCY_MS) fireEmergency();
  };

  const setPhase = (next) => {
    if (emergencyFired) return;
    if (next === phase) return;
    phase = next;
    handlers.onPhase?.(phase);

    if (phase === "bottom") {
      if (!bottomSince) {
        bottomSince = Date.now();
        bottomPlausibleMs = 0;
        lastBottomTickAt = Date.now();
      }
      bottomLeftAt = null;
      bottomSeen = true;
      bottomAngle = smoothAngle;
      peakAngle = smoothAngle;
      syncPinWatch();
    } else if (phase === "top") {
      clearBottomHold();
    } else if (bottomSince && !bottomLeftAt) {
      bottomLeftAt = Date.now();
    }

    // 하단을 거친 뒤 상단에 도달하면 1회
    if (started && !completed && phase === "top" && bottomSeen && repCount < targetReps) {
      const now = Date.now();
      const enoughInterval = now - lastRepAt >= REP_MIN_INTERVAL_MS;
      const peak = peakAngle != null ? peakAngle : smoothAngle;
      const trough = bottomAngle;
      const cycleDelta =
        peak != null && trough != null
          ? peak - trough
          : smoothAngle != null && trough != null
            ? smoothAngle - trough
            : null;
      const romSpan = romMin != null && romMax != null ? romMax - romMin : null;
      const minDelta =
        romSpan != null && romSpan >= 22
          ? Math.max(REP_MIN_ANGLE_DELTA, romSpan * 0.36)
          : REP_MIN_ANGLE_DELTA;
      const enoughRange = cycleDelta != null && cycleDelta >= minDelta;
      if (!enoughInterval || !enoughRange) {
        if (!enoughRange) {
          bottomSeen = false;
          bottomAngle = null;
          peakAngle = null;
        }
        return;
      }
      bottomSeen = false;
      bottomAngle = null;
      peakAngle = null;
      lastRepAt = now;
      repCount += 1;
      speakRepCount(repCount);
      handlers.onRep?.(repCount);
      if (repCount >= targetReps) {
        completed = true;
        if (pendingCompleteTimer) clearTimeout(pendingCompleteTimer);
        pendingCompleteTimer = setTimeout(() => {
          pendingCompleteTimer = null;
          if (!running || emergencyFired) return;
          speak("세트 완료", { force: true });
          handlers.onComplete?.(repCount);
        }, 750);
      }
    }
  };

  const onFrame = (frame) => {
    if (!running) return;
    const plausible = isPlausibleBenchFrame(frame.joints);
    const lock = bodyLock.update(frame.joints || []);
    const score = smoothScore(frame.score ?? 0);
    alignScore = score;
    handlers.onAlign?.(score);

    if (!started) {
      if (lock.locked) {
        preLockPlausibleStreak = 0;
      } else {
        if (plausible && score >= Math.max(0, BENCH_ALIGN_SOFT - 6)) {
          preLockPlausibleStreak += 1;
        } else {
          preLockPlausibleStreak = Math.max(0, preLockPlausibleStreak - 1);
        }
        if (preLockPlausibleStreak < 14) return;
      }
    }

    const detectedSomething = score > 0 || !!frame.joints?.length;
    if (detectedSomething && !firstDetectAt) firstDetectAt = Date.now();

    const graceOver =
      !!firstDetectAt && Date.now() - firstDetectAt >= BENCH_START_GRACE_MS && detectedSomething;
    const lockBypassReady = !lock.locked && preLockPlausibleStreak >= 14;
    // 시작은 신뢰 프레임이 있을 때만 (노이즈로 자동 시작 방지)
    if (!started && plausible && (score >= BENCH_ALIGN_SOFT || graceOver || lockBypassReady)) {
      started = true;
      if (announceStart) {
        speakTargetReps(targetReps);
        if (pendingSpeakTimer) clearTimeout(pendingSpeakTimer);
        pendingSpeakTimer = setTimeout(() => {
          pendingSpeakTimer = null;
          if (!running || emergencyFired) return;
          speak("운동 시작합니다", { force: true });
        }, 1100);
      }
      handlers.onStart?.();
    }

    if (!started || emergencyFired) return;

    const now = Date.now();
    if (!plausible) {
      // 꼬인 프레임: 카운트/위급에 쓰지 않고, 하단 체류도 끊김으로 처리
      if (bottomSince && !bottomLeftAt) bottomLeftAt = now;
      if (lastPlausibleAt && now - lastPlausibleAt > BENCH_SIGNAL_LOST_MS) {
        clearBottomHold();
        bottomSeen = false;
        phaseCandidate = null;
        phaseCandidateCount = 0;
      }
      checkBottomHold();
      return;
    }

    lastPlausibleAt = now;
    const jump = meanJointJump(lastGoodJoints, frame.joints);
    if (jump > FRAME_JUMP_MAX) {
      if (bottomSince && !bottomLeftAt) bottomLeftAt = now;
      checkBottomHold();
      return;
    }
    lastGoodJoints = frame.joints;
    if (!completed) emitFormIssues(frame.joints, score);

    const rawAngle = benchElbowAngle(frame.joints);
    if (rawAngle != null) {
      // 각도가 한 프레임에 너무 튀면 꼬임 — ROM/위상 갱신 안 함
      if (lastRawAngle != null && Math.abs(rawAngle - lastRawAngle) > ANGLE_JUMP_MAX) {
        lastRawAngle = rawAngle;
        checkBottomHold();
        return;
      }
      lastRawAngle = rawAngle;
      smoothAngle = smoothAngle == null ? rawAngle : smoothAngle + (rawAngle - smoothAngle) * ANGLE_EMA;
      if (romMin == null || smoothAngle < romMin) {
        romMin = romMin == null ? smoothAngle : romMin + (smoothAngle - romMin) * 0.25;
      }
      if (romMax == null || smoothAngle > romMax) {
        romMax = romMax == null ? smoothAngle : romMax + (smoothAngle - romMax) * 0.25;
      }
      if (bottomSeen && (peakAngle == null || smoothAngle > peakAngle)) {
        peakAngle = smoothAngle;
      }
      if (phase === "bottom" && (bottomAngle == null || smoothAngle < bottomAngle)) {
        bottomAngle = smoothAngle;
      }
    }

    const estimated = estimateBenchPhase(frame.joints, {
      angle: smoothAngle,
      currentPhase: phase,
      romMin,
      romMax,
      allowFallback: false,
    });
    if (estimated) {
      if (phaseCandidate !== estimated) {
        phaseCandidate = estimated;
        phaseCandidateCount = 1;
        phaseCandidateSince = Date.now();
      } else {
        phaseCandidateCount += 1;
      }
      const heldMs = Date.now() - phaseCandidateSince;
      if (phaseCandidateCount >= PHASE_STABLE_FRAMES && heldMs >= PHASE_STABLE_MS) {
        setPhase(estimated);
      }
    }

    // 신뢰 가능한 하단 프레임만 위급 체류 시간에 가산
    if (phase === "bottom" && bottomSince && !bottomLeftAt) {
      if (!lastBottomTickAt) lastBottomTickAt = now;
      bottomPlausibleMs += Math.min(400, now - lastBottomTickAt);
      lastBottomTickAt = now;
    } else {
      lastBottomTickAt = 0;
    }

    checkBottomHold();
  };

  let announceStart = true;

  return {
    start({
      mock = true,
      targetReps: nextTarget,
      announceStart: announce = true,
      forceStarted = false,
    } = {}) {
      running = true;
      started = false;
      completed = false;
      phase = "unknown";
      repCount = 0;
      targetReps = Math.max(1, Number(nextTarget ?? handlers.targetReps) || 10);
      bottomSince = null;
      bottomLeftAt = null;
      bottomSeen = false;
      bottomPlausibleMs = 0;
      lastBottomTickAt = 0;
      lastPlausibleAt = 0;
      lastRawAngle = null;
      emergencyFired = false;
      alignScore = 0;
      firstDetectAt = null;
      smoothAngle = null;
      smoothScore = createScoreSmoother();
      phaseCandidate = null;
      phaseCandidateCount = 0;
      phaseCandidateSince = 0;
      lastRepAt = 0;
      bottomAngle = null;
      peakAngle = null;
      romMin = null;
      romMax = null;
      preLockPlausibleStreak = 0;
      lastGoodJoints = null;
      bodyLock.reset();
      announceStart = announce;
      clearPinWatch();
      clearDeferredTimers();
      // 위급 루프가 아닐 때만 일반 TTS 정리 — forceStarted면 휴식이 이미 안내함
      if (!forceStarted) stopSpeaking();

      if (unsub) unsub();
      unsub = subscribePoseFrames(onFrame);

      if (forceStarted) {
        started = true;
        // 휴식 후 다음 세트: 설정한 목표 횟수 안내 → 시작
        speakTargetReps(targetReps);
        if (pendingSpeakTimer) clearTimeout(pendingSpeakTimer);
        pendingSpeakTimer = setTimeout(() => {
          pendingSpeakTimer = null;
          if (!running || emergencyFired) return;
          speak("운동 시작합니다", { force: true });
        }, 1100);
        handlers.onStart?.();
      }

      if (mock) {
        // Expo Go: (정렬) → 시작 → bottom/top 반복 → 설정 횟수만큼 카운트 후 종료
        // 누운 자세(가로 몸통)로 만들어야 plausible 통과
        let t = 0;
        mockTimer = setInterval(() => {
          // 세트 완료 후에도 깔림 감시를 위해 프레임을 계속 넣는다
          if (emergencyFired) {
            if (mockTimer) clearInterval(mockTimer);
            mockTimer = null;
            return;
          }
          if (completed) return;
          t += 1;
          if (!started) {
            // 팔이 펴진 정렬 자세 (elbow ~170°) · 가로 누움
            onFrame({
              score: Math.min(100, 20 + t * 8),
              joints: [
                { id: "shoulder", x: 32, y: 48 },
                { id: "elbow", x: 52, y: 40 },
                { id: "wrist", x: 72, y: 34 },
                { id: "hip", x: 62, y: 52 },
              ],
              source: "mock",
            });
            return;
          }

          const cycle = t % 40;
          let joints;
          if (t > 25 && t % 55 < 8) {
            joints = [
              { id: "shoulder", x: 32, y: 48 },
              { id: "elbow", x: 58, y: 58 },
              { id: "wrist", x: 78, y: 52 },
              { id: "hip", x: 62, y: 52 },
            ];
            onFrame({ score: 48, joints, source: "mock" });
            return;
          }
          if (cycle < 12) {
            // 가슴(하단)
            joints = [
              { id: "shoulder", x: 32, y: 46 },
              { id: "elbow", x: 48, y: 58 },
              { id: "wrist", x: 42, y: 70 },
              { id: "hip", x: 62, y: 52 },
            ];
          } else if (cycle < 22) {
            joints = [
              { id: "shoulder", x: 32, y: 48 },
              { id: "elbow", x: 50, y: 46 },
              { id: "wrist", x: 58, y: 38 },
              { id: "hip", x: 62, y: 52 },
            ];
          } else {
            joints = [
              { id: "shoulder", x: 32, y: 48 },
              { id: "elbow", x: 52, y: 40 },
              { id: "wrist", x: 72, y: 34 },
              { id: "hip", x: 62, y: 52 },
            ];
          }
          onFrame({ score: 70, joints, source: "mock" });
        }, 100);
      }
    },

    /** 위급 즉시 발생 (데모/테스트용) */
    triggerEmergency() {
      if (!running || emergencyFired) return;
      if (!started) {
        started = true;
        handlers.onStart?.();
      }
      phase = "bottom";
      handlers.onPhase?.("bottom");
      fireEmergency();
    },

    /** 위급 TTS 종료 후 같은 세트를 이어서 감시할 수 있게 상태를 되돌린다 */
    clearEmergency() {
      stopSpeaking();
      emergencyFired = false;
      clearBottomHold();
      bottomSeen = false;
      // 위급 직후 바로 다시 울리지 않도록 위상만 리셋. 횟수·started는 유지.
      phase = "unknown";
      handlers.onPhase?.("unknown");
    },

    /** 하단 체류를 위급 조건(12초)까지 맞춘 뒤 판정 */
    forceBottomHold() {
      if (!running || emergencyFired) return;
      if (!started) {
        started = true;
        handlers.onStart?.();
      }
      phase = "mid";
      setPhase("bottom");
      bottomSince = Date.now() - BENCH_EMERGENCY_MS - 500;
      bottomLeftAt = null;
      lastPlausibleAt = Date.now();
      bottomPlausibleMs = BENCH_EMERGENCY_MS + 500;
      checkBottomHold();
    },

    stop({ keepSpeech = false } = {}) {
      running = false;
      if (unsub) unsub();
      unsub = null;
      if (mockTimer) clearInterval(mockTimer);
      mockTimer = null;
      clearPinWatch();
      clearDeferredTimers();
      if (!keepSpeech) stopSpeaking();
    },

    getState() {
      return { started, phase, repCount, targetReps, completed, alignScore, emergencyFired };
    },
  };
}
