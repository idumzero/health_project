import AsyncStorage from "@react-native-async-storage/async-storage";

export const APP_STORAGE_KEY = "fitguard/app-v1";

/**
 * @typedef {{
 *   profile?: object,
 *   inbody?: object,
 *   bodyAnalysis?: object|null,
 *   weekPlan?: object,
 *   myRoutines?: array,
 *   reports?: object,
 * }} AppSnapshot
 */

/**
 * @returns {Promise<AppSnapshot|null>}
 */
export async function loadAppSnapshot() {
  try {
    const raw = await AsyncStorage.getItem(APP_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * @param {AppSnapshot} data
 */
export async function saveAppSnapshot(data) {
  try {
    const payload = {
      profile: data.profile ?? null,
      inbody: data.inbody ?? null,
      bodyAnalysis: data.bodyAnalysis ?? null,
      weekPlan: data.weekPlan ?? null,
      myRoutines: Array.isArray(data.myRoutines) ? data.myRoutines : [],
      reports: data.reports && typeof data.reports === "object" ? data.reports : {},
      savedAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(APP_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}
