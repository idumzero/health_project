/**
 * 음식 사진 → 실제 비전 인식 (Google Gemini)
 *
 * 설정: EXPO_PUBLIC_GEMINI_API_KEY 또는 app.json extra.geminiApiKey
 * 키 발급: https://aistudio.google.com/apikey
 *
 * 네이티브 모듈(FileSystem)은 함수 안에서만 require — 앱 시작 크래시 방지
 */

import Constants from "expo-constants";
import {
  cuisineLabel,
  foodsByCuisine,
  matchFoodInCatalog,
  resolveCandidatesFromNames,
} from "./foodCatalog";

const GEMINI_MODEL = "gemini-2.0-flash";

export function applyServing(entry, serving = 1) {
  const s = Math.max(0.25, Number(serving) || 1);
  return {
    ...entry,
    serving: s,
    kcal: Math.round((Number(entry.kcal) || 0) * s),
    protein: Math.round((Number(entry.protein) || 0) * s),
    carbs: Math.round((Number(entry.carbs) || 0) * s),
    fat: Math.round((Number(entry.fat) || 0) * s),
  };
}

function getApiKey() {
  const fromEnv =
    (typeof process !== "undefined" && process.env?.EXPO_PUBLIC_GEMINI_API_KEY) || "";
  const fromExtra = Constants.expoConfig?.extra?.geminiApiKey || "";
  return String(fromEnv || fromExtra || "").trim();
}

export function isFoodVisionConfigured() {
  return getApiKey().length > 10;
}

async function imageUriToBase64(uri) {
  // eslint-disable-next-line global-require
  const FileSystem = require("expo-file-system");
  const encoding = FileSystem.EncodingType?.Base64 || "base64";
  const base64 = await FileSystem.readAsStringAsync(uri, { encoding });
  const lower = String(uri).toLowerCase();
  let mime = "image/jpeg";
  if (lower.includes(".png")) mime = "image/png";
  else if (lower.includes(".webp")) mime = "image/webp";
  return { base64, mime };
}

function cuisineIdFromLabel(label = "") {
  const s = String(label).toLowerCase();
  if (/한식|korean|korea/.test(s)) return "korean";
  if (/중식|chinese|china/.test(s)) return "chinese";
  if (/일식|japanese|japan|sushi|ramen/.test(s)) return "japanese";
  if (/양식|western|american|italian|유럽/.test(s)) return "western";
  if (/분식|간식|snack|디저트|dessert/.test(s)) return "snack";
  if (/음료|drink|beverage|coffee|커피/.test(s)) return "drink";
  return null;
}

function extractJson(text = "") {
  const cleaned = String(text)
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const m = cleaned.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
      return JSON.parse(m[0]);
    } catch {
      return null;
    }
  }
}

async function callGeminiVision(base64, mime) {
  const key = getApiKey();
  if (!key) {
    const err = new Error(
      "Gemini API 키가 없습니다.\n.env에 EXPO_PUBLIC_GEMINI_API_KEY를 넣어 주세요.",
    );
    err.code = "NO_API_KEY";
    throw err;
  }

  const prompt = `당신은 음식 인식 전문가입니다. 사진 속 음식을 식별하세요.
반드시 아래 JSON만 출력하세요. 설명 문장 금지.
{
  "foods": ["한국어 음식명1", "음식명2"],
  "cuisine": "한식|중식|일식|양식|분식|음료|기타",
  "confidence": 0.0,
  "servingHint": 1,
  "notes": "한 줄 메모"
}
규칙:
- foods는 사진에 실제로 보이는 음식만, 최대 5개
- cuisine은 한식/중식/일식/양식/분식/음료 중 하나
- confidence는 0~1
- 한국에서 흔히 부르는 이름을 우선 사용`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(key)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            { inline_data: { mime_type: mime, data: base64 } },
          ],
        },
      ],
      generationConfig: { temperature: 0.2, maxOutputTokens: 512 },
    }),
  });

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body?.error?.message || `인식 서버 오류 (${res.status})`);
    err.code = "GEMINI_HTTP";
    throw err;
  }

  const text =
    body?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") || "";
  const parsed = extractJson(text);
  if (!parsed?.foods?.length) {
    const err = new Error("음식을 인식하지 못했습니다. 가까이·밝은 곳에서 다시 찍어 주세요.");
    err.code = "NO_FOOD";
    throw err;
  }
  return parsed;
}

function enrichWithNutrition(ai, catalogHits) {
  if (catalogHits.length) {
    return catalogHits.map((c) => ({
      id: c.id,
      name: c.name,
      mealType: c.mealType,
      cuisine: c.cuisine,
      cuisineLabel: c.cuisineLabel || cuisineLabel(c.cuisine),
      kcal: c.kcal,
      protein: c.protein,
      carbs: c.carbs,
      fat: c.fat,
      matchScore: c.matchScore,
    }));
  }

  const cuisine = cuisineIdFromLabel(ai.cuisine) || "korean";
  return (ai.foods || []).slice(0, 3).map((name, i) => ({
    id: `ai-${i}-${name}`,
    name,
    mealType: "식사",
    cuisine,
    cuisineLabel: cuisineLabel(cuisine),
    kcal: 450,
    protein: 20,
    carbs: 50,
    fat: 15,
    matchScore: 0,
    estimated: true,
  }));
}

/**
 * 사진 URI → 유사 음식 후보
 * 실패 시 throw (호출부에서 Alert로 처리 — 앱이 죽지 않음)
 */
export async function estimateFoodFromPhoto(uri) {
  if (!uri) throw new Error("이미지 경로가 없습니다.");

  const { base64, mime } = await imageUriToBase64(uri);
  const ai = await callGeminiVision(base64, mime);

  const cuisine = cuisineIdFromLabel(ai.cuisine);
  const names = Array.isArray(ai.foods) ? ai.foods.map(String) : [];
  let hits = resolveCandidatesFromNames(names, cuisine);

  if (hits.length < 2) {
    const seen = new Set(hits.map((h) => h.id));
    for (const n of names) {
      const m = matchFoodInCatalog(n, null);
      if (!m || seen.has(m.food.id)) continue;
      seen.add(m.food.id);
      hits.push({
        ...m.food,
        matchScore: m.score,
        cuisineLabel: cuisineLabel(m.food.cuisine),
      });
    }
  }

  if (cuisine && hits.length < 3) {
    for (const f of foodsByCuisine(cuisine)) {
      if (hits.some((h) => h.id === f.id)) continue;
      hits.push({ ...f, matchScore: 20, cuisineLabel: cuisineLabel(f.cuisine) });
      if (hits.length >= 5) break;
    }
  }

  const candidates = enrichWithNutrition(ai, hits).slice(0, 6);
  if (!candidates.length) {
    throw new Error("비슷한 음식 후보를 찾지 못했습니다.");
  }

  return {
    top: candidates[0],
    candidates,
    confidence: Math.max(0.15, Math.min(0.98, Number(ai.confidence) || 0.7)),
    cuisine,
    cuisineLabel: cuisine ? cuisineLabel(cuisine) : String(ai.cuisine || "기타"),
    detectedNames: names,
    servingHint: Number(ai.servingHint) || 1,
    note:
      ai.notes ||
      `AI가 "${names.join(", ")}"으로 인식했습니다. 후보를 고른 뒤 분량을 확인하세요.`,
    source: "gemini",
  };
}

export { CUISINES, cuisineLabel } from "./foodCatalog";
