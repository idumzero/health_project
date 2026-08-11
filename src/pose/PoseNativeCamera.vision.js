import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import {
  Camera,
  VisionCameraProxy,
  useCameraDevice,
  useCameraPermission,
  useFrameProcessor,
} from "react-native-vision-camera";
import { Worklets } from "react-native-worklets-core";
import { COLORS } from "../theme";
import { isMediaPipeNativeAvailable } from "./poseAvailability";
import { publishPoseFrame } from "./poseBus";
import {
  computePoseDetectionScore,
} from "./mediapipeLandmarks";
import { scoreAgainstIdeal } from "./createPoseTracker";
import {
  createSideReadState,
  isJointsPlausible,
  readPoseJoints,
  smoothReadJoints,
} from "./readPoseJoints";
import { displayFrameSize, sensorLandmarksToDisplay } from "./previewCoords";
import PoseSkeletonOverlay from "./PoseSkeletonOverlay";

/** MediaPipe 추론은 무거워서 매 프레임 돌리면 오히려 결과가 끊긴다 */
const TARGET_FPS = 8;
const MIN_FRAME_GAP_MS = 1000 / TARGET_FPS;
const DETECT_TIMEOUT_MS = 1600;

/**
 * 공통: 카메라 → MediaPipe → 직립 33점
 * 그다음: viewId별 이름 붙여 읽기 (정면은 L/R 스왑 없음)
 */
export default function PoseNativeCameraVision({
  style,
  facing = "front",
  active = true,
  viewId = "front",
  getIdealJoints,
  showSkeleton = true,
  skeletonScale = 1,
}) {
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice(facing === "back" ? "back" : "front");
  const mediapipe = useMemo(() => isMediaPipeNativeAvailable(), []);
  const poseLandmarker = useMemo(() => {
    if (!mediapipe) return null;
    for (const name of ["poseLandmarker", "handLandmarker"]) {
      try {
        const plugin = VisionCameraProxy.initFrameProcessorPlugin(name, {});
        if (plugin) return plugin;
      } catch (e) {
        console.warn(`[PoseVision] plugin init ${name}`, e?.message || e);
      }
    }
    return null;
  }, [mediapipe]);

  const [previewOk, setPreviewOk] = useState(false);
  const [fpEnabled, setFpEnabled] = useState(false);
  const [asked, setAsked] = useState(false);
  const [detected, setDetected] = useState(false);
  const [diag, setDiag] = useState("");

  const viewIdRef = useRef(viewId);
  const facingRef = useRef(facing);
  const idealRef = useRef(getIdealJoints);
  const sideStateRef = useRef(createSideReadState());
  const prevJointsRef = useRef([]);
  viewIdRef.current = viewId;
  facingRef.current = facing;
  idealRef.current = getIdealJoints;

  const detectTimer = useRef(null);

  useEffect(() => {
    if (hasPermission || asked) return undefined;
    setAsked(true);
    requestPermission().catch(() => {});
    return undefined;
  }, [hasPermission, asked, requestPermission]);

  const cameraActive = !!active && !!hasPermission && !!device;

  useEffect(() => {
    if (!cameraActive) {
      setPreviewOk(false);
      setFpEnabled(false);
      return undefined;
    }
    const t1 = setTimeout(() => setPreviewOk(true), 700);
    const t2 = setTimeout(() => setFpEnabled(true), 2200);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      setFpEnabled(false);
    };
  }, [cameraActive, facing]);

  useEffect(
    () => () => {
      if (detectTimer.current) clearTimeout(detectTimer.current);
    },
    [],
  );

  useEffect(() => {
    prevJointsRef.current = [];
    sideStateRef.current = createSideReadState();
  }, [facing, viewId]);

  const onPoseResult = useCallback((payload) => {
    const poseLandmarks = Array.isArray(payload) ? payload : payload?.landmarks;
    if (!poseLandmarks?.length) {
      setDetected(false);
      publishPoseFrame({ joints: [], score: 0, landmarks: null, source: "mediapipe" });
      return;
    }
    try {
      const frameWidth = Array.isArray(payload) ? 0 : Number(payload?.frameWidth || 0);
      const frameHeight = Array.isArray(payload) ? 0 : Number(payload?.frameHeight || 0);
      const facingNow = facingRef.current === "back" ? "back" : "front";

      // 센서 버퍼 좌표 → 세로 미리보기(+전면 미러) 좌표
      const pose = sensorLandmarksToDisplay(poseLandmarks, {
        facing: facingNow,
        frameWidth,
        frameHeight,
      });

      const mode = viewIdRef.current;
      const sideState = mode === "side" ? sideStateRef.current : undefined;
      const named = readPoseJoints(pose, mode, sideState);

      if (!isJointsPlausible(named, mode)) {
        setDetected(false);
        setDiag(
          mode === "front"
            ? "정면 인식 불안정 · 머리~무릎이 보이게 서 주세요"
            : mode === "side"
              ? "측면 인식 중 · 머리~무릎 옆모습이 보이게 서 주세요"
              : "자세 인식 불안정 · 머리~무릎이 보이게 서 주세요",
        );
        publishPoseFrame({ joints: [], score: 0, landmarks: null, source: "mediapipe" });
        return;
      }

      const joints = smoothReadJoints(prevJointsRef.current, named, mode);
      prevJointsRef.current = joints;

      const getIdeal = idealRef.current;
      const ideal = typeof getIdeal === "function" ? getIdeal() : [];
      const score = ideal?.length
        ? scoreAgainstIdeal(joints, ideal)
        : computePoseDetectionScore(pose);

      setDetected(true);
      const sideTag =
        mode === "side" && (sideStateRef.current.preferredSide || sideStateRef.current.selectedSide)
          ? ` · ${sideStateRef.current.preferredSide || sideStateRef.current.selectedSide}`
          : "";
      setDiag(`점 ${pose.length} · 표시변환${sideTag} · 점수 ${score}`);
      if (detectTimer.current) clearTimeout(detectTimer.current);
      detectTimer.current = setTimeout(() => setDetected(false), DETECT_TIMEOUT_MS);

      const logical = displayFrameSize(frameWidth, frameHeight);
      publishPoseFrame({
        joints,
        score,
        landmarks: pose,
        frameWidth: logical.width || undefined,
        frameHeight: logical.height || undefined,
        side: mode === "side" ? sideStateRef.current.preferredSide || sideStateRef.current.selectedSide : null,
        source: "mediapipe",
      });
    } catch (e) {
      setDiag(`매핑 오류: ${e?.message || e}`);
      publishPoseFrame({ joints: [], score: 0, landmarks: null, source: "mediapipe" });
    }
  }, []);

  const onDiag = useCallback((message) => {
    setDiag((prev) => (prev === message ? prev : message));
  }, []);

  const onPoseResultWorklet = useMemo(() => {
    try {
      return Worklets.createRunOnJS(onPoseResult);
    } catch {
      return null;
    }
  }, [onPoseResult]);

  const onDiagWorklet = useMemo(() => {
    try {
      return Worklets.createRunOnJS(onDiag);
    } catch {
      return null;
    }
  }, [onDiag]);

  const frameProcessor = useFrameProcessor(
    (frame) => {
      "worklet";
      if (!onPoseResultWorklet || !poseLandmarker) return;

      const now = Date.now();
      if (now - (global.__poseLastRunAt || 0) < MIN_FRAME_GAP_MS) return;
      global.__poseLastRunAt = now;

      try {
        const result = poseLandmarker.call(frame);
        if (!result) {
          if (onDiagWorklet) onDiagWorklet("플러그인 결과 없음");
          return;
        }
        if (result.error) {
          if (onDiagWorklet) onDiagWorklet(`네이티브 오류: ${result.error}`);
          return;
        }
        const pose = result.pose;
        if (pose && pose.length) {
          onPoseResultWorklet({
            landmarks: pose,
            frameWidth: result.frameWidth || frame.width,
            frameHeight: result.frameHeight || frame.height,
            orientation: result.orientation,
            rotationDegrees: result.rotationDegrees,
          });
        } else if (onDiagWorklet) {
          onDiagWorklet("포즈 미검출 (머리~무릎이 보이게)");
        }
      } catch (e) {
        if (onDiagWorklet) onDiagWorklet(`프레임 예외: ${e?.message || "unknown"}`);
      }
    },
    [onPoseResultWorklet, onDiagWorklet, poseLandmarker],
  );

  if (!hasPermission) {
    return (
      <View style={[styles.fill, style]}>
        <Text style={styles.msg}>카메라 권한이 필요합니다</Text>
      </View>
    );
  }

  if (!device) {
    return (
      <View style={[styles.fill, style]}>
        <ActivityIndicator color={COLORS.primary} />
        <Text style={styles.msg}>카메라 장치 대기…</Text>
      </View>
    );
  }

  const fpReady = fpEnabled && !!poseLandmarker && !!onPoseResultWorklet;

  return (
    <View style={[styles.fill, style]}>
      <Camera
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={cameraActive && previewOk}
        photo={false}
        video={false}
        audio={false}
        pixelFormat="rgb"
        frameProcessor={fpReady ? frameProcessor : undefined}
        onError={(e) => {
          console.warn("[PoseVision]", e?.message || e);
        }}
      />

      {showSkeleton ? (
        <PoseSkeletonOverlay
          mirror={false}
          viewId={viewId}
          scale={1}
        />
      ) : null}

      <View style={styles.badge}>
        <Text style={[styles.badgeText, detected && styles.badgeTextOn]}>
          {!mediapipe
            ? "MediaPipe 미탑재"
            : !poseLandmarker
              ? "MediaPipe 플러그인 없음"
              : !fpEnabled
                ? "카메라 준비…"
                : detected
                  ? "인식 중"
                  : "사람 찾는 중…"}
        </Text>
        {diag && !detected ? (
          <Text style={styles.diagText} numberOfLines={2}>
            {diag}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: "#111", justifyContent: "center", overflow: "hidden" },
  msg: { color: COLORS.foreground, textAlign: "center", padding: 16 },
  badge: {
    position: "absolute",
    top: 8,
    left: 8,
    maxWidth: 190,
    backgroundColor: "rgba(10,14,18,0.6)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  badgeText: { color: COLORS.warn, fontSize: 12, fontWeight: "800" },
  badgeTextOn: { color: COLORS.good },
  diagText: { color: COLORS.foreground, fontSize: 11, marginTop: 2, lineHeight: 15 },
});
