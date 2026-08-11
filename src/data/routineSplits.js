import { findExercise, WEEKDAYS } from "./exercises";

/** 요일별 분할 메타 (UI 라벨) */
export const SPLIT_META = {
  월: { code: "A", title: "가슴 & 삼두", focus: "밀기 · 상체 전면", categoryIds: ["chest", "arms-triceps"] },
  화: { code: "B", title: "등 & 이두", focus: "당기기 · 상체 후면", categoryIds: ["back", "arms-biceps"] },
  수: { code: "휴", title: "휴식", focus: "회복", categoryIds: [], rest: true },
  목: { code: "C", title: "어깨", focus: "밀기 · 어깨", categoryIds: ["shoulders"] },
  금: { code: "D", title: "하체", focus: "하체 · 복합", categoryIds: ["legs"] },
  토: { code: "휴", title: "휴식", focus: "회복", categoryIds: [], rest: true },
  일: { code: "휴", title: "휴식", focus: "회복", categoryIds: [], rest: true },
};

function makeItem(exerciseId, sets, reps, weightKg) {
  const ex = findExercise(exerciseId);
  if (!ex) return null;
  const setDetails = Array.from({ length: sets }, () => ({
    reps,
    weightKg,
    done: false,
  }));
  return {
    id: `${exerciseId}-default`,
    exerciseId,
    name: ex.name,
    setDetails,
    sets,
    reps,
    weightKg,
    kcalPerSet: ex.kcalPerSet || 5,
  };
}

/** 기본 주간 루틴 (운동 탭 종목으로 구성) */
export function createDefaultWeekPlan() {
  const plan = {};

  WEEKDAYS.forEach((day) => {
    const meta = SPLIT_META[day];
    if (meta.rest) {
      plan[day] = { type: "rest", title: meta.title, code: meta.code, items: [] };
      return;
    }
    plan[day] = {
      type: "train",
      title: meta.title,
      code: meta.code,
      items: [],
    };
  });

  plan["월"].items = [
    makeItem("bench-press", 4, 10, 60),
    makeItem("chest-press", 3, 12, 40),
    makeItem("dumbbell-fly", 3, 15, 12),
    makeItem("bench-dips", 3, 12, 0),
    makeItem("overhead-extension", 3, 12, 12),
  ].filter(Boolean);

  plan["화"].items = [
    makeItem("lat-pulldown", 4, 10, 45),
    makeItem("seated-row", 3, 12, 40),
    makeItem("pull-up", 3, 8, 0),
    makeItem("barbell-curl", 3, 12, 25),
    makeItem("hammer-curl", 3, 12, 12),
  ].filter(Boolean);

  plan["목"].items = [
    makeItem("shoulder-press", 4, 10, 30),
    makeItem("lateral-raise", 3, 15, 8),
    makeItem("front-raise", 3, 12, 8),
    makeItem("face-pull", 3, 15, 15),
  ].filter(Boolean);

  plan["금"].items = [
    makeItem("squat", 4, 8, 80),
    makeItem("leg-press", 3, 12, 120),
    makeItem("leg-curl", 3, 12, 35),
  ].filter(Boolean);

  // 고유 id (추가/삭제 시 충돌 방지)
  WEEKDAYS.forEach((day) => {
    plan[day].items = plan[day].items.map((it, i) => ({
      ...it,
      id: `${day}-${it.exerciseId}-${i}`,
    }));
  });

  return plan;
}

export function getDayMeta(day) {
  return SPLIT_META[day] || { code: "-", title: "루틴", focus: "", categoryIds: [] };
}

export function countSets(items = []) {
  let total = 0;
  let done = 0;
  items.forEach((it) => {
    const details = it.setDetails || [];
    if (details.length) {
      total += details.length;
      done += details.filter((s) => s.done).length;
    } else {
      total += Number(it.sets) || 0;
    }
  });
  return { total, done, percent: total ? Math.round((done / total) * 100) : 0 };
}

export function estimateMinutes(items = []) {
  const { total } = countSets(items);
  return Math.max(0, total * 3);
}
