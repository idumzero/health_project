import * as Speech from "expo-speech";

let emergencyLoopActive = false;
let emergencyTimer = null;
/** 횟수 카운트 TTS를 다른 멘트가 끊지 않도록 보호하는 시각 */
let countProtectUntil = 0;

function clearEmergencyTimer() {
  if (emergencyTimer) {
    clearInterval(emergencyTimer);
    emergencyTimer = null;
  }
}

export function speak(text, options = {}) {
  // 위급 반복 중에는 다른 TTS로 끊지 않음
  if (emergencyLoopActive) return;
  // 횟수를 세는 중에는 일반 안내(자세 주의 등)로 끊지 않음
  if (!options.force && Date.now() < countProtectUntil) return;
  const { force: _force, ...speechOpts } = options;
  try {
    Speech.stop();
    Speech.speak(text, {
      language: "ko-KR",
      pitch: 1.0,
      rate: options.rate ?? 1.0,
      ...speechOpts,
    });
  } catch {
    // TTS 실패 시 무시
  }
}

/** 위급 알림: "위급상황"을 2초 간격으로 반복 (onDone 의존 없음) */
export function speakEmergencyLoop() {
  emergencyLoopActive = true;
  countProtectUntil = 0;
  clearEmergencyTimer();

  const utter = () => {
    if (!emergencyLoopActive) return;
    try {
      Speech.stop();
      Speech.speak("위급상황", {
        language: "ko-KR",
        pitch: 1.05,
        rate: 0.95,
      });
    } catch {
      // ignore
    }
  };

  utter();
  emergencyTimer = setInterval(utter, 2000);
}

export function stopSpeaking() {
  emergencyLoopActive = false;
  countProtectUntil = 0;
  clearEmergencyTimer();
  try {
    Speech.stop();
  } catch {
    // ignore
  }
}

const KO_NATIVE = [
  "하나",
  "둘",
  "셋",
  "넷",
  "다섯",
  "여섯",
  "일곱",
  "여덟",
  "아홉",
  "열",
];

const KO_SINO = ["", "일", "이", "삼", "사", "오", "육", "칠", "팔", "구"];

/**
 * 횟수 읽기용 한국어.
 * 1~10: 하나·둘… (헬스장 카운트 관례)
 * 11 이상: 십일·십이… / 이십·삼십…
 */
export function koreanRepWord(n) {
  const num = Math.round(Number(n));
  if (!Number.isFinite(num) || num < 1) return String(n);
  if (num <= 10) return KO_NATIVE[num - 1];
  if (num < 20) return `십${KO_SINO[num - 10]}`;
  if (num < 100) {
    const tens = Math.floor(num / 10);
    const ones = num % 10;
    const tensWord = tens === 1 ? "십" : `${KO_SINO[tens]}십`;
    return ones ? `${tensWord}${KO_SINO[ones]}` : tensWord;
  }
  return String(num);
}

/** 목표 횟수 안내 ("목표 십회") */
export function speakTargetReps(n) {
  const num = Math.max(1, Math.round(Number(n)) || 1);
  speak(`목표 ${koreanRepWord(num)}회`, { rate: 1.0 });
}

/** 반복 횟수를 소리 내어 센다 (하나, 둘, … 설정 횟수까지) */
export function speakRepCount(n) {
  if (emergencyLoopActive) return;
  const text = koreanRepWord(n);
  countProtectUntil = Date.now() + 850;
  try {
    Speech.stop();
    Speech.speak(text, {
      language: "ko-KR",
      pitch: 1.05,
      rate: 1.08,
    });
  } catch {
    // ignore
  }
}
