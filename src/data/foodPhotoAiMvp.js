/**
 * 호환용 진입점 — 실제 구현은 foodPhotoAi.js
 * (기존 import 경로를 깨지 않기 위해 유지)
 */
export {
  applyServing,
  estimateFoodFromPhoto,
  isFoodVisionConfigured,
  CUISINES,
  cuisineLabel,
} from "./foodPhotoAi";
