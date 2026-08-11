# MediaPipe 실측 연동 방법

## 한 줄 요약
**Expo Go로는 안 됩니다.**  
아래 순서대로 **EAS APK를 빌드·설치**하면, 카메라에 비친 몸을 MediaPipe가 읽습니다.

---

## 1단계 — 이미 프로젝트에 넣어 둔 것
- `expo-vision-camera-v4-mediapipe` (Pose 옵션 ON)
- `react-native-vision-camera` + `react-native-nitro-modules` + worklets
- 모델 파일: `assets/pose_landmarker_lite.task`, `assets/hand_landmarker.task`
- Expo Go: `PoseNativeCamera.js` 스텁 + Mock (Metro가 vision-camera를  bundling하지 않음)
- EAS용 실측 코드: `PoseNativeCamera.eas.js`

### EAS 빌드 직전에 한 번만
1. `PoseNativeCamera.eas.js` 내용을 `PoseNativeCamera.js`에 덮어쓰기
2. `src/pose/poseAvailability.js`에서 `isVisionCameraAvailable` / `isMediaPipeNativeAvailable`을 `return !isExpoGo();`로 변경
3. 그다음 `eas build`

---

## 2단계 — APK 빌드 (필수)

터미널에서 프로젝트 폴더로 이동 후:

```bash
cd "C:\Users\fksfk\OneDrive\바탕 화면\health"
eas login
eas build -p android --profile preview
```

- 처음이면 Expo 계정 로그인 / 키스토어 생성 질문에 **Y**로 진행
- 빌드가 끝나면 링크에서 **APK 다운로드**
- 안드로이드 폰에 설치

---

## 3단계 — 폰에서 확인

1. 설치한 **핏가드** 앱 실행 (Expo Go 아님)
2. **체형분석** 탭
3. 배지에 `MediaPipe Pose 실측`이 보이면 성공
4. 정면/측면/후면 선택 → 측정 시작 → 가이드에 맞추고 **10초** 유지

---

## 동작 원리 (자동 인식)

```
카메라 화면
  → Vision Camera 프레임
  → MediaPipe Pose (온디바이스 AI)
  → 33개 관절 좌표
  → 앱 가이드와 비교(정렬 %)
  → 10초 유지 시 해당 면 저장
```

별도 서버 업로드 없이 **폰 안에서** 인식합니다.

---

## Expo Go vs APK

| | Expo Go | EAS APK |
|--|---------|---------|
| 설치 | QR 스캔 | APK 파일 |
| 추적 | Mock(가짜) | MediaPipe 실측 |
| 용도 | UI 확인 | 실제 체형 측정 |

---

## 문제 해결
- 배지가 여전히 Mock → Expo Go로 연 것. APK로 다시 설치
- 빌드 실패 → `npx expo prebuild --platform android --clean` 후 다시 `eas build`
- 모델 없음 오류 → `assets/pose_landmarker_lite.task`, `assets/hand_landmarker.task` 존재 확인

---

## 다음 명령만 기억하면 됨
```bash
eas build -p android --profile preview
```
