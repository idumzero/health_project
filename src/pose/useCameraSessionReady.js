import { useEffect, useState } from "react";
import { AppState, InteractionManager } from "react-native";

/**
 * 권한 다이얼로그에서 복귀 직후 카메라를 바로 열면 Android에서 ANR/강제종료가 납니다.
 * 앱이 active로 돌아온 뒤 짧게 기다린 다음에만 true.
 */
export function useCameraSessionReady(granted) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!granted) {
      setReady(false);
      return undefined;
    }

    let cancelled = false;
    let timer = null;
    let interaction = null;

    const clearArm = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (interaction?.cancel) {
        interaction.cancel();
        interaction = null;
      }
    };

    const arm = () => {
      if (cancelled) return;
      setReady(false);
      clearArm();
      interaction = InteractionManager.runAfterInteractions(() => {
        timer = setTimeout(() => {
          if (!cancelled) setReady(true);
        }, 450);
      });
    };

    if (AppState.currentState === "active") arm();

    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") arm();
      else setReady(false);
    });

    return () => {
      cancelled = true;
      sub.remove();
      clearArm();
    };
  }, [granted]);

  return ready;
}
