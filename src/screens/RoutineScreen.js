import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useCameraPermissions } from "expo-camera";
import { useAppStore, getItemTotals } from "../context/AppStore";
import { EXERCISE_CATEGORIES, findExercise, searchExercises, WEEKDAYS } from "../data/exercises";
import { getCameraGuide } from "../data/cameraGuides";
import { countSets, estimateMinutes, getDayMeta } from "../data/routineSplits";
import { useAndroidBack } from "../hooks/useAndroidBack";
import { createBenchPressCoach } from "../pose/benchPressCoach";
import { isExpoGo, isMediaPipeNativeAvailable } from "../pose/poseAvailability";
import PoseNativeCamera from "../pose/PoseNativeCamera";
import { STABILITY_PRESET_ORDER, STABILITY_PRESETS } from "../pose/stabilityPresets";
import { useCameraSessionReady } from "../pose/useCameraSessionReady";
import { speak, stopSpeaking } from "../pose/speak";
import { COLORS } from "../theme";

function ProgressRing({ percent, size = 72 }) {
  const p = Math.max(0, Math.min(100, percent));
  return (
    <View style={{ width: size, alignItems: "center", gap: 6 }}>
      <View style={[styles.ringOuter, { width: size, height: size, borderRadius: size / 2 }]}>
        <View
          style={[
            styles.ringTrack,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              borderColor: p === 0 ? "rgba(255,255,255,0.12)" : COLORS.primary,
            },
          ]}
        />
        <View style={styles.ringCenter}>
          <Text style={styles.ringText}>{p}%</Text>
        </View>
      </View>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: `${p}%` }]} />
      </View>
    </View>
  );
}

export default function RoutineScreen() {
  const {
    weekPlan,
    myRoutines,
    addExerciseToDay,
    removeSessionItem,
    updateSetDetail,
    addSetToItem,
    removeSetFromItem,
    toggleSetDone,
    createMyRoutine,
    deleteMyRoutine,
    addExerciseToMyRoutine,
    removeExerciseFromMyRoutine,
    updateMySetDetail,
    addSetToMyItem,
    removeSetFromMyItem,
    toggleMySetDone,
    saveWorkoutToReport,
    recordSafetyEvent,
    recordFormIssue,
  } = useAppStore();

  const [tabMode, setTabMode] = useState("recommended"); // recommended | mine
  const [selectedDay, setSelectedDay] = useState("월");
  const [selectedMyId, setSelectedMyId] = useState(null);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerCat, setPickerCat] = useState(EXERCISE_CATEGORIES[0].id);
  const [pickerQuery, setPickerQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [newRoutineName, setNewRoutineName] = useState("");
  const [editItemId, setEditItemId] = useState(null);

  const [workoutOn, setWorkoutOn] = useState(false);
  const [workoutSource, setWorkoutSource] = useState("day"); // day | my
  const [workoutIndex, setWorkoutIndex] = useState(0);
  const [cameraPhase, setCameraPhase] = useState(false);
  const [cameraFacing, setCameraFacing] = useState("front");
  const [cameraFlipCooldown, setCameraFlipCooldown] = useState(false);
  const [stabilityPreset, setStabilityPreset] = useState("balanced");
  const cameraFlipTimerRef = useRef(null);
  const [postureScore, setPostureScore] = useState(null);
  const [judging, setJudging] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const cameraSessionReady = useCameraSessionReady(!!permission?.granted);

  // 벤치프레스 코치
  const [benchAlign, setBenchAlign] = useState(0);
  const [benchStarted, setBenchStarted] = useState(false);
  const [benchReps, setBenchReps] = useState(0);
  const [benchSetDone, setBenchSetDone] = useState(false);
  const [benchPhase, setBenchPhase] = useState("-");
  const [benchEmergency, setBenchEmergency] = useState(false);
  const [formWarnings, setFormWarnings] = useState([]);
  const coachRef = useRef(null);
  const restTimerRef = useRef(null);
  const finishRestRef = useRef(() => {});
  const startCameraCheckRef = useRef(() => {});
  const finishExerciseRef = useRef(() => {});

  const [restPhase, setRestPhase] = useState(null); // null | pick | running
  const [restPickSec, setRestPickSec] = useState(90);
  const [restLeft, setRestLeft] = useState(0);

  const dayMeta = getDayMeta(selectedDay);
  const dayPlan = weekPlan[selectedDay] || { type: "rest", items: [], title: dayMeta.title };
  const myRoutine = myRoutines.find((r) => r.id === selectedMyId) || null;

  const activePlan =
    tabMode === "mine"
      ? myRoutine
        ? { title: myRoutine.name, focus: myRoutine.focus || "커스텀", items: myRoutine.items || [], rest: false }
        : null
      : {
          title: dayPlan.title || dayMeta.title,
          focus: dayMeta.focus || "",
          items: dayPlan.items || [],
          rest: dayPlan.type === "rest" || dayMeta.rest,
        };

  const items = activePlan?.items || [];
  const editItem = items.find((it) => it.id === editItemId) || null;
  const progress = countSets(items);
  const minutes = estimateMinutes(items);
  const isRest = !!activePlan?.rest;

  const liveItems =
    workoutOn && workoutSource === "my"
      ? myRoutines.find((r) => r.id === selectedMyId)?.items || []
      : workoutOn
        ? weekPlan[selectedDay]?.items || []
        : items;
  const liveItem = workoutOn ? liveItems[workoutIndex] : null;
  const detail = liveItem ? findExercise(liveItem.exerciseId) : null;
  const cameraGuide = liveItem ? getCameraGuide(liveItem.exerciseId) : null;
  const isBenchPress = liveItem?.exerciseId === "bench-press";
  /** AI 횟수 카운트가 있는 운동만 카메라 단계로 진입한다 */
  const isAiCountExercise = (exerciseId) => exerciseId === "bench-press";
  const benchTargetReps = (() => {
    if (!liveItem) return 10;
    const details = liveItem.setDetails || [];
    const next = details.find((s) => !s.done) || details[0];
    // TextInput 문자열도 숫자로 파싱. 비어 있으면 기본 10
    const raw = next?.reps ?? liveItem.reps;
    const n = Number(String(raw ?? "").split("/")[0]);
    return Math.max(1, Number.isFinite(n) && n > 0 ? n : 10);
  })();

  useEffect(() => {
    if (!liveItem) return;
    // 운동이 바뀌면 권장 카메라 방향으로 초기화하되, 사용자는 토글로 즉시 변경 가능
    setCameraFacing("front");
  }, [liveItem?.id, cameraGuide?.facing]);

  useEffect(() => {
    return () => {
      coachRef.current?.stop();
      stopSpeaking();
      if (cameraFlipTimerRef.current) clearTimeout(cameraFlipTimerRef.current);
      if (restTimerRef.current) clearInterval(restTimerRef.current);
    };
  }, []);

  const flipCameraFacing = () => {
    setCameraFacing((f) => (f === "front" ? "back" : "front"));
    setCameraFlipCooldown(true);
    if (cameraFlipTimerRef.current) clearTimeout(cameraFlipTimerRef.current);
    cameraFlipTimerRef.current = setTimeout(() => {
      cameraFlipTimerRef.current = null;
      setCameraFlipCooldown(false);
    }, 1100);
  };

  const clearRestTimer = () => {
    if (restTimerRef.current) {
      clearInterval(restTimerRef.current);
      restTimerRef.current = null;
    }
  };

  const resetRestUi = () => {
    clearRestTimer();
    setRestPhase(null);
    setRestLeft(0);
  };

  const openRestPicker = () => {
    clearRestTimer();
    setRestPickSec(90);
    setRestPhase("pick");
    setRestLeft(0);
  };

  const finishRestAndContinue = () => {
    clearRestTimer();
    setRestPhase(null);
    setRestLeft(0);
    if (isBenchPress) {
      setCameraPhase(true);
      // 코치가 목표 횟수 안내 후 시작 멘트를 냄
      setTimeout(() => {
        startCameraCheckRef.current?.({ afterRest: true });
      }, 400);
    } else {
      speak("운동 시작합니다");
      setCameraPhase(false);
    }
  };

  const startRestCountdown = (seconds) => {
    const sec = Math.max(1, Number(seconds) || 90);
    // 휴식에 들어가면 깔림 감시 종료 (바를 내려놓은 상태)
    stopBenchCoach({ keepSpeech: true });
    clearRestTimer();
    setRestPickSec(sec);
    setRestLeft(sec);
    setRestPhase("running");
    restTimerRef.current = setInterval(() => {
      setRestLeft((prev) => {
        if (prev <= 1) {
          if (restTimerRef.current) {
            clearInterval(restTimerRef.current);
            restTimerRef.current = null;
          }
          finishRestRef.current();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const skipRest = () => {
    finishRestRef.current();
  };

  const stopBenchCoach = ({ keepSpeech = false } = {}) => {
    coachRef.current?.stop?.({ keepSpeech });
    coachRef.current = null;
    setJudging(false);
  };

  const resetBenchUi = () => {
    setBenchAlign(0);
    setBenchStarted(false);
    setBenchReps(0);
    setBenchSetDone(false);
    setBenchPhase("-");
    setBenchEmergency(false);
    setFormWarnings([]);
  };

  const endEmergency = () => {
    coachRef.current?.clearEmergency?.();
    stopSpeaking();
    setBenchEmergency(false);
  };

  const pickerExercises = useMemo(
    () => searchExercises(pickerQuery, pickerQuery.trim() ? "all" : pickerCat),
    [pickerQuery, pickerCat],
  );

  const closePicker = useCallback(() => {
    setPickerOpen(false);
    setPickerQuery("");
  }, []);

  const splitSummary = useMemo(() => {
    return WEEKDAYS.filter((d) => !getDayMeta(d).rest).map((d) => {
      const plan = weekPlan[d] || { items: [] };
      const meta = getDayMeta(d);
      const c = countSets(plan.items || []);
      return {
        day: d,
        code: plan.code || meta.code,
        title: plan.title || meta.title,
        count: (plan.items || []).length,
        ...c,
      };
    });
  }, [weekPlan]);

  const addExercise = (ex) => {
    if (tabMode === "mine") {
      if (!selectedMyId) return;
      addExerciseToMyRoutine(selectedMyId, ex);
    } else {
      addExerciseToDay(selectedDay, ex);
    }
    setPickerOpen(false);
    setPickerQuery("");
  };

  const removeExercise = (itemId) => {
    if (tabMode === "mine") removeExerciseFromMyRoutine(selectedMyId, itemId);
    else removeSessionItem(selectedDay, itemId);
    if (editItemId === itemId) setEditItemId(null);
  };

  const onEditSet = (setIndex, field, value) => {
    if (!editItem) return;
    if (tabMode === "mine") updateMySetDetail(selectedMyId, editItem.id, setIndex, field, value);
    else updateSetDetail(selectedDay, editItem.id, setIndex, field, value);
  };

  const onEditAddSet = () => {
    if (!editItem) return;
    if (tabMode === "mine") addSetToMyItem(selectedMyId, editItem.id);
    else addSetToItem(selectedDay, editItem.id);
  };

  const onEditRemoveSet = (setIndex) => {
    if (!editItem) return;
    if (tabMode === "mine") removeSetFromMyItem(selectedMyId, editItem.id, setIndex);
    else removeSetFromItem(selectedDay, editItem.id, setIndex);
  };

  const startRoutine = async () => {
    if (!items.length) {
      Alert.alert("운동 없음", "운동을 추가한 뒤 시작해 주세요.");
      return;
    }
    const first = items[0];
    const needCam = isAiCountExercise(first?.exerciseId);
    if (needCam && !permission?.granted) {
      try {
        const res = await requestPermission();
        if (!res?.granted) {
          Alert.alert("카메라 권한", "벤치프레스 AI 카운트에 카메라가 필요합니다.");
          return;
        }
      } catch {
        Alert.alert("카메라 권한", "벤치프레스 AI 카운트에 카메라가 필요합니다.");
        return;
      }
    }
    setWorkoutSource(tabMode === "mine" ? "my" : "day");
    setWorkoutOn(true);
    setWorkoutIndex(0);
    // AI 카운트가 있는 운동만 카메라, 나머지는 바로 세트 기록
    setCameraPhase(needCam);
    setPostureScore(null);
    resetBenchUi();
  };

  const startCameraCheck = (opts = {}) => {
    const afterRest = !!opts.afterRest;
    if (!isBenchPress) {
      // AI 카운트 미지원 운동은 카메라 단계 자체를 쓰지 않는다
      setCameraPhase(false);
      return;
    }
    stopBenchCoach({ keepSpeech: afterRest });
    resetBenchUi();
    setJudging(!afterRest);
    setPostureScore(afterRest ? 80 : null);
    const targetReps = benchTargetReps;
    const coach = createBenchPressCoach({
      stabilityPreset,
      targetReps,
      onAlign: (s) => setBenchAlign(s),
      onStart: () => {
        setBenchStarted(true);
        setJudging(false);
        setPostureScore(80);
      },
      onRep: (n) => setBenchReps(n),
      onComplete: () => {
        setBenchSetDone(true);
        // 현재 미완료 세트 완료 처리 → 남은 세트 있으면 휴식, 없으면 다음 운동
        handleSetCountComplete();
      },
      onPhase: (p) => setBenchPhase(p),
      onFormWarning: (issue) => {
        recordFormIssue(issue);
        setFormWarnings((prev) => {
          const next = [{ ...issue, at: Date.now() }, ...prev];
          return next.slice(0, 6);
        });
        setPostureScore((s) => Math.max(40, (s ?? 80) - (issue.severity === "risk" ? 12 : 6)));
      },
      onEmergency: () => {
        setBenchEmergency(true);
        recordSafetyEvent("벤치프레스 · 하단 12초 이상 · 위급상황 발생");
        Alert.alert(
          "위급상황 발생",
          "바벨이 가슴에 오래 머물러 있습니다. 주변 도움을 요청하세요.",
          [{ text: "위급상황 종료", onPress: endEmergency }],
        );
      },
    });
    coachRef.current = coach;
    coach.start({
      mock: !isMediaPipeNativeAvailable(),
      targetReps,
      announceStart: !afterRest,
      forceStarted: afterRest,
    });
  };

  const markIncompleteSetDone = () => {
    if (!liveItem) return { remaining: 0, markedIndex: -1 };
    const details = liveItem.setDetails || [];
    const idx = details.findIndex((s) => !s.done);
    if (idx < 0) return { remaining: 0, markedIndex: -1 };
    if (workoutSource === "my") toggleMySetDone(selectedMyId, liveItem.id, idx);
    else toggleSetDone(selectedDay, liveItem.id, idx);
    const remaining = details.filter((s, i) => i !== idx && !s.done).length;
    return { remaining, markedIndex: idx };
  };

  const handleSetCountComplete = () => {
    const { remaining } = markIncompleteSetDone();
    // 세트 완료 직후엔 코치를 바로 끄지 않는다.
    // 마지막에 한 번 더 시도하다 깔릴 수 있어, 휴식 시작/다음 운동 전까지 감시한다.
    if (remaining > 0) {
      openRestPicker();
    } else {
      setTimeout(() => finishExerciseRef.current?.(), 500);
    }
  };

  const finishCurrentExercise = () => {
    if (!liveItem) return;
    stopBenchCoach();
    resetRestUi();
    const reportDay = workoutSource === "my" ? "내루틴" : selectedDay;
    saveWorkoutToReport(reportDay, liveItem, postureScore ?? 80);
    if (workoutIndex < liveItems.length - 1) {
      const nextIndex = workoutIndex + 1;
      const next = liveItems[nextIndex];
      const needCam = isAiCountExercise(next?.exerciseId);
      setWorkoutIndex(nextIndex);
      setPostureScore(null);
      setJudging(false);
      resetBenchUi();
      setCameraPhase(needCam);
      if (needCam && !permission?.granted) {
        requestPermission().catch(() => {});
      }
      Alert.alert(
        "다음 운동",
        needCam
          ? `${next?.name || "다음 운동"} · AI 카운트로 진행합니다.`
          : `${next?.name || "다음 운동"} · 세트를 직접 기록해 주세요.`,
      );
    } else {
      Alert.alert("루틴 완료", "루틴을 마쳤습니다.");
      setWorkoutOn(false);
      setWorkoutIndex(0);
      setCameraPhase(false);
      resetBenchUi();
    }
  };

  // 최신 클로저로 콜백 유지
  finishRestRef.current = finishRestAndContinue;
  startCameraCheckRef.current = startCameraCheck;
  finishExerciseRef.current = finishCurrentExercise;

  const exitWorkout = () => {
    Alert.alert("루틴을 종료할까요?", "진행 상황은 세트 체크에 남습니다.", [
      { text: "취소", style: "cancel" },
      {
        text: "종료",
        style: "destructive",
        onPress: () => {
          stopBenchCoach();
          resetRestUi();
          stopSpeaking();
          setWorkoutOn(false);
          setCameraPhase(false);
          setPostureScore(null);
          resetBenchUi();
        },
      },
    ]);
  };

  // 모달 → 위급 → 휴식 → 카메라 → 운동 종료 확인
  useAndroidBack(
    useCallback(() => {
      if (editItemId) {
        setEditItemId(null);
        return true;
      }
      if (createOpen) {
        setCreateOpen(false);
        return true;
      }
      if (pickerOpen) {
        closePicker();
        return true;
      }
      if (!workoutOn) return false;
      if (benchEmergency) {
        endEmergency();
        return true;
      }
      if (restPhase) {
        stopBenchCoach({ keepSpeech: true });
        resetRestUi();
        // 휴식 취소를 하면 다시 자세 검사를 시작할 수 있게 UI를 리셋
        resetBenchUi();
        setJudging(false);
        setPostureScore(null);
        return true;
      }
      if (cameraPhase) {
        stopBenchCoach();
        setCameraPhase(false);
        setJudging(false);
        return true;
      }
      exitWorkout();
      return true;
    }, [
      editItemId,
      createOpen,
      pickerOpen,
      closePicker,
      workoutOn,
      benchEmergency,
      restPhase,
      cameraPhase,
    ]),
  );

  const handleCreateRoutine = () => {
    const id = createMyRoutine(newRoutineName);
    setNewRoutineName("");
    setCreateOpen(false);
    setSelectedMyId(id);
    setTabMode("mine");
  };

  // —— 운동 진행 ——
  if (workoutOn && liveItem) {
    const totals = getItemTotals(liveItem);
    const onToggle = (idx) => {
      const wasDone = !!(liveItem.setDetails || [])[idx]?.done;
      if (workoutSource === "my") toggleMySetDone(selectedMyId, liveItem.id, idx);
      else toggleSetDone(selectedDay, liveItem.id, idx);
      if (!wasDone) {
        const details = liveItem.setDetails || [];
        const remaining = details.filter((s, i) => i !== idx && !s.done).length;
        if (remaining > 0) openRestPicker();
        else finishExerciseRef.current?.();
      }
    };
    const onUpdate = (idx, field, v) =>
      workoutSource === "my"
        ? updateMySetDetail(selectedMyId, liveItem.id, idx, field, v)
        : updateSetDetail(selectedDay, liveItem.id, idx, field, v);
    const onAddSet = () =>
      workoutSource === "my"
        ? addSetToMyItem(selectedMyId, liveItem.id)
        : addSetToItem(selectedDay, liveItem.id);

    const formatRest = (sec) => {
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      return `${m}:${String(s).padStart(2, "0")}`;
    };

    const restCard = restPhase ? (
      <View style={styles.restCard}>
        <Text style={styles.cardTitle}>세트 사이 휴식</Text>
        {restPhase === "pick" ? (
          <>
            <Text style={styles.sub}>휴식 시간을 고른 뒤 시작하세요. 끝나면 “운동 시작합니다”가 나옵니다.</Text>
            <View style={styles.restPresetRow}>
              {[30, 60, 90, 120].map((sec) => (
                <TouchableOpacity
                  key={sec}
                  style={[styles.restPreset, restPickSec === sec && styles.restPresetOn]}
                  onPress={() => setRestPickSec(sec)}
                >
                  <Text style={[styles.restPresetText, restPickSec === sec && styles.restPresetTextOn]}>
                    {sec < 60 ? `${sec}초` : `${sec / 60}분`}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.fieldLabel}>직접 입력 (초)</Text>
            <TextInput
              style={styles.input}
              keyboardType="number-pad"
              value={String(restPickSec)}
              onChangeText={(v) => setRestPickSec(Math.max(1, Number(v) || 0))}
            />
            <TouchableOpacity style={styles.primaryBtn} onPress={() => startRestCountdown(restPickSec)}>
              <Text style={styles.primaryBtnText}>휴식 시작 ({restPickSec}초)</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondaryBtn} onPress={skipRest}>
              <Text style={styles.secondaryBtnText}>휴식 없이 바로 시작</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={styles.restHuge}>{formatRest(restLeft)}</Text>
            <Text style={styles.sub}>휴식 중… 끝나면 운동을 시작합니다</Text>
            <TouchableOpacity style={styles.secondaryBtn} onPress={skipRest}>
              <Text style={styles.secondaryBtnText}>휴식 종료 · 운동 시작</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    ) : null;

    return (
      <ScrollView style={styles.root} contentContainerStyle={styles.content}>
        <TouchableOpacity onPress={exitWorkout}>
          <Text style={styles.backText}>← 루틴 종료</Text>
        </TouchableOpacity>
        <Text style={styles.progressText}>
          {workoutIndex + 1} / {liveItems.length} · {liveItem.name}
        </Text>

        {cameraPhase ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>AI 횟수 카운트</Text>
            {cameraGuide ? (
              <View style={styles.guideBox}>
                <Text style={styles.guideTitle}>권장 카메라 위치</Text>
                <Text style={styles.guidePos}>{cameraGuide.position}</Text>
                <Text style={styles.sub}>{cameraGuide.detail}</Text>
                <Text style={styles.benchNote}>
                  시작 버튼을 누르면 AI가 횟수를 세고, 자세 이상·깔림을 감시합니다. 바벨이
                  가슴에 12초 이상 머물면 위급 알림이 울립니다.
                  {isMediaPipeNativeAvailable()
                    ? " (MediaPipe 실측)"
                    : " (현재 Mock · APK에서 MediaPipe 실측)"}
                </Text>
                <TouchableOpacity
                  style={styles.camToggleBtn}
                  onPress={flipCameraFacing}
                >
                  <Text style={styles.camToggleText}>
                    카메라 전환: {cameraFacing === "front" ? "전면 사용 중" : "후면 사용 중"}
                  </Text>
                </TouchableOpacity>
                {cameraFlipCooldown ? (
                  <Text style={styles.camCooldownText}>전환 안정화 중… 1초 뒤 시작해 주세요</Text>
                ) : null}
                <View style={styles.presetRow}>
                  {STABILITY_PRESET_ORDER.map((id) => {
                    const active = stabilityPreset === id;
                    return (
                      <TouchableOpacity
                        key={id}
                        style={[styles.presetBtn, active && styles.presetBtnActive]}
                        disabled={benchStarted || judging}
                        onPress={() => setStabilityPreset(id)}
                      >
                        <Text style={[styles.presetText, active && styles.presetTextActive]}>
                          민감도 {STABILITY_PRESETS[id].label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <View style={styles.cameraBox}>
              {!permission?.granted ? (
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={async () => {
                    try {
                      await requestPermission();
                    } catch (e) {
                      Alert.alert("카메라 권한", "권한을 허용해 주세요.");
                    }
                  }}
                >
                  <Text style={styles.primaryBtnText}>카메라 권한 허용</Text>
                </TouchableOpacity>
              ) : !cameraSessionReady ? (
                <View style={styles.cameraWarmup}>
                  <ActivityIndicator color={COLORS.primary} />
                  <Text style={styles.judgeText}>카메라 준비 중…</Text>
                </View>
              ) : (
                <PoseNativeCamera
                  style={styles.camera}
                  facing={cameraFacing}
                  active={cameraPhase}
                  viewId="side"
                />
              )}

              {judging && !benchStarted && (
                <View style={styles.cameraBar}>
                  <ActivityIndicator color={COLORS.primary} size="small" />
                  <Text style={styles.barText} numberOfLines={1}>
                    사람 인식 중… {benchAlign}%
                  </Text>
                </View>
              )}
              {benchStarted && (
                <View style={styles.repChip}>
                  <Text style={styles.repChipCount}>
                    {benchReps}
                    <Text style={styles.repTarget}> / {benchTargetReps}</Text>
                  </Text>
                  <Text style={styles.repChipSub}>
                    {benchSetDone
                      ? "세트 완료"
                      : benchPhase === "bottom"
                        ? "가슴"
                        : benchPhase === "top"
                          ? "펴짐"
                          : "진행 중"}
                  </Text>
                </View>
              )}
            </View>

            {formWarnings.length > 0 ? (
              <View style={styles.formWarnBox}>
                <Text style={styles.formWarnTitle}>자세 이상 감지 · 기록됨</Text>
                {formWarnings.slice(0, 3).map((w, i) => (
                  <Text
                    key={`${w.id}-${w.at}-${i}`}
                    style={[
                      styles.formWarnLine,
                      w.severity === "risk" && { color: COLORS.destructive },
                    ]}
                  >
                    · {w.message}
                  </Text>
                ))}
              </View>
            ) : null}

            {benchEmergency ? (
              <View style={styles.emergencyBox}>
                <Text style={styles.emergencyText}>위급상황 발생 · 도움 요청</Text>
                <TouchableOpacity style={styles.emergencyEndBtn} onPress={endEmergency}>
                  <Text style={styles.emergencyEndText}>위급상황 종료</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {restCard}

            {isBenchPress && benchStarted && !benchEmergency && isExpoGo() ? (
              <TouchableOpacity
                style={styles.emergencyTestBtn}
                onPress={() => coachRef.current?.triggerEmergency()}
              >
                <Text style={styles.emergencyTestText}>위급상황 테스트 (바로 확인)</Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={startCameraCheck}
              disabled={
                judging || !permission?.granted || benchStarted || benchSetDone || cameraFlipCooldown
              }
            >
              <Text style={styles.secondaryBtnText}>
                {judging && !benchStarted
                  ? "사람 인식 중…"
                  : cameraFlipCooldown
                    ? "카메라 전환 안정화 중…"
                  : benchSetDone
                    ? `목표 ${benchTargetReps}회 완료`
                    : benchStarted
                      ? `카운트 중 ${benchReps}/${benchTargetReps}`
                      : "AI 카운트 시작"}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryBtn, !benchStarted && styles.btnDisabled]}
              onPress={() => {
                stopBenchCoach();
                setCameraPhase(false);
              }}
              disabled={!benchStarted}
            >
              <Text style={styles.primaryBtnText}>
                {benchReps > 0 ? `세트 종료 (${benchReps}회)` : "세트 종료"}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {detail && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>운동 방법</Text>
                <Text style={styles.body}>{detail.method}</Text>
              </View>
            )}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>세트 진행</Text>
              {(liveItem.setDetails || []).map((s, idx) => (
                <View key={idx} style={styles.setRow}>
                  <TouchableOpacity
                    style={[styles.checkBtn, s.done && styles.checkBtnOn]}
                    onPress={() => onToggle(idx)}
                  >
                    <Text style={styles.checkText}>{s.done ? "✓" : `${idx + 1}`}</Text>
                  </TouchableOpacity>
                  <View style={styles.setField}>
                    <Text style={styles.fieldLabel}>횟수</Text>
                    <TextInput
                      style={styles.input}
                      keyboardType="number-pad"
                      value={String(s.reps ?? "")}
                      onChangeText={(v) => onUpdate(idx, "reps", v)}
                    />
                  </View>
                  <View style={styles.setField}>
                    <Text style={styles.fieldLabel}>중량(kg)</Text>
                    <TextInput
                      style={styles.input}
                      keyboardType="number-pad"
                      value={String(s.weightKg ?? "")}
                      onChangeText={(v) => onUpdate(idx, "weightKg", v)}
                    />
                  </View>
                </View>
              ))}
              <TouchableOpacity style={styles.addSetBtn} onPress={onAddSet}>
                <Text style={styles.addSetBtnText}>+ 세트 추가</Text>
              </TouchableOpacity>
              <Text style={styles.metaLine}>
                칼로리 {totals.calories}kcal · 총무게 {totals.totalWeight}kg
              </Text>
            </View>
            {restCard}
            <TouchableOpacity style={styles.primaryBtn} onPress={finishCurrentExercise}>
              <Text style={styles.primaryBtnText}>
                {workoutIndex < liveItems.length - 1 ? "저장하고 다음 운동" : "저장하고 루틴 완료"}
              </Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.title}>루틴</Text>

      <View style={styles.seg}>
        <TouchableOpacity
          style={[styles.segBtn, tabMode === "recommended" && styles.segBtnOn]}
          onPress={() => setTabMode("recommended")}
        >
          <Text style={[styles.segText, tabMode === "recommended" && styles.segTextOn]}>추천 루틴</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segBtn, tabMode === "mine" && styles.segBtnOn]}
          onPress={() => setTabMode("mine")}
        >
          <Text style={[styles.segText, tabMode === "mine" && styles.segTextOn]}>내 루틴</Text>
        </TouchableOpacity>
      </View>

      {tabMode === "recommended" ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dayRow}>
            {WEEKDAYS.map((d) => {
              const meta = getDayMeta(d);
              const plan = weekPlan[d];
              const code = plan?.code || meta.code;
              const active = selectedDay === d;
              return (
                <TouchableOpacity
                  key={d}
                  style={[styles.dayPill, active && styles.dayPillActive]}
                  onPress={() => setSelectedDay(d)}
                >
                  <Text style={[styles.dayLabel, active && styles.dayLabelActive]}>{d}</Text>
                  <Text style={[styles.dayCode, active && styles.dayCodeActive]}>{code}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <RoutineHero
            eyebrow="추천 루틴"
            title={activePlan.title}
            meta={
              isRest ? "휴식일" : `${minutes}분 · ${progress.total}세트 · ${activePlan.focus || ""}`
            }
            percent={isRest ? 0 : progress.percent}
            isRest={isRest}
            restText="오늘은 휴식일입니다. 회복에 집중하세요."
            items={items}
            onEdit={(id) => setEditItemId(id)}
            onRemove={removeExercise}
            onAdd={() => setPickerOpen(true)}
            onStart={startRoutine}
          />

          <Text style={styles.sectionTitle}>전체 분할</Text>
          {splitSummary.map((s) => (
            <TouchableOpacity key={s.day} style={styles.splitRow} onPress={() => setSelectedDay(s.day)}>
              <View style={styles.splitCode}>
                <Text style={styles.splitCodeText}>{s.code}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.splitTitle}>{s.title}</Text>
                <Text style={styles.splitSub}>
                  {s.count}종목 · {s.total}세트 · {s.day}요일
                </Text>
              </View>
              <Text style={styles.splitProg}>
                {s.done}/{s.total}
              </Text>
            </TouchableOpacity>
          ))}
        </>
      ) : (
        <>
          <TouchableOpacity style={styles.createBtn} onPress={() => setCreateOpen(true)}>
            <Text style={styles.createBtnText}>+ 새 루틴 만들기</Text>
          </TouchableOpacity>

          {!myRoutines.length ? (
            <Text style={styles.emptyText}>아직 만든 루틴이 없습니다. 새 루틴을 추가해 보세요.</Text>
          ) : (
            myRoutines.map((r) => {
              const c = countSets(r.items || []);
              const active = selectedMyId === r.id;
              return (
                <TouchableOpacity
                  key={r.id}
                  style={[styles.splitRow, active && styles.splitRowActive]}
                  onPress={() => setSelectedMyId(r.id)}
                >
                  <View style={styles.splitCode}>
                    <Text style={styles.splitCodeText}>{r.code || "M"}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.splitTitle}>{r.name}</Text>
                    <Text style={styles.splitSub}>
                      {(r.items || []).length}종목 · {c.total}세트
                    </Text>
                  </View>
                  <Text style={styles.splitProg}>
                    {c.done}/{c.total}
                  </Text>
                </TouchableOpacity>
              );
            })
          )}

          {myRoutine && (
            <RoutineHero
              eyebrow="내 루틴"
              title={myRoutine.name}
              meta={`${minutes}분 · ${progress.total}세트 · 커스텀`}
              percent={progress.percent}
              isRest={false}
              items={items}
              onEdit={(id) => setEditItemId(id)}
              onRemove={removeExercise}
              onAdd={() => setPickerOpen(true)}
              onStart={startRoutine}
              onDeleteRoutine={() => {
                Alert.alert("루틴 삭제", `"${myRoutine.name}"을(를) 삭제할까요?`, [
                  { text: "취소", style: "cancel" },
                  {
                    text: "삭제",
                    style: "destructive",
                    onPress: () => {
                      deleteMyRoutine(myRoutine.id);
                      setSelectedMyId(null);
                    },
                  },
                ]);
              }}
            />
          )}
        </>
      )}

      <Modal
        visible={!!editItem}
        animationType="slide"
        transparent
        onRequestClose={() => setEditItemId(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>{editItem?.name || "세트 수정"}</Text>
            <Text style={styles.sub}>
              세트 · 횟수 · 무게를 바꾼 뒤 루틴을 시작하면, 벤치프레스 카운트가 횟수에 맞춰집니다.
            </Text>
            <ScrollView style={{ maxHeight: 360, marginTop: 8 }}>
              {(editItem ? getItemTotals(editItem).details : []).map((s, idx) => (
                <View key={idx} style={styles.editSetRow}>
                  <Text style={styles.editSetLabel}>{idx + 1}세트</Text>
                  <View style={styles.editField}>
                    <Text style={styles.fieldLabel}>횟수</Text>
                    <TextInput
                      style={styles.input}
                      keyboardType="number-pad"
                      value={String(s.reps ?? "")}
                      onChangeText={(v) => onEditSet(idx, "reps", v)}
                    />
                  </View>
                  <View style={styles.editField}>
                    <Text style={styles.fieldLabel}>무게(kg)</Text>
                    <TextInput
                      style={styles.input}
                      keyboardType="number-pad"
                      value={String(s.weightKg ?? "")}
                      onChangeText={(v) => onEditSet(idx, "weightKg", v)}
                    />
                  </View>
                  <TouchableOpacity
                    onPress={() => onEditRemoveSet(idx)}
                    disabled={getItemTotals(editItem).details.length <= 1}
                  >
                    <Text
                      style={[
                        styles.deleteText,
                        getItemTotals(editItem).details.length <= 1 && { opacity: 0.35 },
                      ]}
                    >
                      삭제
                    </Text>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
            <TouchableOpacity style={styles.addSetBtn} onPress={onEditAddSet}>
              <Text style={styles.addSetBtnText}>+ 세트 추가</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.primaryBtn} onPress={() => setEditItemId(null)}>
              <Text style={styles.primaryBtnText}>저장하고 닫기</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={createOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setCreateOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>새 루틴 만들기</Text>
            <Text style={styles.fieldLabel}>루틴 이름</Text>
            <TextInput
              style={styles.input}
              placeholder="예: 홈트 상체"
              placeholderTextColor={COLORS.muted}
              value={newRoutineName}
              onChangeText={setNewRoutineName}
            />
            <TouchableOpacity style={styles.primaryBtn} onPress={handleCreateRoutine}>
              <Text style={styles.primaryBtnText}>만들기</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondaryBtn} onPress={() => setCreateOpen(false)}>
              <Text style={styles.secondaryBtnText}>취소</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={pickerOpen}
        animationType="slide"
        transparent
        onRequestClose={closePicker}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalTitleRow}>
              <Ionicons name="search" size={20} color={COLORS.primary} />
              <Text style={styles.modalTitle}>운동 검색</Text>
            </View>

            <View style={styles.pickerSearchBox}>
              <Ionicons name="search" size={18} color={COLORS.muted} />
              <TextInput
                style={styles.pickerSearchInput}
                value={pickerQuery}
                onChangeText={setPickerQuery}
                placeholder="운동 검색"
                placeholderTextColor={COLORS.muted}
                autoCorrect={false}
                returnKeyType="search"
              />
              {pickerQuery.length > 0 ? (
                <TouchableOpacity onPress={() => setPickerQuery("")} hitSlop={8}>
                  <Ionicons name="close-circle" size={18} color={COLORS.muted} />
                </TouchableOpacity>
              ) : null}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: 10 }}
              keyboardShouldPersistTaps="handled"
            >
              {EXERCISE_CATEGORIES.map((c) => (
                <TouchableOpacity
                  key={c.id}
                  style={[styles.catChip, pickerCat === c.id && styles.catChipOn]}
                  onPress={() => setPickerCat(c.id)}
                >
                  <Text style={[styles.catChipText, pickerCat === c.id && styles.catChipTextOn]}>
                    {c.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <ScrollView style={{ maxHeight: 360 }} keyboardShouldPersistTaps="handled">
              {pickerExercises.length > 0 ? (
                pickerExercises.map((ex) => (
                  <TouchableOpacity key={ex.id} style={styles.pickerItem} onPress={() => addExercise(ex)}>
                    <Text style={styles.exName}>{ex.name}</Text>
                    <Text style={styles.exSub}>
                      {ex.category ? `${ex.category} · ` : ""}
                      {ex.targets.join(" · ")}
                    </Text>
                  </TouchableOpacity>
                ))
              ) : (
                <Text style={styles.emptyText}>검색 결과가 없습니다.</Text>
              )}
            </ScrollView>
            <TouchableOpacity style={styles.secondaryBtn} onPress={closePicker}>
              <Text style={styles.secondaryBtnText}>닫기</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </ScrollView>
  );
}

function RoutineHero({
  eyebrow,
  title,
  meta,
  percent,
  isRest,
  restText,
  items,
  onEdit,
  onRemove,
  onAdd,
  onStart,
  onDeleteRoutine,
}) {
  return (
    <View style={styles.heroCard}>
      <View style={styles.heroTop}>
        <ProgressRing percent={isRest ? 0 : percent} />
        <View style={styles.heroInfo}>
          <Text style={styles.heroEyebrow}>{eyebrow}</Text>
          <Text style={styles.heroTitle}>{title}</Text>
          <Text style={styles.heroMeta}>{meta}</Text>
        </View>
      </View>

      {isRest ? (
        <Text style={styles.emptyText}>{restText}</Text>
      ) : (
        <View style={styles.exList}>
          {items.map((it) => {
            const details = it.setDetails || [];
            const done = details.filter((s) => s.done).length;
            const total = details.length || it.sets || 0;
            const w = details[0]?.weightKg ?? it.weightKg ?? 0;
            const r = details[0]?.reps ?? it.reps ?? 0;
            const weightLabel = Number(w) === 0 ? "맨몸" : `${w}kg`;
            return (
              <TouchableOpacity
                key={it.id}
                style={styles.exRow}
                onPress={() => onEdit?.(it.id)}
                activeOpacity={0.75}
              >
                <View style={styles.exDot} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.exName}>{it.name}</Text>
                  <Text style={styles.exSub}>
                    {weightLabel} × {r}회 · {done}/{total} 세트
                  </Text>
                  <Text style={styles.camTip}>
                    카메라: {getCameraGuide(it.exerciseId).position} · 탭하여 수정
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={(e) => {
                    e?.stopPropagation?.();
                    onRemove(it.id);
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.deleteText}>삭제</Text>
                </TouchableOpacity>
              </TouchableOpacity>
            );
          })}
          {!items.length && <Text style={styles.emptyText}>운동을 추가해 루틴을 구성하세요.</Text>}
        </View>
      )}

      {!isRest && (
        <View style={styles.heroActions}>
          <TouchableOpacity style={styles.addOutlineBtn} onPress={onAdd}>
            <Ionicons name="search" size={16} color={COLORS.primary} />
            <Text style={styles.addOutlineText}>운동 검색</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.startBtn, !items.length && styles.btnDisabled]}
            onPress={onStart}
            disabled={!items.length}
          >
            <Text style={styles.startBtnText}>▷ 루틴 시작하기</Text>
          </TouchableOpacity>
          {onDeleteRoutine ? (
            <TouchableOpacity style={styles.deleteRoutineBtn} onPress={onDeleteRoutine}>
              <Text style={styles.deleteText}>이 루틴 삭제</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  title: { color: COLORS.foreground, fontSize: 26, fontWeight: "800" },
  sub: { color: COLORS.muted, fontSize: 15 },
  body: { color: COLORS.muted, fontSize: 16, lineHeight: 25 },
  backText: { color: COLORS.primary, fontSize: 16, fontWeight: "600" },
  progressText: { color: COLORS.primary, fontWeight: "700", fontSize: 16 },

  seg: {
    flexDirection: "row",
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
  },
  segBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: "center" },
  segBtnOn: { backgroundColor: "rgba(72,210,220,0.18)" },
  segText: { color: COLORS.muted, fontSize: 15, fontWeight: "700" },
  segTextOn: { color: COLORS.primary },

  createBtn: {
    backgroundColor: "rgba(72,210,220,0.12)",
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
  },
  createBtnText: { color: COLORS.primary, fontWeight: "800", fontSize: 16 },

  dayRow: { gap: 8, paddingVertical: 4 },
  dayPill: {
    width: 52,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
  },
  dayPillActive: { backgroundColor: "#2a323c", borderColor: "rgba(255,255,255,0.25)" },
  dayLabel: { color: COLORS.muted, fontSize: 15, fontWeight: "700" },
  dayLabelActive: { color: COLORS.foreground },
  dayCode: { color: COLORS.muted, fontSize: 14, marginTop: 2 },
  dayCodeActive: { color: COLORS.primary },

  heroCard: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 14,
  },
  heroTop: { flexDirection: "row", gap: 14, alignItems: "center" },
  heroInfo: { flex: 1, gap: 4 },
  heroEyebrow: { color: COLORS.muted, fontSize: 15 },
  heroTitle: { color: COLORS.foreground, fontSize: 22, fontWeight: "800" },
  heroMeta: { color: COLORS.muted, fontSize: 15 },

  ringOuter: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(72,210,220,0.08)",
  },
  ringTrack: { borderWidth: 5, borderColor: "rgba(255,255,255,0.12)" },
  ringCenter: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  ringText: { color: COLORS.foreground, fontWeight: "800", fontSize: 16 },
  barTrack: {
    width: "100%",
    height: 4,
    borderRadius: 99,
    backgroundColor: "rgba(255,255,255,0.1)",
    overflow: "hidden",
  },
  barFill: { height: "100%", backgroundColor: COLORS.primary },

  exList: { gap: 10 },
  // 운동이 여러 개면 텍스트만 쌓여 한 덩어리로 보인다. 항목마다 면을 준다
  exRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  exDot: { width: 7, height: 7, borderRadius: 99, backgroundColor: "rgba(255,255,255,0.55)" },
  exName: { color: COLORS.foreground, fontSize: 16, fontWeight: "700" },
  exSub: { color: COLORS.muted, fontSize: 15, marginTop: 2 },
  camTip: { color: COLORS.primary, fontSize: 14, marginTop: 4, fontWeight: "600" },
  deleteText: { color: COLORS.destructive, fontSize: 15, fontWeight: "700" },
  emptyText: { color: COLORS.muted, fontSize: 15, lineHeight: 22 },

  heroActions: { gap: 8 },
  addOutlineBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
  },
  addOutlineText: { color: COLORS.primary, fontWeight: "700", fontSize: 15 },
  startBtn: {
    backgroundColor: "#f2f5f7",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
  },
  startBtnText: { color: "#0a0e12", fontSize: 17, fontWeight: "800" },
  deleteRoutineBtn: { alignItems: "center", paddingVertical: 6 },
  btnDisabled: { opacity: 0.4 },

  sectionTitle: { color: COLORS.foreground, fontSize: 18, fontWeight: "800", marginTop: 8 },
  splitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  splitRowActive: { borderColor: COLORS.primary },
  splitCode: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#1c242d",
    alignItems: "center",
    justifyContent: "center",
  },
  splitCodeText: { color: COLORS.primary, fontWeight: "800", fontSize: 15 },
  splitTitle: { color: COLORS.foreground, fontWeight: "700", fontSize: 16 },
  splitSub: { color: COLORS.muted, fontSize: 15, marginTop: 2 },
  splitProg: { color: COLORS.muted, fontWeight: "700", fontSize: 15 },

  card: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  cardTitle: { color: COLORS.foreground, fontSize: 17, fontWeight: "700" },
  cameraBox: {
    height: 400,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#111",
    justifyContent: "center",
  },
  camera: { flex: 1 },
  cameraWarmup: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    minHeight: 240,
  },
  // 내 모습이 가려지지 않게 카메라 아래쪽 얇은 띠로만 알린다
  cameraBar: {
    position: "absolute",
    bottom: 8,
    left: 8,
    right: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(8,12,16,0.72)",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  barText: { color: COLORS.foreground, fontWeight: "700", fontSize: 15, flex: 1 },
  barTextGood: { color: COLORS.good, fontWeight: "700", fontSize: 15, flex: 1 },
  // 횟수는 몸을 가리지 않도록 우측 상단 작은 칩으로
  repChip: {
    position: "absolute",
    top: 8,
    right: 8,
    alignItems: "center",
    backgroundColor: "rgba(8,12,16,0.72)",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  repChipCount: { color: COLORS.primary, fontSize: 26, fontWeight: "900" },
  repChipSub: { color: COLORS.muted, fontSize: 13, fontWeight: "700" },
  guideBox: {
    backgroundColor: "rgba(72,210,220,0.08)",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(72,210,220,0.25)",
    gap: 4,
  },
  guideTitle: { color: COLORS.primary, fontWeight: "800", fontSize: 15 },
  guidePos: { color: COLORS.foreground, fontWeight: "800", fontSize: 16 },
  benchNote: { color: COLORS.warn, fontSize: 15, lineHeight: 19, marginTop: 4 },
  camToggleBtn: {
    marginTop: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(72,210,220,0.45)",
    backgroundColor: "rgba(72,210,220,0.12)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignSelf: "flex-start",
  },
  camToggleText: { color: COLORS.primary, fontWeight: "800", fontSize: 14 },
  camCooldownText: { color: COLORS.muted, fontSize: 13, marginTop: 4 },
  presetRow: { flexDirection: "row", gap: 6, marginTop: 8 },
  presetBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.05)",
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  presetBtnActive: {
    borderColor: COLORS.primary,
    backgroundColor: "rgba(72,210,220,0.16)",
  },
  presetText: { color: COLORS.muted, fontSize: 12, fontWeight: "700" },
  presetTextActive: { color: COLORS.primary },
  repTarget: { color: COLORS.muted, fontSize: 15, fontWeight: "700" },
  emergencyBox: {
    backgroundColor: "rgba(232,93,93,0.18)",
    borderWidth: 1,
    borderColor: COLORS.destructive,
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
  },
  formWarnBox: {
    backgroundColor: "rgba(232, 168, 93, 0.14)",
    borderWidth: 1,
    borderColor: COLORS.warn,
    borderRadius: 12,
    padding: 12,
    gap: 4,
    marginBottom: 10,
  },
  formWarnTitle: { color: COLORS.warn, fontWeight: "900", fontSize: 15 },
  formWarnLine: { color: COLORS.muted, fontSize: 15, lineHeight: 19 },
  emergencyText: { color: COLORS.destructive, fontWeight: "900", fontSize: 16 },
  emergencyEndBtn: {
    backgroundColor: COLORS.destructive,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 18,
    alignItems: "center",
  },
  emergencyEndText: { color: "#fff", fontWeight: "800", fontSize: 15 },
  emergencyTestBtn: {
    borderWidth: 1,
    borderColor: COLORS.destructive,
    backgroundColor: "rgba(255,107,107,0.12)",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    marginBottom: 10,
  },
  emergencyTestText: { color: COLORS.destructive, fontWeight: "800", fontSize: 15 },
  restCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
    gap: 10,
    marginBottom: 10,
  },
  restPresetRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  restPreset: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  restPresetOn: {
    borderColor: COLORS.primary,
    backgroundColor: "rgba(72,210,220,0.16)",
  },
  restPresetText: { color: COLORS.muted, fontWeight: "700", fontSize: 15 },
  restPresetTextOn: { color: COLORS.primary },
  restHuge: {
    color: COLORS.primary,
    fontSize: 48,
    fontWeight: "900",
    textAlign: "center",
    marginVertical: 8,
  },
  judgeText: { color: COLORS.foreground, fontWeight: "700", fontSize: 16 },
  scoreText: { color: COLORS.good, fontWeight: "700", fontSize: 16 },

  setRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  checkBtn: {
    width: 36,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checkBtnOn: { backgroundColor: "rgba(95,212,160,0.2)", borderColor: COLORS.good },
  checkText: { color: COLORS.foreground, fontWeight: "800" },
  setField: { flex: 1 },
  fieldLabel: { color: COLORS.muted, fontSize: 15, marginBottom: 4 },
  input: {
    backgroundColor: "#0f151b",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    color: COLORS.foreground,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontSize: 16,
  },
  addSetBtn: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingVertical: 10,
    alignItems: "center",
    marginBottom: 10,
  },
  addSetBtnText: { color: COLORS.primary, fontWeight: "700", fontSize: 15 },
  editSetRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    marginBottom: 10,
  },
  editSetLabel: {
    color: COLORS.foreground,
    fontWeight: "800",
    fontSize: 15,
    width: 52,
    paddingBottom: 12,
  },
  editField: { flex: 1 },
  metaLine: { color: COLORS.muted, fontSize: 15 },

  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryBtnText: { color: COLORS.bg, fontWeight: "800", fontSize: 16 },
  secondaryBtn: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    // 테두리만 있으면 버튼인지 알아보기 어려워 옅은 면을 준다
    backgroundColor: "rgba(255,255,255,0.07)",
    paddingVertical: 12,
    alignItems: "center",
  },
  secondaryBtnText: { color: COLORS.foreground, fontWeight: "700", fontSize: 15 },

  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 16,
    gap: 8,
    maxHeight: "80%",
  },
  modalTitle: { color: COLORS.foreground, fontSize: 19, fontWeight: "800", marginBottom: 4 },
  modalTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  pickerSearchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#0f151b",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 4,
  },
  pickerSearchInput: {
    flex: 1,
    color: COLORS.foreground,
    fontSize: 16,
    fontWeight: "600",
    paddingVertical: 10,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "#0f151b",
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 8,
  },
  catChipOn: { borderColor: COLORS.primary, backgroundColor: "rgba(72,210,220,0.12)" },
  catChipText: { color: COLORS.muted, fontSize: 15, fontWeight: "600" },
  catChipTextOn: { color: COLORS.primary },
  pickerItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
});
