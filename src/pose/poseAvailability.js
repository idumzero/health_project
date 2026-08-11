import Constants from "expo-constants";

/** Expo Go에서는 네이티브 Vision Camera / MediaPipe 사용 불가 */
export function isExpoGo() {
  return Constants.appOwnership === "expo";
}

let _visionOk = null;
let _mediapipeOk = null;

function canRequireVisionCamera() {
  if (_visionOk != null) return _visionOk;
  if (isExpoGo()) {
    _visionOk = false;
    return false;
  }
  try {
    // eslint-disable-next-line global-require
    require("react-native-vision-camera");
    _visionOk = true;
  } catch {
    _visionOk = false;
  }
  return _visionOk;
}

/** APK / Dev Client 에서 Vision Camera 모듈이 로드되면 true */
export function isVisionCameraAvailable() {
  return canRequireVisionCamera();
}

/** MediaPipe 프레임 프로세서 플러그인이 빌드에 포함된 APK에서 true */
export function isMediaPipeNativeAvailable() {
  if (_mediapipeOk != null) return _mediapipeOk;
  if (!isVisionCameraAvailable()) {
    _mediapipeOk = false;
    return false;
  }
  // 네이티브 플러그인 존재 여부는 런타임에 확인 불가 → APK에서는 Vision과 함께 켠다
  _mediapipeOk = !isExpoGo();
  return _mediapipeOk;
}

export function getPoseRuntimeMode() {
  if (isExpoGo()) return "mock";
  if (isMediaPipeNativeAvailable()) return "mediapipe";
  if (isVisionCameraAvailable()) return "vision-camera";
  return "mock";
}
