export { buildDetailedAnalysis, estimatePostureMetrics } from "../pose/postureEstimate";

export const SCAN_VIEWS = [
  {
    id: "front",
    name: "정면",
    guide: "정면을 보고 무릎까지 보이게 서 주세요 (가까이 찍어도 됩니다)",
    joints: [
      { id: "head", x: 50, y: 8 },
      { id: "neck", x: 50, y: 16 },
      { id: "lShoulder", x: 32, y: 24 },
      { id: "rShoulder", x: 68, y: 24 },
      { id: "lHip", x: 40, y: 50 },
      { id: "rHip", x: 60, y: 50 },
      { id: "lKnee", x: 40, y: 82 },
      { id: "rKnee", x: 60, y: 82 },
    ],
  },
  {
    id: "side",
    name: "측면",
    guide: "옆모습 · 머리~무릎까지 · 좌/우 아무 쪽",
    joints: [
      { id: "head", x: 58, y: 10 },
      { id: "neck", x: 52, y: 20 },
      { id: "shoulder", x: 48, y: 28 },
      { id: "hip", x: 50, y: 52 },
      { id: "knee", x: 52, y: 82 },
    ],
  },
  {
    id: "back",
    name: "후면",
    guide: "등을 보이게 · 어깨~무릎까지 나오게 서 주세요",
    joints: [
      { id: "head", x: 50, y: 8 },
      { id: "neck", x: 50, y: 16 },
      { id: "lShoulder", x: 32, y: 24 },
      { id: "rShoulder", x: 68, y: 24 },
      { id: "lHip", x: 40, y: 50 },
      { id: "rHip", x: 60, y: 50 },
      { id: "lKnee", x: 40, y: 82 },
      { id: "rKnee", x: 60, y: 82 },
    ],
  },
];

export const REGION_LABELS = {
  cervical: "경추 · 목",
  shoulder: "어깨",
  thoracic: "흉추 · 등",
  pelvis: "골반",
  knee: "무릎 · 하지",
};

export function severityColor(severity, colors) {
  if (severity === "risk") return colors.destructive;
  if (severity === "caution") return colors.warn;
  return colors.good;
}

export function severityLabel(severity) {
  if (severity === "risk") return "위험";
  if (severity === "caution") return "주의";
  return "정상";
}
