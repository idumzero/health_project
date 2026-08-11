import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { COLORS } from "../theme";
import { hasVisibilityInfo } from "./mediapipeLandmarks";
import { mapFrameNormToCoverView } from "./previewCoords";
import { subscribePoseFrames } from "./poseBus";

/** joints id 연결 (mapMediaPipeToAppJoints 결과용, 0~100%) */
const JOINT_CONNECTIONS_FRONT = [
  ["lShoulder", "rShoulder"],
  ["lShoulder", "lElbow"],
  ["lElbow", "lWrist"],
  ["rShoulder", "rElbow"],
  ["rElbow", "rWrist"],
  ["lShoulder", "lHip"],
  ["rShoulder", "rHip"],
  ["lHip", "rHip"],
  ["lHip", "lKnee"],
  ["lKnee", "lAnkle"],
  ["rHip", "rKnee"],
  ["rKnee", "rAnkle"],
];

const JOINT_CONNECTIONS_SIDE = [
  ["head", "neck"],
  ["neck", "shoulder"],
  ["shoulder", "elbow"],
  ["elbow", "wrist"],
  ["shoulder", "hip"],
  ["hip", "knee"],
  ["knee", "ankle"],
];

/** MediaPipe 원본 인덱스 — 표시는 이걸 우선 */
const LANDMARK_CONNECTIONS_ALL = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
];
const LANDMARK_SIDE_LEFT = [
  [0, 11],
  [11, 13],
  [13, 15],
  [11, 23],
  [23, 25],
  [25, 27],
];
const LANDMARK_SIDE_RIGHT = [
  [0, 12],
  [12, 14],
  [14, 16],
  [12, 24],
  [24, 26],
  [26, 28],
];
const LANDMARK_DOTS_ALL = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
const LANDMARK_DOTS_LEFT = [0, 11, 13, 15, 23, 25, 27];
const LANDMARK_DOTS_RIGHT = [0, 12, 14, 16, 24, 26, 28];

const MIN_VISIBILITY = 0.15;
const STALE_MS = 1200;
const LINE_THICKNESS = 4;
const OUTLINE_THICKNESS = LINE_THICKNESS + 4;

function usableLandmark(p, useVis) {
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return false;
  if (!useVis) return true;
  return (p.visibility ?? 1) >= MIN_VISIBILITY;
}

function dist(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function shouldKeepSegment(a, b, torsoLen) {
  const len = dist(a, b);
  if (len < 1) return false;
  if (torsoLen > 24 && len > torsoLen * 4.5) return false;
  return true;
}

/**
 * poseBus 프레임을 카메라 위에 선/점으로 그린다.
 * 정면/후면: MediaPipe 원본 landmarks를 그대로 그림.
 * cover/추가 회전 없음 — 0~1을 화면 픽셀로만 변환.
 */
export default function PoseSkeletonOverlay({
  mirror = false,
  color = COLORS.primary,
  viewId = "front",
  scale = 1,
}) {
  const [joints, setJoints] = useState(null);
  const [landmarks, setLandmarks] = useState(null);
  const [side, setSide] = useState(null);
  const [frameSize, setFrameSize] = useState({ w: 0, h: 0 });
  const [size, setSize] = useState({ w: 0, h: 0 });
  const staleTimer = useRef(null);
  const sidePrefRef = useRef(null);

  useEffect(() => {
    if (viewId !== "side") return;
    sidePrefRef.current = null;
  }, [viewId]);

  useEffect(() => {
    const unsub = subscribePoseFrames((frame) => {
      if (!frame) return;
      setJoints(frame.joints?.length ? frame.joints : null);
      setLandmarks(frame.landmarks?.length ? frame.landmarks : null);
      setSide(frame.side || null);
      const fw = Number(frame.frameWidth) || 0;
      const fh = Number(frame.frameHeight) || 0;
      if (fw > 0 && fh > 0) setFrameSize({ w: fw, h: fh });
      if (staleTimer.current) clearTimeout(staleTimer.current);
      staleTimer.current = setTimeout(() => {
        setJoints(null);
        setLandmarks(null);
      }, STALE_MS);
    });
    return () => {
      unsub();
      if (staleTimer.current) clearTimeout(staleTimer.current);
    };
  }, []);

  if ((!joints?.length && !landmarks?.length) || !size.w || !size.h) {
    return (
      <View
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          setSize({ w: width, h: height });
        }}
      />
    );
  }

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const toPxFrom01 = (p) => {
    let x = clamp01(p.x);
    let y = clamp01(p.y);
    // 이미 display 공간. cover 미리보기만 보정.
    if (frameSize.w > 0 && frameSize.h > 0) {
      const mapped = mapFrameNormToCoverView(x, y, frameSize.w, frameSize.h, size.w, size.h);
      x = clamp01(mapped.x);
      y = clamp01(mapped.y);
    }
    const baseX = (mirror ? 1 - x : x) * size.w;
    const baseY = y * size.h;
    return {
      x: size.w / 2 + (baseX - size.w / 2) * scale,
      y: size.h / 2 + (baseY - size.h / 2) * scale,
    };
  };
  const toPxFrom100 = (j) => toPxFrom01({ x: j.x / 100, y: j.y / 100 });

  const segments = [];
  const dotPts = [];

  if (landmarks?.length) {
    const useVis = hasVisibilityInfo(landmarks);
    const lm = landmarks;

    let connections = LANDMARK_CONNECTIONS_ALL;
    let dotsToDraw = LANDMARK_DOTS_ALL;

    if (viewId === "side") {
      const leftScore = [11, 13, 15, 23, 25, 27].reduce((sum, i) => {
        const p = lm[i];
        if (!usableLandmark(p, useVis)) return sum;
        return sum + (useVis ? Math.max(0, Math.min(1, p.visibility ?? 0)) : 1);
      }, 0);
      const rightScore = [12, 14, 16, 24, 26, 28].reduce((sum, i) => {
        const p = lm[i];
        if (!usableLandmark(p, useVis)) return sum;
        return sum + (useVis ? Math.max(0, Math.min(1, p.visibility ?? 0)) : 1);
      }, 0);
      let sideRight = side === "right" || (side !== "left" && rightScore >= leftScore);
      if (sidePrefRef.current === "left" && rightScore - leftScore < 0.45) sideRight = false;
      if (sidePrefRef.current === "right" && leftScore - rightScore < 0.45) sideRight = true;
      sidePrefRef.current = sideRight ? "right" : "left";
      connections = sideRight ? LANDMARK_SIDE_RIGHT : LANDMARK_SIDE_LEFT;
      dotsToDraw = sideRight ? LANDMARK_DOTS_RIGHT : LANDMARK_DOTS_LEFT;
    }

    const s11 = lm[11] && usableLandmark(lm[11], useVis) ? toPxFrom01(lm[11]) : null;
    const s23 = lm[23] && usableLandmark(lm[23], useVis) ? toPxFrom01(lm[23]) : null;
    const torsoLen = s11 && s23 ? dist(s11, s23) : 40;

    for (const [ai, bi] of connections) {
      const pa = lm[ai];
      const pb = lm[bi];
      if (!usableLandmark(pa, useVis) || !usableLandmark(pb, useVis)) continue;
      const sa = toPxFrom01(pa);
      const sb = toPxFrom01(pb);
      if (!shouldKeepSegment(sa, sb, torsoLen)) continue;
      segments.push({ a: sa, b: sb, key: `lm-${ai}-${bi}` });
    }
    for (const i of dotsToDraw) {
      const p = lm[i];
      if (!usableLandmark(p, useVis)) continue;
      dotPts.push(toPxFrom01(p));
    }
  } else if (joints?.length) {
    const byId = Object.fromEntries(joints.map((j) => [j.id, j]));
    const connections = viewId === "side" ? JOINT_CONNECTIONS_SIDE : JOINT_CONNECTIONS_FRONT;
    const shoulder =
      viewId === "side"
        ? byId.shoulder
        : byId.lShoulder && byId.rShoulder
          ? {
              x: (byId.lShoulder.x + byId.rShoulder.x) / 2,
              y: (byId.lShoulder.y + byId.rShoulder.y) / 2,
            }
          : byId.lShoulder || byId.rShoulder;
    const hip =
      viewId === "side"
        ? byId.hip
        : byId.lHip && byId.rHip
          ? { x: (byId.lHip.x + byId.rHip.x) / 2, y: (byId.lHip.y + byId.rHip.y) / 2 }
          : byId.lHip || byId.rHip;
    const torsoLen =
      shoulder && hip ? dist(toPxFrom100(shoulder), toPxFrom100(hip)) : 40;

    for (const [aId, bId] of connections) {
      const a = byId[aId];
      const b = byId[bId];
      if (!a || !b) continue;
      const sa = toPxFrom100(a);
      const sb = toPxFrom100(b);
      if (!shouldKeepSegment(sa, sb, torsoLen)) continue;
      segments.push({ a: sa, b: sb, key: `${aId}-${bId}` });
    }
    for (const j of joints) {
      if (viewId === "side") {
        if (!["head", "neck", "shoulder", "elbow", "wrist", "hip", "knee", "ankle"].includes(j.id)) {
          continue;
        }
      }
      dotPts.push(toPxFrom100(j));
    }
  }

  const outlines = [];
  const lines = [];
  for (const seg of segments) {
    const dx = seg.b.x - seg.a.x;
    const dy = seg.b.y - seg.a.y;
    const length = Math.sqrt(dx * dx + dy * dy);
    if (length < 1) continue;
    const angle = Math.atan2(dy, dx);
    const midX = (seg.a.x + seg.b.x) / 2;
    const midY = (seg.a.y + seg.b.y) / 2;
    outlines.push(
      <View
        key={`co-${seg.key}`}
        style={{
          position: "absolute",
          left: midX - length / 2,
          top: midY - OUTLINE_THICKNESS / 2,
          width: length,
          height: OUTLINE_THICKNESS,
          borderRadius: OUTLINE_THICKNESS / 2,
          backgroundColor: "rgba(8,12,16,0.55)",
          transform: [{ rotate: `${angle}rad` }],
        }}
      />,
    );
    lines.push(
      <View
        key={`c-${seg.key}`}
        style={{
          position: "absolute",
          left: midX - length / 2,
          top: midY - LINE_THICKNESS / 2,
          width: length,
          height: LINE_THICKNESS,
          borderRadius: LINE_THICKNESS / 2,
          backgroundColor: color,
          transform: [{ rotate: `${angle}rad` }],
        }}
      />,
    );
  }

  const dots = dotPts.map((c, i) => (
    <View
      key={`d-${i}`}
      style={{
        position: "absolute",
        left: c.x - 4,
        top: c.y - 4,
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: "#fff",
        borderWidth: 1.5,
        borderColor: color,
      }}
    />
  ));

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (width !== size.w || height !== size.h) setSize({ w: width, h: height });
      }}
    >
      {outlines}
      {lines}
      {dots}
    </View>
  );
}
