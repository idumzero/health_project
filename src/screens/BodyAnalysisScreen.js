import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useCameraPermissions } from "expo-camera";
import PersonalizedPlanPanel from "../components/PersonalizedPlanPanel";
import { useAppStore } from "../context/AppStore";
import { useAndroidBack } from "../hooks/useAndroidBack";
import {
  SCAN_VIEWS,
  REGION_LABELS,
  buildDetailedAnalysis,
  severityColor,
  severityLabel,
} from "../data/bodyAnalysis";
import { todayKey } from "../data/exercises";
import { buildPersonalizedPlan, compareDailyProgress } from "../data/personalizedPlan";
import {
  ALIGN_KEEP_MARGIN,
  ALIGN_THRESHOLD,
  HOLD_MS,
  createPoseTracker,
  getPoseRuntimeMode,
} from "../pose/createPoseTracker";
import { createBodyLock } from "../pose/createBodyLock";
import { validateAnalysisFrame } from "../pose/mediapipeLandmarks";
import { STABILITY_PRESET_ORDER, STABILITY_PRESETS } from "../pose/stabilityPresets";
import { koreanRepWord, speak, stopSpeaking } from "../pose/speak";
import GuideSkeletonOverlay from "../pose/GuideSkeletonOverlay";
import PoseNativeCamera from "../pose/PoseNativeCamera";
import { useCameraSessionReady } from "../pose/useCameraSessionReady";
import { COLORS } from "../theme";

/** 가이드만 살짝 축소. 실시간 스켈레톤은 scale=1 */
const ANALYSIS_GUIDE_SCALE = 0.92;

export default function BodyAnalysisScreen() {
  const { bodyAnalysis, saveBodyAnalysis, inbody, setInbody, setProfile, profile, reports } =
    useAppStore();
  const [mode, setMode] = useState("analysis");
  const [permission, requestPermission] = useCameraPermissions();
  const cameraSessionReady = useCameraSessionReady(!!permission?.granted);
  const [viewIndex, setViewIndex] = useState(0);
  const [tracking, setTracking] = useState(false);
  const [liveJoints, setLiveJoints] = useState([]);
  const [alignScore, setAlignScore] = useState(0);
  const [holdMs, setHoldMs] = useState(0);
  const [doneViews, setDoneViews] = useState([]);
  const [result, setResult] = useState(bodyAnalysis);
  const [regionFilter, setRegionFilter] = useState("all");
  const [showDetail, setShowDetail] = useState(!!bodyAnalysis);
  const [statusMsg, setStatusMsg] = useState("추적을 시작하면 스켈레톤이 실시간으로 따라갑니다");
  const [trackerMode, setTrackerMode] = useState(getPoseRuntimeMode());
  const [cameraFacing, setCameraFacing] = useState("front"); // front | back
  const [sideTrackLabel, setSideTrackLabel] = useState("");
  const [inbodyEdit, setInbodyEdit] = useState(false);
  const [inbodyDraft, setInbodyDraft] = useState(null);
  const [inbodyImporting, setInbodyImporting] = useState(false);
  const [stabilityPreset, setStabilityPreset] = useState("fast");
  const [settingsOpen, setSettingsOpen] = useState(false);

  const holdRef = useRef(0);
  const capturingRef = useRef(false);
  const viewIndexRef = useRef(0);
  const trackerRef = useRef(null);
  const liveJointsRef = useRef([]);
  const invalidFrameStreakRef = useRef(0);
  const lastGoodJointsRef = useRef(null);
  const trackingStartedAtRef = useRef(0);
  const flipCooldownUntilRef = useRef(0);
  const lastSpokenHoldSecRef = useRef(null);
  const bodyLockRef = useRef(createBodyLock(STABILITY_PRESETS.fast.bodyLock));
  const capturesRef = useRef({ front: null, side: null, back: null });

  useEffect(() => {
    const lockCfg = STABILITY_PRESETS[stabilityPreset]?.bodyLock || STABILITY_PRESETS.balanced.bodyLock;
    bodyLockRef.current = createBodyLock(lockCfg);
    invalidFrameStreakRef.current = 0;
    holdRef.current = 0;
    setHoldMs(0);
    setAlignScore(0);
    if (tracking) {
      setStatusMsg(`민감도 변경: ${STABILITY_PRESETS[stabilityPreset]?.label || "균형"} · 다시 고정 중`);
    }
  }, [stabilityPreset]);

  const leaveDetail = useCallback(() => {
    setShowDetail(false);
    setDoneViews([]);
    setViewIndex(0);
    capturesRef.current = { front: null, side: null, back: null };
  }, []);

  // 측정 중 → 리포트 → 인바디 편집 → 다른 모드 → (탭 히스토리로)
  useAndroidBack(
    useCallback(() => {
      if (tracking) {
        setTracking(false);
        stopSpeaking();
        holdRef.current = 0;
        setHoldMs(0);
        setStatusMsg("측정 일시정지 · 면을 바꾸거나 다시 시작하세요");
        return true;
      }
      if (inbodyEdit) {
        setInbodyEdit(false);
        setInbodyDraft(null);
        return true;
      }
      if (showDetail) {
        leaveDetail();
        return true;
      }
      if (mode !== "analysis") {
        setMode("analysis");
        return true;
      }
      return false;
    }, [tracking, inbodyEdit, showDetail, mode, leaveDetail]),
  );

  const currentView = SCAN_VIEWS[viewIndex];
  const holdRatio = Math.min(1, holdMs / HOLD_MS);
  const holdSeconds = Math.ceil(Math.max(0, HOLD_MS - holdMs) / 1000);

  useEffect(() => {
    viewIndexRef.current = viewIndex;
  }, [viewIndex]);

  // Pose tracker (지금은 mock, 나중에 MediaPipe로 교체)
  useEffect(() => {
    if (!tracking || showDetail) return undefined;

    const tracker = createPoseTracker(() => SCAN_VIEWS[viewIndexRef.current].joints);
    trackerRef.current = tracker;
    setTrackerMode(tracker.mode || getPoseRuntimeMode());

    // 프레임 간격은 기기·MediaPipe 부하에 따라 달라지므로 실제 경과 시간으로 센다
    let lastTickAt = 0;
    const frameJumpMax = STABILITY_PRESETS[stabilityPreset]?.analysisFrameJumpMax ?? 13;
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

    const unsub = tracker.subscribe(({ joints, score, landmarks, source, side }) => {
      if (capturingRef.current) return;
      if (SCAN_VIEWS[viewIndexRef.current].id === "side") {
        if (side === "right") setSideTrackLabel("오른쪽 측면 추적 중");
        else if (side === "left") setSideTrackLabel("왼쪽 측면 추적 중");
        else setSideTrackLabel("측면 추적 준비 중");
      } else {
        setSideTrackLabel("");
      }
      if (Date.now() < flipCooldownUntilRef.current) {
        holdRef.current = Math.max(0, holdRef.current - 120);
        setHoldMs(holdRef.current);
        setAlignScore(0);
        setStatusMsg("카메라 전환 적용 중… 잠시만 유지해 주세요");
        return;
      }

      // 미검출 프레임: 정렬/홀드 즉시 리셋 (미검출인데 85% 뜨던 버그)
      if (!joints?.length) {
        liveJointsRef.current = [];
        setLiveJoints([]);
        holdRef.current = Math.max(0, holdRef.current - 100);
        setHoldMs(holdRef.current);
        setAlignScore(0);
        setStatusMsg("사람을 찾는 중… 머리~무릎이 보이게 서 주세요");
        return;
      }

      liveJointsRef.current = joints;
      setLiveJoints(joints);
      const lock = bodyLockRef.current.update(joints);
      if (!lock.locked) {
        // lock이 풀려도 게이지를 즉시 0으로 만들지 않음
        holdRef.current = Math.max(0, holdRef.current - 40);
        setHoldMs(holdRef.current);
        const lockWaitMs = Date.now() - (trackingStartedAtRef.current || Date.now());
        if (lockWaitMs > 4500) {
          setStatusMsg(
            "사람 인식이 불안정합니다 · 머리~무릎이 보이게 거리를 맞춰 주세요",
          );
        } else {
          const need = STABILITY_PRESETS[stabilityPreset]?.bodyLock?.acquireFrames || 4;
          if (lock.inCenter === false) {
            setStatusMsg("사람을 화면 중앙에 맞춰 주세요 · 중앙 고정 후 측정을 시작합니다");
          } else {
            setStatusMsg(`사람 인식 고정 중… (${lock.acquireStreak}/${need})`);
          }
        }
        // lock 전이라도 관절은 보여 주고 끊김 느낌을 줄인다
        setAlignScore(score);
        return;
      }
      const jump = meanJointJump(lastGoodJointsRef.current, joints);
      if (jump > frameJumpMax) {
        holdRef.current = Math.max(0, holdRef.current - 60);
        setHoldMs(holdRef.current);
        setStatusMsg("움직임이 커서 프레임을 안정화 중입니다 · 잠시만 고정해 주세요");
        setAlignScore(score);
        return;
      }
      lastGoodJointsRef.current = joints;
      const guard = validateAnalysisFrame({
        landmarks,
        joints,
        viewId: SCAN_VIEWS[viewIndexRef.current].id,
        source,
      });
      if (!guard.ok) {
        invalidFrameStreakRef.current += 1;
        // 1~2프레임 튐은 무시하고, 연속 실패일 때만 강하게 초기화
        if (invalidFrameStreakRef.current >= 8) {
          holdRef.current = Math.max(0, holdRef.current - 40);
          setHoldMs(holdRef.current);
          setStatusMsg(`인식 불안정: ${guard.reason} · 자세를 유지해 주세요`);
        } else {
          // 잠깐 실패해도 게이지·정렬 점수를 유지 (잡혔다 풀림 방지)
          setAlignScore((prev) => Math.max(prev, Math.floor((score || 0) * 0.9)));
          setStatusMsg(`인식 보정 중… ${guard.reason}`);
        }
        return;
      }
      invalidFrameStreakRef.current = 0;
      setAlignScore(score);

      const now = Date.now();
      const dt = lastTickAt ? Math.min(400, now - lastTickAt) : 100;
      lastTickAt = now;

      if (score >= ALIGN_THRESHOLD) {
        holdRef.current = Math.min(HOLD_MS, holdRef.current + dt);
        setHoldMs(holdRef.current);
        setStatusMsg(
          holdRef.current >= HOLD_MS
            ? "저장 중…"
            : `자세 정렬됨 · ${Math.ceil((HOLD_MS - holdRef.current) / 1000)}초 유지`,
        );
      } else if (score >= ALIGN_THRESHOLD - ALIGN_KEEP_MARGIN) {
        // 거의 맞은 상태에서는 진행을 깎지 않고 멈춰만 둔다
        setStatusMsg(`거의 맞았습니다 · 정렬 ${score}% · 조금만 더 맞춰 주세요`);
      } else {
        holdRef.current = Math.max(0, holdRef.current - dt * 0.25);
        setHoldMs(holdRef.current);
        setStatusMsg(`자세를 가이드에 맞추세요 · 정렬 ${score}%`);
      }
    });

    tracker.start();

    return () => {
      unsub();
      tracker.stop();
      trackerRef.current = null;
    };
  }, [tracking, showDetail, stabilityPreset]);

  // 정렬 유지 카운트(10→1) 음성
  useEffect(() => {
    if (!tracking) {
      lastSpokenHoldSecRef.current = null;
      return;
    }
    if (alignScore < ALIGN_THRESHOLD) {
      lastSpokenHoldSecRef.current = null;
      return;
    }
    const sec = holdSeconds;
    if (sec < 1 || sec > 10) return;
    if (lastSpokenHoldSecRef.current === sec) return;
    lastSpokenHoldSecRef.current = sec;
    speak(koreanRepWord(sec), { rate: 1.08 });
  }, [holdSeconds, tracking, alignScore]);

  // 가이드 정렬 + 10초 유지 성공 → 해당 면 관절 저장 후 추정
  useEffect(() => {
    if (!tracking || holdMs < HOLD_MS || capturingRef.current) return;
    capturingRef.current = true;

    const view = SCAN_VIEWS[viewIndex];
    const snapshot = (liveJointsRef.current || []).map((j) => ({ ...j }));
    // 관절이 거의 안 잡힌 채 완료되면 가이드 좌표로 가짜 리포트가 나와 재시도시킨다
    if (snapshot.length < 3) {
      capturingRef.current = false;
      holdRef.current = Math.floor(HOLD_MS * 0.55);
      setHoldMs(holdRef.current);
      setStatusMsg("관절이 충분히 잡히지 않았습니다 · 가이드에 맞춰 다시 유지해 주세요");
      return;
    }
    capturesRef.current = {
      ...capturesRef.current,
      [view.id]: snapshot,
    };

    const viewName = view.name;
    const nextDone = [...new Set([...doneViews, viewName])];
    setDoneViews(nextDone);
    holdRef.current = 0;
    setHoldMs(0);
    setLiveJoints([]);
    liveJointsRef.current = [];
    setAlignScore(0);
    setTracking(false);
    lastSpokenHoldSecRef.current = null;
    speak("측정 완료 되었습니다", { force: true });

    if (nextDone.length >= SCAN_VIEWS.length) {
      const detailed = buildDetailedAnalysis({
        front: capturesRef.current.front,
        side: capturesRef.current.side,
        back: capturesRef.current.back,
        viewsCompleted: nextDone,
      });
      setResult(detailed);
      saveBodyAnalysis(detailed);
      setProfile({
        ...profile,
        bodyType: detailed.notes.slice(0, 2).join(" · ") || "양호",
      });
      setShowDetail(true);
      setStatusMsg("3면 측정 완료 · 체형 추정 리포트 저장됨");
      capturingRef.current = false;
    } else {
      setStatusMsg(`${viewName} 측정 완료 · 다른 면(정면/측면/후면)을 선택하세요`);
      capturingRef.current = false;
    }
  }, [holdMs, tracking]);

  const selectView = (idx) => {
    if (idx === viewIndex && !tracking) return;
    setViewIndex(idx);
    // 정면·측면·후면 모두 셀카(전면)로 찍는 흐름 — 면 바꿔도 전면 유지
    // (후면 카메라가 필요하면 화면의 전환 버튼으로만 바꿈)
    setCameraFacing("front");
    holdRef.current = 0;
    setHoldMs(0);
    setAlignScore(0);
    setLiveJoints([]);
    setSideTrackLabel("");
    invalidFrameStreakRef.current = 0;
    bodyLockRef.current.reset();
    lastGoodJointsRef.current = null;
    trackingStartedAtRef.current = Date.now();
    flipCooldownUntilRef.current = Date.now() + 1000;
    capturingRef.current = false;
    setStatusMsg(
      `${SCAN_VIEWS[idx].name} 선택 · 가이드에 맞춘 뒤 10초 유지하면 측정됩니다`,
    );
  };

  const startTracking = async () => {
    if (!permission?.granted) {
      await requestPermission();
      return;
    }
    setShowDetail(false);
    if (doneViews.length >= SCAN_VIEWS.length) {
      setDoneViews([]);
      setResult(null);
      capturesRef.current = { front: null, side: null, back: null };
    }
    holdRef.current = 0;
    setHoldMs(0);
    setLiveJoints([]);
    setSideTrackLabel("");
    setAlignScore(0);
    invalidFrameStreakRef.current = 0;
    bodyLockRef.current.reset();
    lastGoodJointsRef.current = null;
    trackingStartedAtRef.current = Date.now();
    capturingRef.current = false;
    lastSpokenHoldSecRef.current = null;
    setSettingsOpen(false);
    setTracking(true);
    setStatusMsg(`${currentView.name} 추적 중 · 가이드에 맞추고 10초 유지하세요`);
    speak("측정시작합니다");
  };

  const flipCameraFacing = () => {
    setCameraFacing((f) => (f === "front" ? "back" : "front"));
    bodyLockRef.current.reset();
    invalidFrameStreakRef.current = 0;
    lastGoodJointsRef.current = null;
    holdRef.current = Math.max(0, holdRef.current - 350);
    setHoldMs(holdRef.current);
    setAlignScore(0);
    trackingStartedAtRef.current = Date.now();
    flipCooldownUntilRef.current = Date.now() + 1000;
    if (tracking) {
      setStatusMsg("카메라 전환 적용 중… 잠시만 유지해 주세요");
    }
  };

  const startInbodyManual = () => {
    setInbodyDraft({
      skeletalMuscleKg: String(inbody.skeletalMuscleKg ?? ""),
      bodyFatPct: String(inbody.bodyFatPct ?? ""),
      bmi: String(inbody.bmi ?? ""),
      ffmi: String(inbody.ffmi ?? ""),
      weightKg: String(profile.weightKg ?? ""),
      upperLowerImbalancePct: String(inbody.upperLowerImbalancePct ?? ""),
      leftRightImbalancePct: String(inbody.leftRightImbalancePct ?? ""),
      pushPullImbalancePct: String(inbody.pushPullImbalancePct ?? ""),
    });
    setInbodyEdit(true);
  };

  const saveInbodyManual = () => {
    if (!inbodyDraft) return;
    const optPct = (v) => {
      const n = Number(v);
      return v === "" || !Number.isFinite(n) ? null : n;
    };
    const next = {
      skeletalMuscleKg: Number(inbodyDraft.skeletalMuscleKg) || 0,
      bodyFatPct: Number(inbodyDraft.bodyFatPct) || 0,
      bmi: Number(inbodyDraft.bmi) || 0,
      ffmi: Number(inbodyDraft.ffmi) || 0,
      upperLowerImbalancePct: optPct(inbodyDraft.upperLowerImbalancePct),
      leftRightImbalancePct: optPct(inbodyDraft.leftRightImbalancePct),
      pushPullImbalancePct: optPct(inbodyDraft.pushPullImbalancePct),
      syncedAt: new Date().toISOString().slice(0, 10),
      source: "manual",
    };
    setInbody(next);
    const weightKg = Number(inbodyDraft.weightKg);
    if (weightKg > 0) {
      setProfile((p) => ({ ...p, weightKg }));
    }
    setInbodyEdit(false);
    setInbodyDraft(null);
    Alert.alert("저장 완료", "수기 입력한 인바디 데이터를 저장했습니다.");
  };

  const importInbodyData = () => {
    Alert.alert("데이터 가져오기", "인바디 기기/앱에서 최근 측정값을 가져올까요?", [
      { text: "취소", style: "cancel" },
      {
        text: "가져오기",
        onPress: () => {
          setInbodyImporting(true);
          setInbodyEdit(false);
          setTimeout(() => {
            const imported = {
              skeletalMuscleKg: 33.2,
              bodyFatPct: 16.8,
              bmi: 22.9,
              ffmi: 18.6,
              syncedAt: new Date().toISOString().slice(0, 10),
              source: "import",
            };
            setInbody(imported);
            setProfile((p) => ({ ...p, weightKg: 71.5 }));
            setInbodyImporting(false);
            Alert.alert("가져오기 완료", "인바디 측정 데이터를 불러왔습니다.");
          }, 1400);
        },
      },
    ]);
  };

  const filteredItems =
    !result?.items
      ? []
      : regionFilter === "all"
        ? result.items
        : result.items.filter((i) => i.region === regionFilter);

  const personalizedPlan = useMemo(
    () =>
      buildPersonalizedPlan({
        profile,
        inbody,
        bodyAnalysis: result || bodyAnalysis,
      }),
    [profile, inbody, result, bodyAnalysis],
  );

  const planProgress = useMemo(
    () => compareDailyProgress(personalizedPlan, reports[todayKey()]),
    [personalizedPlan, reports],
  );

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title}>체형 · 인바디</Text>
        <Text style={styles.sub}>정면 · 측면 · 후면 · 10초 유지</Text>

        <View style={styles.segment}>
          <TouchableOpacity
            style={[styles.segBtn, mode === "analysis" && styles.segBtnActive]}
            onPress={() => setMode("analysis")}
          >
            <Text style={[styles.segText, mode === "analysis" && styles.segTextActive]}>체형분석</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segBtn, mode === "inbody" && styles.segBtnActive]}
            onPress={() => setMode("inbody")}
          >
            <Text style={[styles.segText, mode === "inbody" && styles.segTextActive]}>인바디</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segBtn, mode === "plan" && styles.segBtnActive]}
            onPress={() => setMode("plan")}
          >
            <Text style={[styles.segText, mode === "plan" && styles.segTextActive]}>맞춤플랜</Text>
          </TouchableOpacity>
        </View>
      </View>

      {mode === "analysis" ? (
        <ScrollView contentContainerStyle={styles.analysisContent}>
          {!showDetail && (
            <>
              <View style={styles.viewTabs}>
                {SCAN_VIEWS.map((v, idx) => {
                  const done = doneViews.includes(v.name);
                  const active = idx === viewIndex;
                  return (
                    <TouchableOpacity
                      key={v.id}
                      style={[styles.viewTab, active && styles.viewTabActive, done && styles.viewTabDone]}
                      onPress={() => selectView(idx)}
                    >
                      <Text style={[styles.viewTabText, active && styles.viewTabTextActive]}>
                        {idx + 1}. {v.name}
                      </Text>
                      <Text style={styles.viewTabSub}>
                        {done ? "측정됨" : active ? (tracking ? "측정중" : "선택됨") : "탭하여 선택"}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {!tracking ? (
                <View style={styles.settingsBlock}>
                  <TouchableOpacity
                    style={styles.settingsToggle}
                    onPress={() => setSettingsOpen((v) => !v)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.settingsToggleText}>
                      설정 · 민감도 {STABILITY_PRESETS[stabilityPreset]?.label || "빠름"}
                    </Text>
                    <Text style={styles.settingsChevron}>{settingsOpen ? "접기" : "펼치기"}</Text>
                  </TouchableOpacity>
                  {settingsOpen ? (
                    <View style={styles.settingsBody}>
                      <View style={styles.presetRow}>
                        {STABILITY_PRESET_ORDER.map((id) => {
                          const active = stabilityPreset === id;
                          return (
                            <TouchableOpacity
                              key={id}
                              style={[styles.presetBtn, active && styles.presetBtnActive]}
                              onPress={() => setStabilityPreset(id)}
                            >
                              <Text style={[styles.presetText, active && styles.presetTextActive]}>
                                {STABILITY_PRESETS[id].label}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                      <Text style={styles.settingsHint}>
                        {trackerMode === "mock"
                          ? "Expo Go는 Mock 추적입니다. 실측은 EAS APK가 필요합니다."
                          : trackerMode === "mediapipe"
                            ? "머리~무릎이 보이게 · 발까지 나와도 됩니다 · 10초 유지"
                            : "실카메라 연결됨 · MediaPipe 빌드에서 완전 실측됩니다."}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : null}

              <View style={[styles.cameraWrap, !tracking && !settingsOpen && styles.cameraWrapTall]}>
                {!permission ? (
                  <View style={styles.fallback}>
                    <ActivityIndicator color={COLORS.primary} />
                  </View>
                ) : !permission.granted ? (
                  <View style={styles.fallback}>
                    <Text style={styles.fallbackText}>카메라 권한이 필요합니다</Text>
                    <TouchableOpacity
                      style={styles.primaryBtn}
                      onPress={async () => {
                        try {
                          await requestPermission();
                        } catch {
                          Alert.alert("카메라 권한", "권한을 허용해 주세요.");
                        }
                      }}
                    >
                      <Text style={styles.primaryBtnText}>권한 허용</Text>
                    </TouchableOpacity>
                  </View>
                ) : !cameraSessionReady ? (
                  <View style={styles.fallback}>
                    <ActivityIndicator color={COLORS.primary} />
                    <Text style={styles.fallbackText}>카메라 준비 중…</Text>
                  </View>
                ) : (
                  <>
                    <PoseNativeCamera
                      style={styles.camera}
                      facing={cameraFacing}
                      active={!showDetail}
                      viewId={currentView.id}
                      getIdealJoints={() => SCAN_VIEWS[viewIndexRef.current].joints}
                      skeletonScale={1}
                    />
                    <View style={styles.dim} />

                    <TouchableOpacity
                      style={styles.flipCamBtn}
                      onPress={flipCameraFacing}
                    >
                      <Text style={styles.flipCamText}>
                        {cameraFacing === "front" ? "전면 · 전환" : "후면 · 전환"}
                      </Text>
                    </TouchableOpacity>

                    <GuideSkeletonOverlay
                      joints={currentView.joints}
                      mirror={false}
                      scale={ANALYSIS_GUIDE_SCALE}
                      opacity={liveJoints.length >= 5 ? 0 : 0.7}
                    />

                    {liveJoints.length < 5
                      ? null
                      : liveJoints
                          .filter((j) =>
                            ["lShoulder", "rShoulder", "lHip", "rHip", "shoulder", "hip"].includes(
                              j.id,
                            ),
                          )
                          .map((j) => {
                      // joints는 이미 미리보기(셀카 미러 포함) 좌표
                      const x = j.x;
                      const y = j.y;
                      return (
                        <View
                          key={`l-${j.id}`}
                          style={[
                            styles.liveJoint,
                            {
                              left: `${x}%`,
                              top: `${y}%`,
                              borderColor: alignScore >= ALIGN_THRESHOLD ? COLORS.good : COLORS.warn,
                              backgroundColor:
                                alignScore >= ALIGN_THRESHOLD
                                  ? "rgba(95,212,160,0.35)"
                                  : "rgba(245,196,81,0.3)",
                            },
                          ]}
                        />
                      );
                    })}

                    {tracking && (
                      <View style={styles.hud}>
                        <View style={styles.hudRow}>
                          <Text style={styles.hudScore}>정렬 {alignScore}%</Text>
                          {alignScore >= ALIGN_THRESHOLD ? (
                            <Text style={styles.hudCount}>{holdSeconds}초</Text>
                          ) : (
                            <Text style={styles.hudWait}>
                              {alignScore >= ALIGN_THRESHOLD - ALIGN_KEEP_MARGIN
                                ? "거의 맞음"
                                : "가이드에 맞추세요"}
                            </Text>
                          )}
                        </View>
                        <View style={styles.holdTrack}>
                          <View style={[styles.holdFill, { width: `${holdRatio * 100}%` }]} />
                        </View>
                      </View>
                    )}
                  </>
                )}
              </View>

              <Text style={styles.guideLine}>
                {currentView.name} ·{" "}
                {currentView.id === "front"
                  ? "정면 · 무릎까지 (발 나와도 OK)"
                  : currentView.id === "side"
                    ? "옆모습 · 머리~무릎"
                    : "등 · 어깨~무릎"}
              </Text>
              {currentView.id === "side" && tracking ? (
                <Text style={styles.sideHint}>{sideTrackLabel || "측면 추적 준비 중"}</Text>
              ) : null}
              <Text style={styles.status}>{statusMsg}</Text>

              <View style={styles.panel}>
                {!tracking ? (
                  <TouchableOpacity style={styles.primaryBtn} onPress={startTracking}>
                    <Text style={styles.primaryBtnText}>
                      {doneViews.includes(currentView.name)
                        ? `${currentView.name} 다시 측정`
                        : `${currentView.name} 측정 시작`}
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={() => {
                      setTracking(false);
                      stopSpeaking();
                      holdRef.current = 0;
                      setHoldMs(0);
                      setStatusMsg("측정 일시정지 · 면을 바꾸거나 다시 시작하세요");
                    }}
                  >
                    <Text style={styles.secondaryBtnText}>측정 중지</Text>
                  </TouchableOpacity>
                )}
                {doneViews.length > 0 && doneViews.length < SCAN_VIEWS.length && !tracking ? (
                  <Text style={styles.progressHint}>
                    완료 {doneViews.length}/{SCAN_VIEWS.length} · 남은 면을 선택해 측정하세요
                  </Text>
                ) : null}
                {(result || doneViews.length >= SCAN_VIEWS.length) && !tracking ? (
                  <TouchableOpacity style={styles.secondaryBtn} onPress={() => setShowDetail(true)}>
                    <Text style={styles.secondaryBtnText}>세분화 리포트 보기</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </>
          )}

          {showDetail && result && (
            <View style={styles.detailWrap}>
              <TouchableOpacity onPress={leaveDetail}>
                <Text style={styles.backText}>← 다시 스캔</Text>
              </TouchableOpacity>

              <View style={styles.scoreCard}>
                <Text style={styles.scoreLabel}>체형 밸런스 점수</Text>
                <Text style={styles.scoreValue}>{result.score ?? "-"}</Text>
                <Text style={styles.scoreMeta}>
                  정상 {result.summary?.good ?? 0} · 주의 {result.summary?.caution ?? 0} · 위험{" "}
                  {result.summary?.risk ?? 0}
                </Text>
                <Text style={styles.saved}>관절 좌표 기반 추정 · 리포트 연동</Text>
              </View>

              {(result.problems || []).length > 0 ? (
                <View style={styles.problemBox}>
                  <Text style={styles.problemTitle}>발견된 문제 신호</Text>
                  {(result.problems || []).map((p) => (
                    <Text key={p.id} style={styles.problemLine}>
                      · {p.name} ({severityLabel(p.severity)}
                      {p.value != null ? ` · ${p.value}${p.unit}` : ""})
                    </Text>
                  ))}
                </View>
              ) : (
                <View style={styles.problemBoxOk}>
                  <Text style={styles.problemTitle}>큰 이상 소견 없음</Text>
                  <Text style={styles.itemDetail}>측정된 지표가 대체로 정상 범위입니다.</Text>
                </View>
              )}

              {result.disclaimer ? <Text style={styles.disclaimer}>{result.disclaimer}</Text> : null}

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
                <Chip label="전체" active={regionFilter === "all"} onPress={() => setRegionFilter("all")} />
                {Object.entries(REGION_LABELS).map(([k, label]) => (
                  <Chip key={k} label={label} active={regionFilter === k} onPress={() => setRegionFilter(k)} />
                ))}
              </ScrollView>

              {filteredItems.map((item) => (
                <View key={item.id} style={styles.itemCard}>
                  <View style={styles.itemHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemRegion}>{REGION_LABELS[item.region]}</Text>
                      <Text style={styles.itemName}>{item.name}</Text>
                    </View>
                    <View style={{ alignItems: "flex-end" }}>
                      <Text style={{ color: severityColor(item.severity, COLORS), fontWeight: "800" }}>
                        {item.value == null ? "미측정" : severityLabel(item.severity)}
                      </Text>
                      <Text style={styles.itemValue}>
                        {item.value == null ? "-" : `${item.value}${item.unit}`}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.itemMeta}>
                    {item.view} · 기준 ≤{item.safeMax}
                    {item.unit}
                  </Text>
                  <Text style={styles.itemDetail}>{item.detail}</Text>
                  <Text style={styles.itemTip}>추천: {item.tip}</Text>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      ) : mode === "plan" ? (
        <PersonalizedPlanPanel plan={personalizedPlan} progress={planProgress} />
      ) : (
        <ScrollView contentContainerStyle={styles.inbodyContent}>
          <View style={styles.inbodyActions}>
            <TouchableOpacity style={styles.inbodyActionBtn} onPress={startInbodyManual}>
              <Text style={styles.inbodyActionText}>수기 입력</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.inbodyActionBtn, styles.inbodyActionPrimary]}
              onPress={importInbodyData}
              disabled={inbodyImporting}
            >
              <Text style={[styles.inbodyActionText, styles.inbodyActionTextPrimary]}>
                {inbodyImporting ? "가져오는 중…" : "데이터 가져오기"}
              </Text>
            </TouchableOpacity>
          </View>

          {inbodyImporting ? (
            <View style={styles.importBox}>
              <ActivityIndicator color={COLORS.primary} />
              <Text style={styles.muted}>인바디 데이터를 불러오는 중</Text>
            </View>
          ) : null}

          {inbodyEdit && inbodyDraft ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>수기 입력</Text>
              {[
                { key: "weightKg", label: "체중 (kg)" },
                { key: "skeletalMuscleKg", label: "골격근량 (kg)" },
                { key: "bodyFatPct", label: "체지방률 (%)" },
                { key: "bmi", label: "BMI" },
                { key: "ffmi", label: "FFMI" },
                { key: "upperLowerImbalancePct", label: "상·하체 불균형 (%) · 선택" },
                { key: "leftRightImbalancePct", label: "좌·우 불균형 (%) · 선택" },
                { key: "pushPullImbalancePct", label: "푸시·풀 불균형 (%) · 선택" },
              ].map((f) => (
                <View key={f.key} style={styles.fieldBlock}>
                  <Text style={styles.fieldLabel}>{f.label}</Text>
                  <TextInput
                    style={styles.fieldInput}
                    keyboardType="decimal-pad"
                    value={inbodyDraft[f.key]}
                    onChangeText={(v) => setInbodyDraft((d) => ({ ...d, [f.key]: v }))}
                  />
                </View>
              ))}
              <TouchableOpacity style={styles.primaryBtn} onPress={saveInbodyManual}>
                <Text style={styles.primaryBtnText}>저장</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => {
                  setInbodyEdit(false);
                  setInbodyDraft(null);
                }}
              >
                <Text style={styles.secondaryBtnText}>취소</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <View style={styles.grid}>
                <Metric label="골격근량" value={`${inbody.skeletalMuscleKg}`} unit="kg" />
                <Metric label="체지방률" value={`${inbody.bodyFatPct}`} unit="%" warn />
                <Metric label="BMI" value={`${inbody.bmi}`} />
                <Metric label="FFMI" value={`${inbody.ffmi}`} />
              </View>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>부위별 불균형 (선택 입력)</Text>
                <Text style={styles.line}>
                  상·하체 {inbody.upperLowerImbalancePct ?? "자동추정"}
                  {inbody.upperLowerImbalancePct != null ? "%" : ""}
                </Text>
                <Text style={styles.line}>
                  좌·우 {inbody.leftRightImbalancePct ?? "자동추정"}
                  {inbody.leftRightImbalancePct != null ? "%" : ""}
                </Text>
                <Text style={styles.line}>
                  푸시·풀 {inbody.pushPullImbalancePct ?? "자동추정"}
                  {inbody.pushPullImbalancePct != null ? "%" : ""}
                </Text>
                <Text style={styles.muted}>비우면 체형분석 각도로 자동 추정합니다.</Text>
              </View>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>연동 상태</Text>
                <Text style={styles.line}>
                  {inbody.source === "manual"
                    ? "● 수기 입력 저장됨"
                    : inbody.source === "import"
                      ? "● 인바디 데이터 가져옴"
                      : "● 인바디 데이터 준비됨"}
                </Text>
                <Text style={styles.muted}>최근 업데이트: {inbody.syncedAt || "-"}</Text>
              </View>
            </>
          )}

        </ScrollView>
      )}
    </View>
  );
}

function Chip({ label, active, onPress }) {
  return (
    <TouchableOpacity style={[styles.chip, active && styles.chipActive]} onPress={onPress}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

function Metric({ label, value, unit, warn }) {
  return (
    <View style={[styles.metric, warn && styles.metricWarn]}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, warn && { color: COLORS.warn }]}>
        {value}
        {unit ? <Text style={styles.unit}> {unit}</Text> : null}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, gap: 8 },
  title: { color: COLORS.foreground, fontSize: 26, fontWeight: "800" },
  sub: { color: COLORS.muted, fontSize: 15 },
  segment: {
    flexDirection: "row",
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  segBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: "center" },
  segBtnActive: { backgroundColor: "rgba(72,210,220,0.18)" },
  segText: { color: COLORS.muted, fontSize: 15, fontWeight: "700" },
  segTextActive: { color: COLORS.primary },
  analysisContent: { paddingBottom: 28, gap: 10 },
  settingsBlock: {
    marginHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
    overflow: "hidden",
  },
  settingsToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  settingsToggleText: { color: COLORS.foreground, fontSize: 15, fontWeight: "700" },
  settingsChevron: { color: COLORS.primary, fontSize: 14, fontWeight: "700" },
  settingsBody: { paddingHorizontal: 12, paddingBottom: 12, gap: 10 },
  settingsHint: { color: COLORS.muted, fontSize: 14, lineHeight: 20 },
  viewTabs: { flexDirection: "row", gap: 8, paddingHorizontal: 16 },
  viewTab: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  viewTabActive: { borderColor: COLORS.primary },
  viewTabDone: { borderColor: "rgba(95,212,160,0.5)" },
  viewTabText: { color: COLORS.muted, fontSize: 15, fontWeight: "700", textAlign: "center" },
  viewTabTextActive: { color: COLORS.primary },
  viewTabSub: { color: COLORS.muted, fontSize: 14, textAlign: "center", marginTop: 2 },
  presetRow: { flexDirection: "row", gap: 8 },
  presetBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.05)",
    alignItems: "center",
    paddingVertical: 8,
  },
  presetBtnActive: {
    borderColor: COLORS.primary,
    backgroundColor: "rgba(72,210,220,0.16)",
  },
  presetText: { color: COLORS.muted, fontSize: 13, fontWeight: "700" },
  presetTextActive: { color: COLORS.primary },
  cameraWrap: {
    height: 440,
    marginHorizontal: 16,
    borderRadius: 18,
    overflow: "hidden",
    backgroundColor: "#111820",
    borderWidth: 1,
    borderColor: COLORS.border,
    position: "relative",
  },
  cameraWrapTall: { height: 480 },
  camera: { flex: 1 },
  dim: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(10,14,18,0.08)" },
  flipCamBtn: {
    position: "absolute",
    top: 10,
    right: 10,
    zIndex: 20,
    backgroundColor: "rgba(10,14,18,0.82)",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  flipCamText: { color: COLORS.foreground, fontWeight: "800", fontSize: 15 },
  liveJoint: {
    position: "absolute",
    width: 12,
    height: 12,
    marginLeft: -6,
    marginTop: -6,
    borderRadius: 999,
    borderWidth: 2,
  },
  guideLine: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: "700",
    textAlign: "center",
    paddingHorizontal: 16,
  },
  sideHint: {
    color: COLORS.muted,
    fontSize: 14,
    textAlign: "center",
    paddingHorizontal: 16,
  },
  // 몸이 가려지지 않게 카메라 아래쪽에 얇은 띠로만 표시한다
  hud: {
    position: "absolute",
    bottom: 8,
    left: 8,
    right: 8,
    backgroundColor: "rgba(8,12,16,0.72)",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 5,
  },
  hudRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  hudScore: { color: COLORS.foreground, fontWeight: "700", fontSize: 15 },
  hudCount: { color: COLORS.good, fontSize: 20, fontWeight: "800" },
  hudWait: { color: COLORS.warn, fontSize: 15, fontWeight: "700" },
  holdTrack: {
    width: "100%",
    height: 6,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.2)",
    overflow: "hidden",
  },
  holdFill: { height: "100%", backgroundColor: COLORS.good },
  fallback: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 20 },
  fallbackText: { color: COLORS.foreground },
  status: { color: COLORS.muted, fontSize: 15, textAlign: "center", paddingHorizontal: 16 },
  panel: { paddingHorizontal: 16, gap: 8 },
  progressHint: {
    color: COLORS.muted,
    fontSize: 15,
    textAlign: "center",
    marginTop: 4,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryBtnText: { color: COLORS.bg, fontWeight: "800" },
  secondaryBtn: {
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.primary,
    backgroundColor: "rgba(95,223,232,0.14)",
  },
  secondaryBtnText: { color: COLORS.primary, fontWeight: "700", fontSize: 15 },
  detailWrap: { paddingHorizontal: 16, gap: 10 },
  backText: { color: COLORS.primary, fontWeight: "600" },
  scoreCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    gap: 4,
  },
  scoreLabel: { color: COLORS.muted, fontSize: 15 },
  scoreValue: { color: COLORS.primary, fontSize: 44, fontWeight: "800" },
  scoreMeta: { color: COLORS.foreground, fontSize: 15 },
  saved: { color: COLORS.good, fontSize: 15, fontWeight: "700", marginTop: 4 },
  problemBox: {
    backgroundColor: "rgba(232,93,93,0.12)",
    borderWidth: 1,
    borderColor: COLORS.destructive,
    borderRadius: 14,
    padding: 14,
    gap: 6,
  },
  problemBoxOk: {
    backgroundColor: "rgba(72,210,220,0.1)",
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: 14,
    padding: 14,
    gap: 6,
  },
  problemTitle: { color: COLORS.foreground, fontWeight: "800", fontSize: 16 },
  problemLine: { color: COLORS.muted, fontSize: 15, lineHeight: 21 },
  disclaimer: { color: COLORS.muted, fontSize: 14, lineHeight: 18 },
  filterRow: { gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: { borderColor: COLORS.primary, backgroundColor: "rgba(72,210,220,0.15)" },
  chipText: { color: COLORS.muted, fontSize: 15, fontWeight: "600" },
  chipTextActive: { color: COLORS.primary },
  itemCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  itemHeader: { flexDirection: "row" },
  itemRegion: { color: COLORS.muted, fontSize: 15 },
  itemName: { color: COLORS.foreground, fontSize: 17, fontWeight: "700" },
  itemValue: { color: COLORS.foreground, fontSize: 21, fontWeight: "800" },
  itemMeta: { color: COLORS.muted, fontSize: 15 },
  itemDetail: { color: COLORS.foreground, fontSize: 15, lineHeight: 22 },
  itemTip: { color: COLORS.primary, fontSize: 15, fontWeight: "600" },
  inbodyContent: { padding: 16, gap: 12, paddingBottom: 40 },
  inbodyActions: { flexDirection: "row", gap: 8 },
  inbodyActionBtn: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
    paddingVertical: 13,
    alignItems: "center",
  },
  inbodyActionPrimary: {
    borderColor: COLORS.primary,
    backgroundColor: "rgba(72,210,220,0.12)",
  },
  inbodyActionText: { color: COLORS.foreground, fontWeight: "800", fontSize: 15 },
  inbodyActionTextPrimary: { color: COLORS.primary },
  importBox: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    gap: 10,
  },
  fieldBlock: { gap: 4 },
  fieldLabel: { color: COLORS.muted, fontSize: 15, fontWeight: "600" },
  fieldInput: {
    backgroundColor: "#0f151b",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    color: COLORS.foreground,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 16,
    fontWeight: "700",
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  metric: {
    width: "48%",
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  metricWarn: { borderColor: "rgba(245,196,81,0.35)" },
  metricLabel: { color: COLORS.muted, fontSize: 15 },
  metricValue: { color: COLORS.foreground, fontSize: 26, fontWeight: "800", marginTop: 4 },
  unit: { color: COLORS.muted, fontSize: 15 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  cardTitle: { color: COLORS.foreground, fontSize: 17, fontWeight: "700" },
  line: { color: COLORS.foreground, fontSize: 16 },
  muted: { color: COLORS.muted, fontSize: 15 },
});
