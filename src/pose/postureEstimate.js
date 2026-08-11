/**
 * 정면/측면/후면 관절(%)로 체형 이상 추정
 * - MediaPipe·Mock 모두 동일 포맷: { id, x, y } (x,y = 0~100)
 * - 의학적 진단이 아닌 スク리닝용 근사치
 */

function byId(joints = []) {
  return Object.fromEntries(joints.map((j) => [j.id, j]));
}

function has(...pts) {
  return pts.every((p) => p && typeof p.x === "number" && typeof p.y === "number");
}

/** 이미지 좌표(y↓)에서 from→to 벡터가 수직 위와 이루는 각(°) */
function angleFromVertical(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return Math.abs((Math.atan2(dx, -dy) * 180) / Math.PI);
}

/** 두 점 사이 거리 */
function dist(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function severityOf(value, safeMax, riskAt) {
  if (value <= safeMax) return "good";
  if (value < riskAt) return "caution";
  return "risk";
}

/**
 * @param {{ front?: object[], side?: object[], back?: object[] }} captures
 */
export function estimatePostureMetrics(captures = {}) {
  const front = byId(captures.front);
  const side = byId(captures.side);
  const back = byId(captures.back);

  const metrics = {};

  // —— 측면: 거북목 (머리/목이 어깨보다 전방) ——
  if (has(side.head, side.shoulder) || has(side.neck, side.shoulder)) {
    const head = side.head || side.neck;
    const shoulder = side.shoulder;
    const fhp = angleFromVertical(shoulder, head);
    metrics.turtleNeck = {
      value: round1(clamp(fhp, 0, 45)),
      safeMax: 12,
      riskAt: 22,
      available: true,
    };
  } else {
    metrics.turtleNeck = { available: false };
  }

  // —— 측면: 라운드숄더 (어깨가 골반보다 전방) ——
  if (has(side.shoulder, side.hip)) {
    const fwd = angleFromVertical(side.hip, side.shoulder);
    // 약간 전방은 정상, 과도하면 라운드
    const rounded = Math.max(0, fwd - 4);
    metrics.roundShoulder = {
      value: round1(clamp(rounded * 1.2, 0, 40)),
      safeMax: 14,
      riskAt: 24,
      available: true,
    };
  } else {
    metrics.roundShoulder = { available: false };
  }

  // —— 측면: 거북등/흉추 후만 근사 (목·어깨가 엉덩이 대비 전방 묶음) ——
  if (has(side.neck || side.head, side.shoulder, side.hip)) {
    const upper = side.neck || side.head;
    const midFwd = angleFromVertical(side.hip, side.shoulder);
    const upperFwd = angleFromVertical(side.shoulder, upper);
    const kyph = midFwd * 0.65 + upperFwd * 0.45;
    metrics.roundBack = {
      value: round1(clamp(kyph, 0, 50)),
      safeMax: 18,
      riskAt: 28,
      available: true,
    };
  } else {
    metrics.roundBack = { available: false };
  }

  // —— 측면: 골반 전방경사 (어깨-엉덩이-무릎) ——
  if (has(side.hip, side.shoulder, side.knee)) {
    const trunk = angleFromVertical(side.hip, side.shoulder);
    // 허벅지는 아래쪽 수직(0°) 기준. angleFromVertical은 위쪽 기준이라
    // 직립 시 ~180°가 나와 |thigh-90|로 쓰면 정상 자세도 항상 주의가 된다.
    const thighDx = side.knee.x - side.hip.x;
    const thighDy = side.knee.y - side.hip.y;
    const thighDev = Math.abs((Math.atan2(thighDx, thighDy) * 180) / Math.PI);
    const tilt = clamp(thighDev * 0.4 + trunk * 0.45, 0, 30);
    metrics.pelvicTilt = {
      value: round1(tilt),
      safeMax: 12,
      riskAt: 18,
      available: true,
    };
  } else {
    metrics.pelvicTilt = { available: false };
  }

  // —— 정면: 머리 측굴 ——
  if (has(front.head, front.lShoulder, front.rShoulder) || has(front.neck, front.lShoulder, front.rShoulder)) {
    const head = front.head || front.neck;
    const midX = (front.lShoulder.x + front.rShoulder.x) / 2;
    const midY = (front.lShoulder.y + front.rShoulder.y) / 2;
    const tilt = angleFromVertical({ x: midX, y: midY }, head);
    metrics.neckTilt = {
      value: round1(clamp(tilt, 0, 25)),
      safeMax: 5,
      riskAt: 10,
      available: true,
      side: head.x >= midX ? "오른쪽" : "왼쪽",
    };
  } else {
    metrics.neckTilt = { available: false };
  }

  // —— 정면: 무릎 내/외반 근사 ——
  if (has(front.lHip, front.rHip, front.lKnee, front.rKnee, front.lAnkle, front.rAnkle)) {
    const hipMid = (front.lHip.x + front.rHip.x) / 2;
    const kneeGap = Math.abs(front.lKnee.x - front.rKnee.x);
    const ankleGap = Math.abs(front.lAnkle.x - front.rAnkle.x) || 1;
    const hipGap = Math.abs(front.lHip.x - front.rHip.x) || 1;
    // 무릎 간격이 발목보다 좁으면 내반(valg? knock-knee = knees closer)
    const ratio = kneeGap / ((hipGap + ankleGap) / 2);
    const deg = round1(clamp(Math.abs(1 - ratio) * 18, 0, 20));
    metrics.kneeValgus = {
      value: deg,
      safeMax: 6,
      riskAt: 12,
      available: true,
      note: ratio < 0.92 ? "무릎이 모이는 경향(외반)" : ratio > 1.08 ? "무릎이 벌어지는 경향(내반)" : "정렬 양호",
    };
  } else {
    metrics.kneeValgus = { available: false };
  }

  // —— 정면: 좌우 체중 편향 (발목·엉덩이 중심) ——
  if (has(front.lAnkle, front.rAnkle, front.lHip, front.rHip)) {
    const ankleMid = (front.lAnkle.x + front.rAnkle.x) / 2;
    const hipMid = (front.lHip.x + front.rHip.x) / 2;
    const shift = round1(clamp(Math.abs(ankleMid - hipMid) * 1.8, 0, 25));
    metrics.weightShift = {
      value: shift,
      safeMax: 5,
      riskAt: 12,
      available: true,
      side: ankleMid > hipMid ? "오른쪽" : "왼쪽",
    };
  } else {
    metrics.weightShift = { available: false };
  }

  // —— 후면: 어깨 높이 차 (상대 cm 근사: %높이 * 스케일) ——
  if (has(back.lShoulder, back.rShoulder)) {
    const dy = Math.abs(back.lShoulder.y - back.rShoulder.y);
    // 화면 % → 대략 cm (키 170cm 가정, 상체 비율)
    const cm = round1(dy * 0.35);
    metrics.shoulderHeight = {
      value: cm,
      safeMax: 1.0,
      riskAt: 2.2,
      available: true,
      higher: back.lShoulder.y < back.rShoulder.y ? "왼쪽" : "오른쪽",
    };
  } else {
    metrics.shoulderHeight = { available: false };
  }

  // —— 후면: 골반 좌우 기울기 ——
  if (has(back.lHip, back.rHip)) {
    const dx = back.rHip.x - back.lHip.x;
    const dy = back.rHip.y - back.lHip.y;
    const ang = round1(clamp(Math.abs((Math.atan2(dy, dx) * 180) / Math.PI), 0, 25));
    metrics.pelvicObliquity = {
      value: ang,
      safeMax: 4,
      riskAt: 9,
      available: true,
      lower: back.lHip.y > back.rHip.y ? "왼쪽" : "오른쪽",
    };
  } else {
    metrics.pelvicObliquity = { available: false };
  }

  // —— 후면: 견갑 익상 근사 (어깨 좌우 전후·높이 비대칭 + 목 치우침) ——
  if (has(back.lShoulder, back.rShoulder, back.neck || back.head)) {
    const neck = back.neck || back.head;
    const midX = (back.lShoulder.x + back.rShoulder.x) / 2;
    const asym = Math.abs(back.lShoulder.y - back.rShoulder.y) + Math.abs(neck.x - midX) * 0.5;
    const pct = round1(clamp(asym * 2.2, 0, 40));
    metrics.scapulaWing = {
      value: pct,
      safeMax: 15,
      riskAt: 25,
      available: true,
    };
  } else {
    metrics.scapulaWing = { available: false };
  }

  return metrics;
}

function itemFromMetric(base, metric, detailGood, detailBad, tip) {
  if (!metric?.available) {
    return {
      ...base,
      value: null,
      severity: "good",
      detail: "해당 면 측정 데이터가 없어 추정하지 못했습니다.",
      tip: "정면·측면·후면을 모두 측정해 주세요.",
      estimated: false,
    };
  }
  const severity = severityOf(metric.value, base.safeMax, metric.riskAt ?? base.safeMax * 1.6);
  return {
    ...base,
    value: metric.value,
    severity,
    detail: severity === "good" ? detailGood(metric) : detailBad(metric),
    tip,
    estimated: true,
  };
}

/**
 * @param {{ front?: object[], side?: object[], back?: object[], viewsCompleted?: string[] }} captures
 */
export function buildDetailedAnalysis(captures = {}) {
  const m = estimatePostureMetrics(captures);
  const viewsCompleted = captures.viewsCompleted || [
    captures.front?.length ? "정면" : null,
    captures.side?.length ? "측면" : null,
    captures.back?.length ? "후면" : null,
  ].filter(Boolean);

  const items = [
    itemFromMetric(
      {
        id: "turtle-neck",
        region: "cervical",
        name: "거북목 (전방두부자세)",
        unit: "°",
        safeMax: 12,
        view: "측면",
      },
      m.turtleNeck,
      () => "머리-어깨 정렬이 양호합니다.",
      (metric) => `머리가 어깨보다 앞으로 나와 있습니다 (추정 ${metric.value}°). 거북목 경향.`,
      "턱 당기기(친턱) · 페이스 풀 · 흉추 신전",
    ),
    itemFromMetric(
      {
        id: "neck-tilt",
        region: "cervical",
        name: "머리 측굴(좌우)",
        unit: "°",
        safeMax: 5,
        view: "정면",
      },
      m.neckTilt,
      () => "머리 좌우 기울기는 정상 범위입니다.",
      (metric) => `머리가 ${metric.side || ""}으로 기울어져 있습니다 (추정 ${metric.value}°).`,
      "상부 승모·흉쇄유돌근 스트레칭, 자세 교정",
    ),
    itemFromMetric(
      {
        id: "round-shoulder",
        region: "shoulder",
        name: "라운드숄더",
        unit: "°",
        safeMax: 14,
        view: "측면",
      },
      m.roundShoulder,
      () => "어깨 전방 말림이 크지 않습니다.",
      (metric) => `어깨가 앞으로 말린 경향입니다 (추정 ${metric.value}°). 라운드숄더 가능성.`,
      "가슴 스트레칭 · 후면 삼각근 · 외회전 강화",
    ),
    itemFromMetric(
      {
        id: "shoulder-height",
        region: "shoulder",
        name: "어깨 높이 좌우차",
        unit: "cm",
        safeMax: 1.0,
        view: "후면",
      },
      m.shoulderHeight,
      () => "어깨 좌우 높이가 비교적 균형적입니다.",
      (metric) => `${metric.higher || ""} 어깨가 더 높게 측정되었습니다 (차이 약 ${metric.value}cm).`,
      "편측 스트레칭 · 승모근 이완 · 중둔근 밸런스",
    ),
    itemFromMetric(
      {
        id: "round-back",
        region: "thoracic",
        name: "거북등 (흉추 후만)",
        unit: "°",
        safeMax: 18,
        view: "측면",
      },
      m.roundBack,
      () => "상부 등 굽음이 허용 범위입니다.",
      (metric) => `상부 등이 굽은 경향입니다 (추정 ${metric.value}°). 거북등 가능성.`,
      "흉추 신전 · 월 슬라이드 · 가슴 열기",
    ),
    itemFromMetric(
      {
        id: "scapula-wing",
        region: "thoracic",
        name: "견갑 익상 징후",
        unit: "%",
        safeMax: 15,
        view: "후면",
      },
      m.scapulaWing,
      () => "견갑 좌우 안정성 지표가 양호합니다.",
      (metric) => `견갑 비대칭·익상 경향이 있습니다 (지표 ${metric.value}%).`,
      "세라투스 전방 · 로우 · 자세 유지 훈련",
    ),
    itemFromMetric(
      {
        id: "pelvic-tilt",
        region: "pelvis",
        name: "골반 전방경사",
        unit: "°",
        safeMax: 12,
        view: "측면",
      },
      m.pelvicTilt,
      () => "골반 전방경사는 허용 범위입니다.",
      (metric) => `골반이 앞으로 기울어진 경향입니다 (추정 ${metric.value}°).`,
      "코어 · 둔근 강화 · 장요근 스트레칭",
    ),
    itemFromMetric(
      {
        id: "pelvic-obliquity",
        region: "pelvis",
        name: "골반 좌우 불균형",
        unit: "°",
        safeMax: 4,
        view: "후면",
      },
      m.pelvicObliquity,
      () => "골반 좌우 높이가 비교적 균형적입니다.",
      (metric) => `골반 ${metric.lower || ""}이(가) 더 낮게 기울어져 있습니다 (추정 ${metric.value}°).`,
      "중둔근 · 측면 스트레칭 · 편측 강화",
    ),
    itemFromMetric(
      {
        id: "knee-valgus",
        region: "knee",
        name: "무릎 내반/외반",
        unit: "°",
        safeMax: 6,
        view: "정면",
      },
      m.kneeValgus,
      (metric) => metric.note || "무릎 정렬은 정상 범위입니다.",
      (metric) => metric.note || `무릎 정렬 편차가 있습니다 (추정 ${metric.value}°).`,
      "스쿼트 시 무릎-발끝 정렬 · 둔근 활성화",
    ),
    itemFromMetric(
      {
        id: "weight-shift",
        region: "knee",
        name: "좌우 체중 편향",
        unit: "%",
        safeMax: 5,
        view: "정면",
      },
      m.weightShift,
      () => "좌우 체중 분포가 비교적 고릅니다.",
      (metric) => `체중이 ${metric.side || ""}으로 치우친 경향입니다 (지표 ${metric.value}%).`,
      "싱글레그 · 밸런스 훈련",
    ),
  ];

  const measured = items.filter((i) => i.estimated && i.value != null);
  const riskCount = measured.filter((i) => i.severity === "risk").length;
  const cautionCount = measured.filter((i) => i.severity === "caution").length;
  const goodCount = measured.filter((i) => i.severity === "good").length;
  const missingCount = items.filter((i) => !i.estimated).length;

  const score = Math.max(
    35,
    Math.min(100, 100 - cautionCount * 6 - riskCount * 14 - missingCount * 3),
  );

  const problems = measured.filter((i) => i.severity !== "good");
  const notes = problems.length
    ? problems.map((i) => i.name)
    : measured.length
      ? ["큰 이상 소견 없음"]
      : ["측정 데이터 부족"];

  // ROM은 정적 자세만으로는 제한적 → 관련 지표에서 유도
  const rom = [
    {
      joint: "경추 전방(거북목 지표)",
      safe: 12,
      measured: m.turtleNeck?.value ?? null,
      unit: "°",
    },
    {
      joint: "어깨 전방(라운드 지표)",
      safe: 14,
      measured: m.roundShoulder?.value ?? null,
      unit: "°",
    },
    {
      joint: "흉추 후만 근사",
      safe: 18,
      measured: m.roundBack?.value ?? null,
      unit: "°",
    },
    {
      joint: "골반 전방경사 근사",
      safe: 12,
      measured: m.pelvicTilt?.value ?? null,
      unit: "°",
    },
  ];

  return {
    turtleNeckDeg: m.turtleNeck?.value ?? null,
    roundShoulderDeg: m.roundShoulder?.value ?? null,
    pelvicTiltDeg: m.pelvicTilt?.value ?? null,
    notes,
    problems: problems.map((i) => ({
      id: i.id,
      name: i.name,
      severity: i.severity,
      value: i.value,
      unit: i.unit,
      detail: i.detail,
      tip: i.tip,
    })),
    capturedAt: new Date().toISOString(),
    score,
    summary: {
      good: goodCount,
      caution: cautionCount,
      risk: riskCount,
      missing: missingCount,
    },
    items,
    rom,
    viewsCompleted,
    source: "joint-estimate",
    disclaimer:
      "카메라 관절 기반 추정입니다. 의료 진단이 아니며, 촬영 각도·거리에 따라 오차가 있을 수 있습니다.",
  };
}
