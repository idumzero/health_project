/**
 * 운동별 권장 카메라 위치 가이드
 */
export const CAMERA_GUIDES = {
  "bench-press": {
    position: "측면 (머리~발 전체가 보이게)",
    facing: "front",
    detail: "셀카(전면)로 벤치 옆모습이 나오게 촬영하세요. 바벨이 가슴에 닿는 깊이와 팔 펴짐이 보여야 합니다.",
    coach: true,
  },
  "dumbbell-fly": {
    position: "측면",
    facing: "front",
    detail: "덤벨이 벌어지고 모이는 궤적이 보이게 옆에서 촬영하세요.",
  },
  "push-up": {
    position: "측면",
    facing: "front",
    detail: "몸 일직선·팔꿈치 각도가 보이게 옆에서 촬영하세요.",
  },
  "chest-press": {
    position: "측면 또는 대각 전면",
    facing: "front",
    detail: "팔 밀기 궤적이 보이게 옆·대각에서 촬영하세요.",
  },
  "lat-pulldown": {
    position: "후면 또는 측면",
    facing: "front",
    detail: "등이 펴지고 팔꿈치가 내려오는 모습이 보이게 셀카로 촬영하세요.",
  },
  "seated-row": {
    position: "측면",
    facing: "front",
    detail: "당기는 팔꿈치와 등 수축이 보이게 옆에서 촬영하세요.",
  },
  "pull-up": {
    position: "후면 또는 측면",
    facing: "front",
    detail: "턱걸이 궤적과 어깨 움직임이 보이게 셀카로 촬영하세요.",
  },
  "deadlift": {
    position: "측면",
    facing: "front",
    detail: "힙힌지·허리 중립이 보이게 옆에서 전신이 나오게 촬영하세요.",
  },
  squat: {
    position: "측면",
    facing: "front",
    detail: "무릎·엉덩이 깊이가 보이게 옆에서 전신이 나오게 촬영하세요.",
  },
  "leg-press": {
    position: "측면",
    facing: "front",
    detail: "무릎 굽힘 각도가 보이게 옆에서 촬영하세요.",
  },
  "leg-curl": {
    position: "측면",
    facing: "front",
    detail: "햄스트링 컬 동작이 보이게 옆에서 촬영하세요.",
  },
  "shoulder-press": {
    position: "전면 또는 측면",
    facing: "front",
    detail: "머리 위로 미는 궤적이 보이게 촬영하세요.",
  },
  "lateral-raise": {
    position: "전면",
    facing: "front",
    detail: "양팔이 어깨 높이까지 올라가는지 정면에서 촬영하세요.",
  },
  "front-raise": {
    position: "측면",
    facing: "front",
    detail: "앞으로 들어올리는 궤적이 보이게 옆에서 촬영하세요.",
  },
  "face-pull": {
    position: "측면 또는 후면",
    facing: "front",
    detail: "팔꿈치가 바깥으로 벌어지는 모습이 보이게 촬영하세요.",
  },
  "barbell-curl": {
    position: "측면",
    facing: "front",
    detail: "팔꿈치 고정·컬 궤적이 보이게 옆에서 촬영하세요.",
  },
  "dumbbell-curl": {
    position: "측면",
    facing: "front",
    detail: "팔꿈치 고정이 보이게 옆에서 촬영하세요.",
  },
  "hammer-curl": {
    position: "전면 또는 측면",
    facing: "front",
    detail: "중립 그립 컬이 보이게 촬영하세요.",
  },
  "arm-curl-machine": {
    position: "측면",
    facing: "front",
    detail: "머신 컬 궤적이 보이게 옆에서 촬영하세요.",
  },
  "cable-pushdown": {
    position: "측면",
    facing: "front",
    detail: "팔꿈치가 옆구리에 붙은 채 펴지는지 옆에서 촬영하세요.",
  },
  "skull-crusher": {
    position: "측면",
    facing: "front",
    detail: "바가 이마 쪽으로 내려가는 깊이가 보이게 옆에서 촬영하세요.",
  },
  "overhead-extension": {
    position: "측면",
    facing: "front",
    detail: "머리 뒤 다운 궤적이 보이게 옆에서 촬영하세요.",
  },
  "bench-dips": {
    position: "측면",
    facing: "front",
    detail: "팔꿈치 굽힘 깊이가 보이게 옆에서 촬영하세요.",
  },
  crunch: {
    position: "측면",
    facing: "front",
    detail: "상체 말림이 보이게 옆에서 촬영하세요.",
  },
  "leg-raise": {
    position: "측면",
    facing: "front",
    detail: "다리 들어올림이 보이게 옆에서 촬영하세요.",
  },
  plank: {
    position: "측면",
    facing: "front",
    detail: "몸 일직선이 보이게 옆에서 촬영하세요.",
  },
  "russian-twist": {
    position: "전면 대각",
    facing: "front",
    detail: "좌우 회전이 보이게 대각 전면에서 촬영하세요.",
  },
};

export function getCameraGuide(exerciseId) {
  return (
    CAMERA_GUIDES[exerciseId] || {
      position: "전면 또는 측면",
      facing: "front",
      detail: "전신이 프레임에 들어오게 촬영하세요.",
      coach: false,
    }
  );
}
