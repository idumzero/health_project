import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { COLORS } from "../theme";

/**
 * 가이드 관절 id 사이의 연결. 없는 id는 알아서 건너뛰므로
 * 정면/측면/후면 가이드를 같은 표로 처리할 수 있다.
 */
const CONNECTIONS = [
  ["head", "neck"],
  // 정면 · 후면
  ["neck", "lShoulder"],
  ["neck", "rShoulder"],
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
  // 측면
  ["neck", "shoulder"],
  ["shoulder", "elbow"],
  ["elbow", "wrist"],
  ["shoulder", "hip"],
  ["hip", "knee"],
  ["knee", "ankle"],
];

const LINE = 3;
/** 밝은 배경에서도 선이 묻히지 않도록 뒤에 깔아주는 어두운 테두리 */
const OUTLINE = LINE + 4;
const DOT = 12;

/**
 * 가이드 자세를 카메라 위에 선으로 이어 그린다.
 * 점만 찍으면 잘 보이지 않아, 어두운 외곽선 위에 밝은 선을 겹쳐 대비를 만든다.
 *
 * @param {{ joints: {id:string,x:number,y:number}[], color?: string, mirror?: boolean, scale?: number, opacity?: number }} props
 *   joints의 x·y는 화면 대비 퍼센트(0~100)
 *   mirror: 전면 카메라 미리보기처럼 좌우 반전해서 그릴지
 *   scale: 가이드 스켈레톤 전체 크기(1=기본)
 *   opacity: 가이드 불투명도(0~1)
 */
export default function GuideSkeletonOverlay({
  joints,
  color = COLORS.primary,
  mirror = false,
  scale = 1,
  opacity = 1,
}) {
  const [size, setSize] = useState({ w: 0, h: 0 });

  const onLayout = (e) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.w || height !== size.h) setSize({ w: width, h: height });
  };

  if (!joints?.length || !size.w || !size.h) {
    return <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={onLayout} />;
  }

  const byId = {};
  for (const j of joints) byId[j.id] = j;
  const toPx = (j) => {
    const baseX = ((mirror ? 100 - j.x : j.x) / 100) * size.w;
    const baseY = (j.y / 100) * size.h;
    // 화면 중심 기준으로 축소/확대
    return {
      x: size.w / 2 + (baseX - size.w / 2) * scale,
      y: size.h / 2 + (baseY - size.h / 2) * scale,
    };
  };

  // 외곽선을 전부 먼저 깔고 그 위에 밝은 선을 얹는다
  const outlines = [];
  const lines = [];
  for (const [aId, bId] of CONNECTIONS) {
    const a = byId[aId];
    const b = byId[bId];
    if (!a || !b) continue;
    const s = toPx(a);
    const e = toPx(b);
    const dx = e.x - s.x;
    const dy = e.y - s.y;
    const length = Math.sqrt(dx * dx + dy * dy);
    if (length < 1) continue;
    const rotate = `${Math.atan2(dy, dx)}rad`;
    const midX = (s.x + e.x) / 2;
    const midY = (s.y + e.y) / 2;

    outlines.push(
      <View
        key={`go-${aId}-${bId}`}
        style={{
          position: "absolute",
          left: midX - length / 2,
          top: midY - OUTLINE / 2,
          width: length,
          height: OUTLINE,
          borderRadius: OUTLINE / 2,
          backgroundColor: `rgba(8,12,16,${0.55 * opacity})`,
          transform: [{ rotate }],
        }}
      />,
    );
    lines.push(
      <View
        key={`gl-${aId}-${bId}`}
        style={{
          position: "absolute",
          left: midX - length / 2,
          top: midY - LINE / 2,
          width: length,
          height: LINE,
          borderRadius: LINE / 2,
          backgroundColor: color,
          opacity,
          transform: [{ rotate }],
        }}
      />,
    );
  }

  const dots = joints.map((j) => {
    const c = toPx(j);
    return (
      <View
        key={`gd-${j.id}`}
        style={{
          position: "absolute",
          left: c.x - DOT / 2,
          top: c.y - DOT / 2,
          width: DOT,
          height: DOT,
          borderRadius: DOT / 2,
          borderWidth: 2,
          borderColor: color,
          backgroundColor: `rgba(8,12,16,${0.35 * opacity})`,
          opacity,
        }}
      />
    );
  });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={onLayout}>
      {outlines}
      {lines}
      {dots}
    </View>
  );
}
