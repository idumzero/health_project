/**
 * 실시간 포즈 추적 기술 가이드
 *
 * 현재 앱의 expo-camera는 "영상만" 보여 줍니다.
 * 관절을 실시간으로 따라가려면 Pose Estimation AI가 필요합니다.
 *
 * ┌────────────────────┬──────────────────────┬─────────────────────┐
 * │ 방식               │ Expo Go 가능?        │ 정확도/추천         │
 * ├────────────────────┼──────────────────────┼─────────────────────┤
 * │ MediaPipe Pose     │ ❌ Dev Build 필요    │ ★★★★★ 가장 추천    │
 * │ MoveNet (TFJS)     │ △ 가능하나 무거움    │ ★★★★☆              │
 * │ ML Kit Pose        │ ❌ 네이티브 모듈     │ ★★★★☆ Android 특화 │
 * │ 가이드+카운트(현재)│ ✅ Expo Go OK        │ UX 프로토타입용     │
 * └────────────────────┴──────────────────────┴─────────────────────┘
 *
 * 권장 최종 구조 (Android 앱):
 * 1) expo-dev-client (또는 EAS Development Build)
 * 2) react-native-vision-camera + frame processor
 * 3) MediaPipe Pose / TFLite MoveNet
 * 4) 관절 좌표 → 각도 계산 → 정렬 점수 → 3초 홀드 → 저장
 */

export const POSE_TECH_NOTE = {
  needDifferentStack: true,
  recommended: "MediaPipe Pose + Development Build",
  expoGoLimit: "Expo Go만으로는 정확한 실시간 스켈레톤 추적이 어렵습니다.",
};
