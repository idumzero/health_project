/**
 * 운동별 인앱 미디어 매핑
 * - demoFrames / demoImage는 해당 운동에만 연결
 */
export const EXERCISE_MEDIA = {
  "bench-press": {
    demoImage: require("../../assets/exercises/bench-press-1.png"),
    demoFrames: [
      require("../../assets/exercises/bench-press-1.png"),
      require("../../assets/exercises/bench-press-2.png"),
      require("../../assets/exercises/bench-press-3.png"),
    ],
    demoDurationMs: 6000,
  },
};

export function attachExerciseMedia(exercise) {
  const media = EXERCISE_MEDIA[exercise.id] || {};
  return {
    ...exercise,
    demoImage: media.demoImage || null,
    demoFrames: media.demoFrames || null,
    demoDurationMs: media.demoDurationMs || 6000,
    videoFile: media.videoFile || null,
  };
}
