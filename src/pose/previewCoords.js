/**
 * Vision Camera 센서 버퍼 좌표(0~1) → 세로 미리보기 화면 좌표(0~1)
 *
 * Android CameraX + VisionCamera 실사용 패턴:
 * - MediaPipe에는 회전을 넣지 않고 raw 버퍼로 검출
 * - 가로 버퍼면 90° CW + Y보정으로 세로 화면 좌표로 변환
 * - 전면 미리보기는 거울이므로 X를 한 번 뒤집음
 *
 * 참고: react-native-mediapipe-pose-plugin (Android) 좌표 가이드
 */

/**
 * @param {{x:number,y:number,z?:number,visibility?:number}} lm
 * @param {{ facing?: 'front'|'back', frameWidth?: number, frameHeight?: number }} opts
 */
export function sensorLandmarkToDisplay(lm, opts = {}) {
  const facing = opts.facing === "back" ? "back" : "front";
  const fw = Number(opts.frameWidth) || 0;
  const fh = Number(opts.frameHeight) || 0;
  const landscape = fw > 0 && fh > 0 ? fw > fh : true;

  let x = lm.x;
  let y = lm.y;

  if (landscape) {
    // 90° CW transpose + Android CameraX vertical compensation
    x = lm.y;
    y = 1 - lm.x;
  }

  // 전면 미리보기(셀카)는 거울 → 오버레이도 같은 쪽으로
  if (facing === "front") {
    x = 1 - x;
  }

  return {
    ...lm,
    x: Math.max(0, Math.min(1, x)),
    y: Math.max(0, Math.min(1, y)),
  };
}

/**
 * @param {Array} landmarks
 * @param {{ facing?: 'front'|'back', frameWidth?: number, frameHeight?: number }} opts
 */
export function sensorLandmarksToDisplay(landmarks, opts = {}) {
  if (!landmarks?.length) return landmarks || [];
  return landmarks.map((lm) => sensorLandmarkToDisplay(lm, opts));
}

/**
 * cover(aspect-fill) 미리보기용 — 표시 좌표를 뷰에 맞게 한 번 더 보정
 */
export function mapFrameNormToCoverView(nx, ny, frameW, frameH, viewW, viewH) {
  if (!(frameW > 0 && frameH > 0 && viewW > 0 && viewH > 0)) {
    return { x: nx, y: ny };
  }
  const scale = Math.max(viewW / frameW, viewH / frameH);
  const displayedW = frameW * scale;
  const displayedH = frameH * scale;
  const offsetX = (displayedW - viewW) / 2;
  const offsetY = (displayedH - viewH) / 2;
  return {
    x: (nx * frameW * scale - offsetX) / viewW,
    y: (ny * frameH * scale - offsetY) / viewH,
  };
}

/**
 * 가로 센서 → 세로 표시 후 cover에 쓸 논리 프레임 크기
 */
export function displayFrameSize(frameWidth, frameHeight) {
  const fw = Number(frameWidth) || 0;
  const fh = Number(frameHeight) || 0;
  if (!(fw > 0 && fh > 0)) return { width: 0, height: 0 };
  if (fw > fh) return { width: fh, height: fw };
  return { width: fw, height: fh };
}
