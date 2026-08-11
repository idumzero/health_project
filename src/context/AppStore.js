import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { todayKey, WEEKDAYS } from "../data/exercises";
import { createDefaultWeekPlan, getDayMeta } from "../data/routineSplits";
import { loadAppSnapshot, saveAppSnapshot } from "../storage/appStorage";

const AppStoreContext = createContext(null);

const DEFAULT_PROFILE = {
  name: "사용자",
  age: 28,
  heightCm: 175,
  weightKg: 72,
  bodyType: "약간 라운드숄더 · 거북목 경향",
};

const DEFAULT_INBODY = {
  skeletalMuscleKg: 32.4,
  bodyFatPct: 18.2,
  bmi: 23.4,
  ffmi: 18.1,
  upperLowerImbalancePct: null,
  leftRightImbalancePct: null,
  pushPullImbalancePct: null,
  syncedAt: "2026-07-29",
  source: "default",
};

export function AppStoreProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [inbody, setInbody] = useState(DEFAULT_INBODY);
  const [bodyAnalysis, setBodyAnalysis] = useState(null);
  const [weekPlan, setWeekPlan] = useState(createDefaultWeekPlan);
  const [myRoutines, setMyRoutines] = useState([]);
  const [reports, setReports] = useState({});
  const saveTimerRef = useRef(null);
  const hydratedRef = useRef(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const snap = await loadAppSnapshot();
        if (!alive) return;
        if (snap) {
          if (snap.profile && typeof snap.profile === "object") {
            setProfile({ ...DEFAULT_PROFILE, ...snap.profile });
          }
          if (snap.inbody && typeof snap.inbody === "object") {
            setInbody({ ...DEFAULT_INBODY, ...snap.inbody });
          }
          if (snap.bodyAnalysis !== undefined) {
            setBodyAnalysis(snap.bodyAnalysis);
          }
          if (snap.weekPlan && typeof snap.weekPlan === "object") {
            setWeekPlan(snap.weekPlan);
          }
          if (Array.isArray(snap.myRoutines)) {
            setMyRoutines(snap.myRoutines);
          }
          if (snap.reports && typeof snap.reports === "object") {
            setReports(snap.reports);
          }
        }
      } catch {
        // 저장 데이터 문제여도 앱은 기본값으로 기동
      } finally {
        if (!alive) return;
        hydratedRef.current = true;
        setReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!ready || !hydratedRef.current) return undefined;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      saveAppSnapshot({
        profile,
        inbody,
        bodyAnalysis,
        weekPlan,
        myRoutines,
        reports,
      });
    }, 400);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [ready, profile, inbody, bodyAnalysis, weekPlan, myRoutines, reports]);

  const saveBodyAnalysis = (result) => {
    setBodyAnalysis(result);
    const key = todayKey();
    setReports((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] || { workouts: [], calories: 0, totalWeight: 0 }),
        bodyAnalysis: result,
      },
    }));
  };

  const setDayType = (day, type) => {
    const meta = getDayMeta(day);
    setWeekPlan((prev) => ({
      ...prev,
      [day]:
        type === "rest"
          ? { type: "rest", title: meta.title, code: meta.code, items: [] }
          : {
              ...prev[day],
              type: "train",
              title: prev[day]?.title || meta.title,
              code: prev[day]?.code || meta.code,
            },
    }));
  };

  const addExerciseToDay = (day, exercise) => {
    setWeekPlan((prev) => {
      const meta = getDayMeta(day);
      const current = prev[day] || {
        type: "train",
        title: meta.title,
        code: meta.code,
        items: [],
      };
      const setDetails = [
        { reps: 10, weightKg: 20, done: false },
        { reps: 10, weightKg: 20, done: false },
        { reps: 10, weightKg: 20, done: false },
      ];
      return {
        ...prev,
        [day]: {
          type: "train",
          title: current.title || meta.title,
          code: current.code || meta.code,
          items: [
            ...current.items,
            {
              id: `${exercise.id}-${Date.now()}`,
              exerciseId: exercise.id,
              name: exercise.name,
              setDetails,
              sets: setDetails.length,
              reps: setDetails[0].reps,
              weightKg: setDetails[0].weightKg,
              kcalPerSet: exercise.kcalPerSet || 5,
            },
          ],
        },
      };
    });
  };

  const toggleSetDone = (day, itemId, setIndex) => {
    setWeekPlan((prev) => {
      const current = prev[day];
      if (!current) return prev;
      return {
        ...prev,
        [day]: {
          ...current,
          items: current.items.map((it) => {
            if (it.id !== itemId) return it;
            const details = normalizeSetDetails(it);
            const nextDetails = details.map((s, i) =>
              i === setIndex ? { ...s, done: !s.done } : s,
            );
            return { ...it, setDetails: nextDetails, sets: nextDetails.length };
          }),
        },
      };
    });
  };

  const resetDayProgress = (day) => {
    setWeekPlan((prev) => {
      const current = prev[day];
      if (!current) return prev;
      return {
        ...prev,
        [day]: {
          ...current,
          items: current.items.map((it) => ({
            ...it,
            setDetails: normalizeSetDetails(it).map((s) => ({ ...s, done: false })),
          })),
        },
      };
    });
  };

  const updateSessionItem = (day, itemId, patch) => {
    setWeekPlan((prev) => {
      const current = prev[day];
      if (!current) return prev;
      return {
        ...prev,
        [day]: {
          ...current,
          items: current.items.map((it) => {
            if (it.id !== itemId) return it;
            const next = { ...it, ...patch };
            if (patch.setDetails) {
              next.sets = patch.setDetails.length;
              next.reps = patch.setDetails[0]?.reps ?? next.reps;
              next.weightKg = patch.setDetails[0]?.weightKg ?? next.weightKg;
            }
            return next;
          }),
        },
      };
    });
  };

  const updateSetDetail = (day, itemId, setIndex, field, value) => {
    setWeekPlan((prev) => {
      const current = prev[day];
      if (!current) return prev;
      return {
        ...prev,
        [day]: {
          ...current,
          items: current.items.map((it) => {
            if (it.id !== itemId) return it;
            const details = normalizeSetDetails(it);
            const nextDetails = details.map((s, i) =>
              i === setIndex ? { ...s, [field]: Number(value) || 0 } : s,
            );
            return {
              ...it,
              setDetails: nextDetails,
              sets: nextDetails.length,
              reps: nextDetails[0]?.reps ?? 0,
              weightKg: nextDetails[0]?.weightKg ?? 0,
            };
          }),
        },
      };
    });
  };

  const addSetToItem = (day, itemId) => {
    setWeekPlan((prev) => {
      const current = prev[day];
      if (!current) return prev;
      return {
        ...prev,
        [day]: {
          ...current,
          items: current.items.map((it) => {
            if (it.id !== itemId) return it;
            const details = normalizeSetDetails(it);
            const last = details[details.length - 1] || { reps: 10, weightKg: 20, done: false };
            const nextDetails = [...details, { reps: last.reps, weightKg: last.weightKg, done: false }];
            return {
              ...it,
              setDetails: nextDetails,
              sets: nextDetails.length,
            };
          }),
        },
      };
    });
  };

  const removeSetFromItem = (day, itemId, setIndex) => {
    setWeekPlan((prev) => {
      const current = prev[day];
      if (!current) return prev;
      return {
        ...prev,
        [day]: {
          ...current,
          items: current.items.map((it) => {
            if (it.id !== itemId) return it;
            const details = normalizeSetDetails(it);
            if (details.length <= 1) return it;
            const nextDetails = details.filter((_, i) => i !== setIndex);
            return {
              ...it,
              setDetails: nextDetails,
              sets: nextDetails.length,
              reps: nextDetails[0]?.reps ?? 0,
              weightKg: nextDetails[0]?.weightKg ?? 0,
            };
          }),
        },
      };
    });
  };

  const removeSessionItem = (day, itemId) => {
    setWeekPlan((prev) => {
      const current = prev[day];
      if (!current) return prev;
      const meta = getDayMeta(day);
      const items = current.items.filter((it) => it.id !== itemId);
      if (!items.length && meta.rest) {
        return {
          ...prev,
          [day]: { type: "rest", title: meta.title, code: meta.code, items: [] },
        };
      }
      return {
        ...prev,
        [day]: {
          ...current,
          type: items.length ? "train" : current.type,
          items,
        },
      };
    });
  };

  const createMyRoutine = (name) => {
    const id = `my-${Date.now()}`;
    const routine = {
      id,
      name: (name || "").trim() || "새 루틴",
      code: "M",
      focus: "커스텀",
      items: [],
    };
    setMyRoutines((prev) => [routine, ...prev]);
    return id;
  };

  const renameMyRoutine = (routineId, name) => {
    setMyRoutines((prev) =>
      prev.map((r) => (r.id === routineId ? { ...r, name: name.trim() || r.name } : r)),
    );
  };

  const deleteMyRoutine = (routineId) => {
    setMyRoutines((prev) => prev.filter((r) => r.id !== routineId));
  };

  const addExerciseToMyRoutine = (routineId, exercise) => {
    const setDetails = [
      { reps: 10, weightKg: 20, done: false },
      { reps: 10, weightKg: 20, done: false },
      { reps: 10, weightKg: 20, done: false },
    ];
    setMyRoutines((prev) =>
      prev.map((r) => {
        if (r.id !== routineId) return r;
        return {
          ...r,
          items: [
            ...r.items,
            {
              id: `${exercise.id}-${Date.now()}`,
              exerciseId: exercise.id,
              name: exercise.name,
              setDetails,
              sets: setDetails.length,
              reps: setDetails[0].reps,
              weightKg: setDetails[0].weightKg,
              kcalPerSet: exercise.kcalPerSet || 5,
            },
          ],
        };
      }),
    );
  };

  const removeExerciseFromMyRoutine = (routineId, itemId) => {
    setMyRoutines((prev) =>
      prev.map((r) =>
        r.id === routineId ? { ...r, items: r.items.filter((it) => it.id !== itemId) } : r,
      ),
    );
  };

  const updateMySetDetail = (routineId, itemId, setIndex, field, value) => {
    setMyRoutines((prev) =>
      prev.map((r) => {
        if (r.id !== routineId) return r;
        return {
          ...r,
          items: r.items.map((it) => {
            if (it.id !== itemId) return it;
            const details = normalizeSetDetails(it);
            const nextDetails = details.map((s, i) =>
              i === setIndex ? { ...s, [field]: Number(value) || 0 } : s,
            );
            return {
              ...it,
              setDetails: nextDetails,
              sets: nextDetails.length,
              reps: nextDetails[0]?.reps ?? 0,
              weightKg: nextDetails[0]?.weightKg ?? 0,
            };
          }),
        };
      }),
    );
  };

  const addSetToMyItem = (routineId, itemId) => {
    setMyRoutines((prev) =>
      prev.map((r) => {
        if (r.id !== routineId) return r;
        return {
          ...r,
          items: r.items.map((it) => {
            if (it.id !== itemId) return it;
            const details = normalizeSetDetails(it);
            const last = details[details.length - 1] || { reps: 10, weightKg: 20, done: false };
            const nextDetails = [...details, { reps: last.reps, weightKg: last.weightKg, done: false }];
            return { ...it, setDetails: nextDetails, sets: nextDetails.length };
          }),
        };
      }),
    );
  };

  const removeSetFromMyItem = (routineId, itemId, setIndex) => {
    setMyRoutines((prev) =>
      prev.map((r) => {
        if (r.id !== routineId) return r;
        return {
          ...r,
          items: r.items.map((it) => {
            if (it.id !== itemId) return it;
            const details = normalizeSetDetails(it);
            if (details.length <= 1) return it;
            const nextDetails = details.filter((_, i) => i !== setIndex);
            return {
              ...it,
              setDetails: nextDetails,
              sets: nextDetails.length,
              reps: nextDetails[0]?.reps ?? 0,
              weightKg: nextDetails[0]?.weightKg ?? 0,
            };
          }),
        };
      }),
    );
  };

  const toggleMySetDone = (routineId, itemId, setIndex) => {
    setMyRoutines((prev) =>
      prev.map((r) => {
        if (r.id !== routineId) return r;
        return {
          ...r,
          items: r.items.map((it) => {
            if (it.id !== itemId) return it;
            const details = normalizeSetDetails(it);
            const nextDetails = details.map((s, i) =>
              i === setIndex ? { ...s, done: !s.done } : s,
            );
            return { ...it, setDetails: nextDetails, sets: nextDetails.length };
          }),
        };
      }),
    );
  };

  const saveWorkoutToReport = (day, item, postureScore) => {
    const key = todayKey();
    const details = normalizeSetDetails(item);
    const sets = details.length;
    const calories = sets * (item.kcalPerSet || 5);
    const totalWeight = details.reduce(
      (sum, s) => sum + (Number(s.reps) || 0) * (Number(s.weightKg) || 0),
      0,
    );
    const avgWeight =
      sets > 0
        ? Math.round((details.reduce((s, x) => s + (Number(x.weightKg) || 0), 0) / sets) * 10) / 10
        : 0;

    const entry = {
      id: `${item.id}-log-${Date.now()}`,
      day,
      name: item.name,
      exerciseId: item.exerciseId,
      sets,
      setDetails: details,
      reps: details.map((s) => s.reps).join("/"),
      weightKg: avgWeight,
      weightLabel: details.map((s) => `${s.weightKg}kg`).join(" · "),
      calories,
      totalWeight,
      postureScore,
      savedAt: new Date().toISOString(),
    };

    setReports((prev) => {
      const dayReport = prev[key] || { workouts: [], calories: 0, totalWeight: 0 };
      return {
        ...prev,
        [key]: {
          ...dayReport,
          workouts: [...(dayReport.workouts || []), entry],
          calories: (dayReport.calories || 0) + calories,
          totalWeight: (dayReport.totalWeight || 0) + totalWeight,
        },
      };
    });

    return entry;
  };

  const deleteWorkoutFromReport = (key, workoutId) => {
    setReports((prev) => {
      const dayReport = prev[key];
      if (!dayReport) return prev;
      const workouts = (dayReport.workouts || []).filter((w) => w.id !== workoutId);
      const calories = workouts.reduce((s, w) => s + (w.calories || 0), 0);
      const totalWeight = workouts.reduce((s, w) => s + (w.totalWeight || 0), 0);
      const next = {
        ...dayReport,
        workouts,
        calories,
        totalWeight,
      };
      const empty =
        workouts.length === 0 && !next.bodyAnalysis && !(next.safety?.detected > 0);
      if (empty) {
        const { [key]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [key]: next };
    });
  };

  const updateWorkoutSetInReport = (key, workoutId, setIndex, field, value) => {
    setReports((prev) => {
      const dayReport = prev[key];
      if (!dayReport) return prev;
      const workouts = (dayReport.workouts || []).map((w) => {
        if (w.id !== workoutId) return w;
        let details =
          Array.isArray(w.setDetails) && w.setDetails.length
            ? w.setDetails.map((s) => ({
                reps: Number(s.reps) || 0,
                weightKg: Number(s.weightKg) || 0,
                done: s.done !== false,
              }))
            : Array.from({ length: Math.max(1, Number(w.sets) || 1) }, () => ({
                reps: Number(String(w.reps || "10").split("/")[0]) || 10,
                weightKg: Number(w.weightKg) || 0,
                done: true,
              }));
        details = details.map((s, i) =>
          i === setIndex ? { ...s, [field]: Number(value) || 0 } : s,
        );
        return rebuildWorkoutEntry(w, details);
      });
      return {
        ...prev,
        [key]: {
          ...dayReport,
          workouts,
          calories: workouts.reduce((s, x) => s + (x.calories || 0), 0),
          totalWeight: workouts.reduce((s, x) => s + (x.totalWeight || 0), 0),
        },
      };
    });
  };

  const addSetToWorkoutInReport = (key, workoutId) => {
    setReports((prev) => {
      const dayReport = prev[key];
      if (!dayReport) return prev;
      const workouts = (dayReport.workouts || []).map((w) => {
        if (w.id !== workoutId) return w;
        const details =
          Array.isArray(w.setDetails) && w.setDetails.length
            ? w.setDetails.map((s) => ({
                reps: Number(s.reps) || 0,
                weightKg: Number(s.weightKg) || 0,
                done: s.done !== false,
              }))
            : [{ reps: 10, weightKg: Number(w.weightKg) || 0, done: true }];
        const last = details[details.length - 1] || { reps: 10, weightKg: 20, done: true };
        return rebuildWorkoutEntry(w, [...details, { ...last, done: true }]);
      });
      return {
        ...prev,
        [key]: {
          ...dayReport,
          workouts,
          calories: workouts.reduce((s, x) => s + (x.calories || 0), 0),
          totalWeight: workouts.reduce((s, x) => s + (x.totalWeight || 0), 0),
        },
      };
    });
  };

  const removeSetFromWorkoutInReport = (key, workoutId, setIndex) => {
    setReports((prev) => {
      const dayReport = prev[key];
      if (!dayReport) return prev;
      const workouts = (dayReport.workouts || []).map((w) => {
        if (w.id !== workoutId) return w;
        const details =
          Array.isArray(w.setDetails) && w.setDetails.length
            ? w.setDetails.map((s) => ({
                reps: Number(s.reps) || 0,
                weightKg: Number(s.weightKg) || 0,
                done: s.done !== false,
              }))
            : [{ reps: 10, weightKg: Number(w.weightKg) || 0, done: true }];
        if (details.length <= 1) return w;
        return rebuildWorkoutEntry(
          w,
          details.filter((_, i) => i !== setIndex),
        );
      });
      return {
        ...prev,
        [key]: {
          ...dayReport,
          workouts,
          calories: workouts.reduce((s, x) => s + (x.calories || 0), 0),
          totalWeight: workouts.reduce((s, x) => s + (x.totalWeight || 0), 0),
        },
      };
    });
  };

  const deleteBodyAnalysisFromReport = (key) => {
    setReports((prev) => {
      const dayReport = prev[key];
      if (!dayReport) return prev;
      const next = { ...dayReport, bodyAnalysis: null };
      const empty =
        !(next.workouts || []).length && !(next.safety?.detected > 0);
      if (empty) {
        const { [key]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [key]: next };
    });
  };

  const clearDayReport = (key) => {
    setReports((prev) => {
      const { [key]: _, ...rest } = prev;
      return rest;
    });
  };

  const addNutritionLog = (entry) => {
    const key = todayKey();
    const payload = {
      id: `food-${Date.now()}`,
      mealType: entry?.mealType || "식사",
      name: entry?.name || "기록 식단",
      kcal: Number(entry?.kcal) || 0,
      protein: Number(entry?.protein) || 0,
      carbs: Number(entry?.carbs) || 0,
      fat: Number(entry?.fat) || 0,
      savedAt: new Date().toISOString(),
    };
    setReports((prev) => {
      const day = prev[key] || { workouts: [], calories: 0, totalWeight: 0 };
      const logs = [...(day.nutritionLogs || []), payload];
      const nutrition = logs.reduce(
        (acc, x) => ({
          kcal: acc.kcal + (Number(x.kcal) || 0),
          protein: acc.protein + (Number(x.protein) || 0),
          carbs: acc.carbs + (Number(x.carbs) || 0),
          fat: acc.fat + (Number(x.fat) || 0),
        }),
        { kcal: 0, protein: 0, carbs: 0, fat: 0 },
      );
      return {
        ...prev,
        [key]: {
          ...day,
          nutritionLogs: logs,
          nutrition,
        },
      };
    });
    return payload;
  };

  const removeNutritionLog = (key, logId) => {
    setReports((prev) => {
      const day = prev[key];
      if (!day) return prev;
      const logs = (day.nutritionLogs || []).filter((x) => x.id !== logId);
      const nutrition = logs.reduce(
        (acc, x) => ({
          kcal: acc.kcal + (Number(x.kcal) || 0),
          protein: acc.protein + (Number(x.protein) || 0),
          carbs: acc.carbs + (Number(x.carbs) || 0),
          fat: acc.fat + (Number(x.fat) || 0),
        }),
        { kcal: 0, protein: 0, carbs: 0, fat: 0 },
      );
      return {
        ...prev,
        [key]: {
          ...day,
          nutritionLogs: logs,
          nutrition,
        },
      };
    });
  };

  const recordSafetyEvent = (note = "위급 감지 · 사용자가 취소하지 않음") => {
    const key = todayKey();
    setReports((prev) => {
      const day = prev[key] || { workouts: [], calories: 0, totalWeight: 0 };
      const safety = day.safety || { detected: 0, cancelled: 0, notes: [], formIssues: [] };
      return {
        ...prev,
        [key]: {
          ...day,
          safety: {
            detected: (safety.detected || 0) + 1,
            cancelled: safety.cancelled || 0,
            notes: [...(safety.notes || []), { note, at: new Date().toISOString(), type: "emergency" }],
            formIssues: safety.formIssues || [],
          },
        },
      };
    });
  };

  /** 벤치 등 자세 이상 기록 (위급과 별도) */
  const recordFormIssue = (issue) => {
    const key = todayKey();
    const note =
      typeof issue === "string"
        ? issue
        : issue?.message || "자세 이상 감지";
    const meta = typeof issue === "object" && issue ? issue : {};
    setReports((prev) => {
      const day = prev[key] || { workouts: [], calories: 0, totalWeight: 0 };
      const safety = day.safety || { detected: 0, cancelled: 0, notes: [], formIssues: [] };
      return {
        ...prev,
        [key]: {
          ...day,
          safety: {
            ...safety,
            formIssues: [
              ...(safety.formIssues || []),
              {
                id: meta.id || "form",
                message: note,
                severity: meta.severity || "caution",
                at: new Date().toISOString(),
              },
            ],
            notes: [
              ...(safety.notes || []),
              { note: `자세 · ${note}`, at: new Date().toISOString(), type: "form" },
            ],
          },
        },
      };
    });
  };

  const value = useMemo(
    () => ({
      ready,
      profile,
      setProfile,
      inbody,
      setInbody,
      bodyAnalysis,
      saveBodyAnalysis,
      weekPlan,
      myRoutines,
      setDayType,
      addExerciseToDay,
      updateSessionItem,
      updateSetDetail,
      addSetToItem,
      removeSetFromItem,
      removeSessionItem,
      toggleSetDone,
      resetDayProgress,
      createMyRoutine,
      renameMyRoutine,
      deleteMyRoutine,
      addExerciseToMyRoutine,
      removeExerciseFromMyRoutine,
      updateMySetDetail,
      addSetToMyItem,
      removeSetFromMyItem,
      toggleMySetDone,
      reports,
      saveWorkoutToReport,
      deleteWorkoutFromReport,
      updateWorkoutSetInReport,
      addSetToWorkoutInReport,
      removeSetFromWorkoutInReport,
      deleteBodyAnalysisFromReport,
      clearDayReport,
      addNutritionLog,
      removeNutritionLog,
      recordSafetyEvent,
      recordFormIssue,
    }),
    [ready, profile, inbody, bodyAnalysis, weekPlan, myRoutines, reports],
  );

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
}

function rebuildWorkoutEntry(w, details) {
  const sets = details.length;
  const totalWeight = details.reduce(
    (sum, s) => sum + (Number(s.reps) || 0) * (Number(s.weightKg) || 0),
    0,
  );
  const avgWeight =
    sets > 0
      ? Math.round((details.reduce((s, x) => s + (Number(x.weightKg) || 0), 0) / sets) * 10) / 10
      : 0;
  const kcalPerSet = w.sets > 0 ? Math.round((w.calories || sets * 5) / w.sets) : 5;
  return {
    ...w,
    sets,
    setDetails: details,
    reps: details.map((s) => s.reps).join("/"),
    weightKg: avgWeight,
    weightLabel: details.map((s) => `${s.weightKg}kg`).join(" · "),
    totalWeight,
    calories: sets * (kcalPerSet || 5),
  };
}

function normalizeSetDetails(item) {
  if (!item) return [{ reps: 10, weightKg: 20, done: false }];
  if (Array.isArray(item?.setDetails) && item.setDetails.length > 0) {
    return item.setDetails.map((s) => ({
      reps: Number(s.reps) || 0,
      weightKg: Number(s.weightKg) || 0,
      done: !!s.done,
    }));
  }
  const count = Math.max(1, Number(item?.sets) || 1);
  return Array.from({ length: count }, () => ({
    reps: Number(item?.reps) || 10,
    weightKg: Number(item?.weightKg) || 20,
    done: false,
  }));
}

export function getItemTotals(item) {
  if (!item) {
    return { details: [], calories: 0, totalWeight: 0, sets: 0 };
  }
  const details = normalizeSetDetails(item);
  const calories = details.length * (item.kcalPerSet || 5);
  const totalWeight = details.reduce(
    (sum, s) => sum + (Number(s.reps) || 0) * (Number(s.weightKg) || 0),
    0,
  );
  return { details, calories, totalWeight, sets: details.length };
}

export function useAppStore() {
  const ctx = useContext(AppStoreContext);
  if (!ctx) throw new Error("useAppStore must be used within AppStoreProvider");
  return ctx;
}
