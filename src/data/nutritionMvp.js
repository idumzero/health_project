import { getQuickFoodPresets } from "./foodCatalog";

/** @deprecated 카탈로그 quick presets 사용 */
export const FOOD_PRESETS = getQuickFoodPresets();

function round10(n) {
  return Math.round(n / 10) * 10;
}

export function buildAiDietTargets({ profile, inbody, mode = "maintain", workoutMinutes = 0 }) {
  const w = Number(profile?.weightKg) || 70;
  const h = Number(profile?.heightCm) || 170;
  const age = Number(profile?.age) || 28;
  const fat = Number(inbody?.bodyFatPct);
  const ffm = Number.isFinite(fat) ? w * (1 - fat / 100) : w * 0.8;

  const bmr = Number.isFinite(fat)
    ? 370 + 21.6 * ffm
    : 10 * w + 6.25 * h - 5 * age + 5;
  const activity = 1.38 + Math.min(workoutMinutes / 180, 0.25);
  const maintenance = bmr * activity;
  const adjust = mode === "cut" ? -320 : mode === "bulk" ? 260 : 0;
  const targetKcal = Math.max(1400, round10(maintenance + adjust));

  const protein = Math.max(90, Math.round(w * (mode === "cut" ? 1.9 : 1.6)));
  const fatGram = Math.max(40, Math.round((targetKcal * 0.24) / 9));
  const carbs = Math.max(120, Math.round((targetKcal - protein * 4 - fatGram * 9) / 4));

  return {
    mode,
    kcal: targetKcal,
    protein,
    carbs,
    fat: fatGram,
  };
}

export function buildAiMealRecommendation(targets) {
  const split = [
    { meal: "아침", ratio: 0.25, tip: "탄수+단백질 위주로 시작" },
    { meal: "점심", ratio: 0.35, tip: "단백질 30g 이상 확보" },
    { meal: "저녁", ratio: 0.30, tip: "기름진 음식은 줄이고 채소 추가" },
    { meal: "간식", ratio: 0.10, tip: "요거트/과일/단백질 간식" },
  ];
  return split.map((s) => ({
    ...s,
    kcal: round10(targets.kcal * s.ratio),
  }));
}

export function sumNutritionLogs(logs = []) {
  return logs.reduce(
    (acc, x) => ({
      kcal: acc.kcal + (Number(x.kcal) || 0),
      protein: acc.protein + (Number(x.protein) || 0),
      carbs: acc.carbs + (Number(x.carbs) || 0),
      fat: acc.fat + (Number(x.fat) || 0),
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
}
