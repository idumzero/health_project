import { useEffect } from "react";
import { BackHandler } from "react-native";

/**
 * Android 시스템 뒤로가기(하드웨어/제스처)를 가로챈다.
 * handler가 true를 반환하면 이벤트를 소비하고(앱 종료 안 함),
 * false면 다음 리스너(또는 시스템 기본)로 넘긴다.
 *
 * 구독은 LIFO라서 나중에 마운트된 화면 핸들러가 먼저 실행된다.
 * → 하위 화면이 먼저 처리하고, 없으면 App의 탭 히스토리가 처리한다.
 *
 * @param {() => boolean} handler
 * @param {boolean} [enabled=true]
 */
export function useAndroidBack(handler, enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      try {
        return !!handler();
      } catch {
        return false;
      }
    });
    return () => sub.remove();
  }, [handler, enabled]);
}
