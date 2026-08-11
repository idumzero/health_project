/**
 * 인바디 + 체형분석 결합 → 개인 맞춤 안전 가동범위 · 일일 볼륨
 *
 * 산출은 결정론적 공식입니다 (동일 입력 → 동일 결과).
 * 의료 처방·1RM 실측을 대체하지 않으며, 데이터 완성도에 따라 신뢰도(confidence)를 표시합니다.
 */

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function round(n, digits = 1) {
  const p = 10 ** digits;
  return Math.round(n * p) / p;
}

function itemById(bodyAnalysis, id) {
  return (bodyAnalysis?.items || []).find((i) => i.id === id) || null;
}

function severityFactor(severity) {
  if (severity === "risk") return 0.72;
  if (severity === "caution") return 0.88;
  return 1;
}

function metricSeverity(bodyAnalysis, id) {
  return itemById(bodyAnalysis, id)?.severity || "good";
}

/**
 * 부위별 근육 불균형 지수 (0=균형, 높을수록 불균형)
 * - 인바디 수기 값 우선
 * - 없으면 체형분석 좌우/전후 지표로 추정
 */
export function estimateMuscleImbalance(inbody = {}, bodyAnalysis = null) {
  const upperLower =
    inbody.upperLowerImbalancePct != null
      ? num(inbody.upperLowerImbalancePct)
      : (() => {
          const rs = num(bodyAnalysis?.roundShoulderDeg);
          const pt = num(bodyAnalysis?.pelvicTiltDeg);
          const rb = itemById(bodyAnalysis, "round-back");
          return round(clamp((rs + pt + num(rb?.value)) / 6, 0, 30), 1);
        })();

  const leftRight =
    inbody.leftRightImbalancePct != null
      ? num(inbody.leftRightImbalancePct)
      : (() => {
          const sh = itemById(bodyAnalysis, "shoulder-height");
          const po = itemById(bodyAnalysis, "pelvic-obliquity");
          const ws = itemById(bodyAnalysis, "weight-shift");
          return round(
            clamp(num(sh?.value) * 4 + num(po?.value) * 1.2 + num(ws?.value) * 0.8, 0, 30),
            1,
          );
        })();

  const pushPull =
    inbody.pushPullImbalancePct != null
      ? num(inbody.pushPullImbalancePct)
      : round(
          clamp(
            num(bodyAnalysis?.roundShoulderDeg) * 0.55 +
              num(itemById(bodyAnalysis, "scapula-wing")?.value) * 0.25,
            0,
            30,
          ),
          1,
        );

  return {
    upperLowerPct: upperLower,
    leftRightPct: leftRight,
    pushPullPct: pushPull,
    level:
      Math.max(upperLower, leftRight, pushPull) >= 18
        ? "high"
        : Math.max(upperLower, leftRight, pushPull) >= 10
          ? "moderate"
          : "low",
  };
}

/**
 * 관절별 안전 가동범위 (개인화)
 * baseSafe: 일반 성인 참고값 → 체형 severity · 근육량 · 불균형으로 축소
 */
function buildSafeRom({ bodyAnalysis, muscleKg, weightKg, imbalance }) {
  const ffmiProxy = muscleKg / ((num(weightKg, 70) / 100) ** 2 || 1);
  const massBonus = clamp((ffmiProxy - 16) * 0.015, -0.08, 0.06);
  const imbalancePenalty =
    imbalance.level === "high" ? 0.12 : imbalance.level === "moderate" ? 0.06 : 0;

  const joints = [
    {
      id: "cervical-flexion",
      joint: "경추 굴곡/안정",
      baseSafe: 22,
      unit: "°",
      linked: ["turtle-neck", "neck-tilt"],
      note: "거북목·측굴이 있으면 과신전·과굴곡을 제한합니다.",
    },
    {
      id: "shoulder-flexion",
      joint: "어깨 굴곡",
      baseSafe: 160,
      unit: "°",
      linked: ["round-shoulder", "shoulder-height"],
      note: "라운드숄더·어깨 비대칭 시 오버헤드 각도를 낮춥니다.",
    },
    {
      id: "shoulder-horizontal",
      joint: "어깨 수평외전(벤치)",
      baseSafe: 75,
      unit: "°",
      linked: ["round-shoulder", "scapula-wing"],
      note: "벤치 시 팔꿈치가 몸통에서 벌어지는 최대각을 제한합니다.",
    },
    {
      id: "thoracic-extension",
      joint: "흉추 신전",
      baseSafe: 25,
      unit: "°",
      linked: ["round-back", "turtle-neck"],
      note: "거북등 경향 시 무리한 신전보다 가동 회복을 우선합니다.",
    },
    {
      id: "hip-extension",
      joint: "고관절 신전",
      baseSafe: 20,
      unit: "°",
      linked: ["pelvic-tilt"],
      note: "전방경사 시 과도한 신전·과신전 허리를 제한합니다.",
    },
    {
      id: "knee-flexion-squat",
      joint: "스쿼트 무릎 굴곡",
      baseSafe: 110,
      unit: "°",
      linked: ["knee-valgus", "pelvic-obliquity", "weight-shift"],
      note: "무릎·골반 불균형 시 깊이(고관절 굴곡)를 줄입니다.",
    },
  ];

  return joints.map((j) => {
    const sevs = j.linked.map((id) => metricSeverity(bodyAnalysis, id));
    const worst = sevs.includes("risk") ? "risk" : sevs.includes("caution") ? "caution" : "good";
    const factor = clamp(severityFactor(worst) - imbalancePenalty + massBonus, 0.55, 1.05);
    const measured = j.linked
      .map((id) => itemById(bodyAnalysis, id))
      .find((it) => it?.value != null);
    const personalSafe = round(j.baseSafe * factor, 0);
    const measuredVal = measured?.value ?? null;
    const status =
      measuredVal == null
        ? "unknown"
        : measuredVal <= personalSafe * 0.55 && worst === "good"
          ? "ok"
          : worst === "risk"
            ? "limit"
            : worst === "caution"
              ? "caution"
              : "ok";

    return {
      id: j.id,
      joint: j.joint,
      unit: j.unit,
      baseSafe: j.baseSafe,
      personalSafe,
      factor: round(factor, 2),
      severity: worst,
      status,
      measuredHint: measuredVal,
      measuredUnit: measured?.unit,
      linkedNames: j.linked
        .map((id) => itemById(bodyAnalysis, id)?.name)
        .filter(Boolean),
      note: j.note,
      guidance:
        status === "limit"
          ? "고위험 · 가동 범위를 개인 한도 이하로 유지하고 교정 운동을 우선하세요."
          : status === "caution"
            ? "주의 · 개인 한도 내에서만 가동하고 워밍업을 늘리세요."
            : status === "unknown"
              ? "체형 측정 후 한도가 더 정확해집니다."
              : "현재 한도 내에서 정상 진행 가능합니다.",
    };
  });
}

/**
 * 상대근력 기반 시작 중량 (초급~중급 휴리스틱)
 * - 벤치: BW * (0.40~0.70) * 근육비율·자세계수
 * - 스쿼트: BW * (0.55~0.95) * ...
 */
function buildLiftTargets({ weightKg, muscleKg, bodyFatPct, imbalance, bodyAnalysis }) {
  const bw = clamp(num(weightKg, 70), 40, 160);
  const smm = clamp(num(muscleKg, bw * 0.4), 15, 60);
  const smmRatio = smm / bw;
  const leanFactor = clamp(0.75 + smmRatio * 0.9, 0.7, 1.25);
  const fatPenalty = clamp(1 - (num(bodyFatPct, 18) - 15) * 0.008, 0.85, 1.05);
  const imbPenalty =
    imbalance.level === "high" ? 0.9 : imbalance.level === "moderate" ? 0.95 : 1;

  const shoulderFactor = severityFactor(metricSeverity(bodyAnalysis, "round-shoulder")) *
    severityFactor(metricSeverity(bodyAnalysis, "turtle-neck"));
  const lowerFactor =
    severityFactor(metricSeverity(bodyAnalysis, "knee-valgus")) *
    severityFactor(metricSeverity(bodyAnalysis, "pelvic-tilt")) *
    severityFactor(metricSeverity(bodyAnalysis, "pelvic-obliquity"));

  const plateRound = (kg) => {
    // 2.5kg 단위 반올림 (바벨 플레이트 현실)
    return Math.max(20, Math.round(kg / 2.5) * 2.5);
  };

  const benchStart = plateRound(bw * 0.5 * leanFactor * fatPenalty * imbPenalty * shoulderFactor);
  const squatStart = plateRound(bw * 0.7 * leanFactor * fatPenalty * imbPenalty * lowerFactor);
  const deadliftStart = plateRound(bw * 0.85 * leanFactor * fatPenalty * imbPenalty * lowerFactor);
  const ohpStart = plateRound(bw * 0.3 * leanFactor * fatPenalty * imbPenalty * shoulderFactor);

  const makeLift = (id, name, startKg, regionFactor) => {
    const reps = regionFactor < 0.85 ? 8 : 10;
    const sets = regionFactor < 0.8 ? 3 : 4;
    const workingKg = plateRound(startKg * 0.92);
    const volume = workingKg * reps * sets;
    return {
      id,
      name,
      startKg,
      workingKg,
      sets,
      reps,
      volumeKg: volume,
      rpeHint: regionFactor < 0.85 ? "RPE 6~7 (여유)" : "RPE 7~8",
      caution:
        regionFactor < 0.85
          ? "관련 체형 이슈로 중량·가동을 보수적으로 설정했습니다."
          : "기본 개인화 중량입니다. 통증이 있으면 즉시 하향하세요.",
    };
  };

  return {
    bench: makeLift("bench-press", "벤치프레스", benchStart, shoulderFactor * imbPenalty),
    squat: makeLift("squat", "스쿼트", squatStart, lowerFactor * imbPenalty),
    deadlift: makeLift("deadlift", "데드리프트", deadliftStart, lowerFactor * imbPenalty),
    ohp: makeLift("overhead-press", "오버헤드 프레스", ohpStart, shoulderFactor * imbPenalty),
  };
}

/**
 * 일일 목표 볼륨·칼로리·세트
 */
function buildDailyTargets({ weightKg, muscleKg, lifts, imbalance, bodyAnalysis }) {
  const bw = num(weightKg, 70);
  const smm = num(muscleKg, 30);
  // 일일 총 볼륨(kg): 골격근량 기반 + 체중
  const baseVolume = smm * 85 + bw * 12;
  const postureScore = num(bodyAnalysis?.score, 70);
  const postureFactor = clamp(0.7 + postureScore / 250, 0.7, 1.05);
  const imbFactor =
    imbalance.level === "high" ? 0.82 : imbalance.level === "moderate" ? 0.92 : 1;

  const targetVolumeKg = Math.round(baseVolume * postureFactor * imbFactor);
  const targetSets = clamp(Math.round(12 + smm * 0.22 * postureFactor), 10, 24);
  const targetRepsTotal = targetSets * 9;

  // 저항운동 kcal ≈ MET 6 * 3.5 * bw / 200 * minutes
  const estMinutes = clamp(Math.round(targetSets * 2.2), 25, 70);
  const targetKcal = Math.round(((6 * 3.5 * bw) / 200) * estMinutes);

  const focus =
    metricSeverity(bodyAnalysis, "turtle-neck") !== "good" ||
    metricSeverity(bodyAnalysis, "round-shoulder") !== "good"
      ? "상체 교정·안전 가동 우선 (푸시 볼륨 제한)"
      : metricSeverity(bodyAnalysis, "knee-valgus") !== "good" ||
          metricSeverity(bodyAnalysis, "pelvic-tilt") !== "good"
        ? "하체 정렬·코어 우선 (스쿼트 깊이·중량 제한)"
        : "전신 균형 볼륨";

  return {
    targetVolumeKg,
    targetSets,
    targetRepsTotal,
    targetKcal,
    estMinutes,
    focus,
    sampleDay: [
      {
        exercise: lifts.bench.name,
        sets: lifts.bench.sets,
        reps: lifts.bench.reps,
        weightKg: lifts.bench.workingKg,
        volumeKg: lifts.bench.volumeKg,
      },
      {
        exercise: lifts.squat.name,
        sets: lifts.squat.sets,
        reps: lifts.squat.reps,
        weightKg: lifts.squat.workingKg,
        volumeKg: lifts.squat.volumeKg,
      },
    ],
  };
}

function buildConfidence({ profile, inbody, bodyAnalysis }) {
  let score = 0;
  const missing = [];
  if (num(profile?.weightKg) > 0) score += 15;
  else missing.push("체중");
  if (num(profile?.heightCm) > 0) score += 10;
  else missing.push("신장");
  if (num(inbody?.skeletalMuscleKg) > 0) score += 25;
  else missing.push("골격근량");
  if (num(inbody?.bodyFatPct) > 0) score += 10;
  else missing.push("체지방률");
  if (bodyAnalysis?.items?.length) score += 30;
  else missing.push("체형분석 3면");
  if (inbody?.source && inbody.source !== "default") score += 10;
  else missing.push("인바디 실측/수기 갱신");

  return {
    score: clamp(score, 0, 100),
    level: score >= 80 ? "high" : score >= 55 ? "medium" : "low",
    missing,
    label:
      score >= 80 ? "높음" : score >= 55 ? "보통" : "낮음 (데이터 보완 권장)",
  };
}

/**
 * @returns 대시보드용 개인화 플랜
 */
export function buildPersonalizedPlan({ profile = {}, inbody = {}, bodyAnalysis = null } = {}) {
  const weightKg = num(profile.weightKg, 70);
  const heightCm = num(profile.heightCm, 175);
  const muscleKg = num(inbody.skeletalMuscleKg, weightKg * 0.42);
  const bodyFatPct = num(inbody.bodyFatPct, 18);
  const bmi =
    num(inbody.bmi) ||
    round(weightKg / ((heightCm / 100) ** 2), 1);
  const ffmi =
    num(inbody.ffmi) ||
    round(muscleKg / ((heightCm / 100) ** 2), 1);

  const imbalance = estimateMuscleImbalance(inbody, bodyAnalysis);
  const safeRom = buildSafeRom({ bodyAnalysis, muscleKg, weightKg, imbalance });
  const lifts = buildLiftTargets({
    weightKg,
    muscleKg,
    bodyFatPct,
    imbalance,
    bodyAnalysis,
  });
  const daily = buildDailyTargets({
    weightKg,
    muscleKg,
    lifts,
    imbalance,
    bodyAnalysis,
  });
  const confidence = buildConfidence({ profile, inbody, bodyAnalysis });

  const alerts = [];
  safeRom
    .filter((r) => r.status === "limit" || r.severity === "risk")
    .forEach((r) => alerts.push(`${r.joint}: ${r.guidance}`));
  if (imbalance.level === "high") {
    alerts.push("부위별 근육 불균형이 큽니다. 편측·후면 강화 비중을 높이세요.");
  }
  if (confidence.score < 55) {
    alerts.push(`데이터 보완 필요: ${confidence.missing.join(", ")}`);
  }

  return {
    generatedAt: new Date().toISOString(),
    inputs: {
      weightKg,
      heightCm,
      skeletalMuscleKg: muscleKg,
      bodyFatPct,
      bmi,
      ffmi,
      postureScore: bodyAnalysis?.score ?? null,
      turtleNeckDeg: bodyAnalysis?.turtleNeckDeg ?? null,
      roundShoulderDeg: bodyAnalysis?.roundShoulderDeg ?? null,
    },
    imbalance,
    safeRom,
    lifts,
    daily,
    confidence,
    alerts,
    disclaimer:
      "본 수치는 인바디·체형 관절 추정을 결합한 공식 기반 개인화 가이드입니다. 통증·질환이 있으면 전문가 상담 후 조정하세요.",
  };
}

/** 리포트 실적 vs 일일 목표 */
export function compareDailyProgress(plan, report) {
  if (!plan?.daily) return null;
  const workouts = report?.workouts || [];
  const volume =
    report?.totalWeight ||
    workouts.reduce((s, w) => s + (Number(w.totalWeight) || 0), 0);
  const sets = workouts.reduce((s, w) => s + (Number(w.sets) || 0), 0);
  const kcal = report?.calories || workouts.reduce((s, w) => s + (Number(w.calories) || 0), 0);

  const tv = plan.daily.targetVolumeKg || 1;
  const ts = plan.daily.targetSets || 1;
  const tk = plan.daily.targetKcal || 1;

  return {
    volume: { actual: Math.round(volume), target: plan.daily.targetVolumeKg, pct: clamp(Math.round((volume / tv) * 100), 0, 999) },
    sets: { actual: sets, target: plan.daily.targetSets, pct: clamp(Math.round((sets / ts) * 100), 0, 999) },
    kcal: { actual: Math.round(kcal), target: plan.daily.targetKcal, pct: clamp(Math.round((kcal / tk) * 100), 0, 999) },
  };
}
