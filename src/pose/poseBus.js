/**
 * Vision Camera / MediaPipe → createPoseTracker 구독자로 프레임 전달
 */
const listeners = new Set();

export function publishPoseFrame(frame) {
  listeners.forEach((cb) => {
    try {
      cb(frame);
    } catch {
      // ignore listener errors
    }
  });
}

export function subscribePoseFrames(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
