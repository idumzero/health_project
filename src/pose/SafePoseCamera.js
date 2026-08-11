import { Component, useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { COLORS } from "../theme";
import { isVisionCameraAvailable } from "./poseAvailability";
import { useCameraSessionReady } from "./useCameraSessionReady";

function ErrorPanel({ style, message }) {
  return (
    <View style={[styles.fill, style]}>
      <Text style={styles.errTitle}>MediaPipe 초기화 실패</Text>
      <Text style={styles.errMsg}>{message || "네이티브 카메라 모듈을 시작하지 못했습니다."}</Text>
      <Text style={styles.errHint}>앱을 완전히 종료 후 다시 실행해 주세요.</Text>
    </View>
  );
}

class CameraErrorBoundary extends Component {
  state = { failed: false, message: "" };

  static getDerivedStateFromError(err) {
    return { failed: true, message: err?.message || "" };
  }

  componentDidCatch(err) {
    console.warn("[SafePoseCamera]", err?.message || err);
  }

  render() {
    if (this.state.failed) {
      return <ErrorPanel style={this.props.style} message={this.state.message} />;
    }
    return this.props.children;
  }
}

function VisionLazy(props) {
  const [Impl, setImpl] = useState(null);
  const [fatalMessage, setFatalMessage] = useState("");

  useEffect(() => {
    let alive = true;
    try {
      // eslint-disable-next-line global-require
      const mod = require("./PoseNativeCamera.vision");
      if (alive) setImpl(() => mod.default);
    } catch (e) {
      console.warn("[SafePoseCamera] load", e?.message || e);
      if (alive) setFatalMessage(e?.message || "PoseNativeCamera.vision 로드 실패");
    }
    return () => {
      alive = false;
    };
  }, []);

  if (fatalMessage) {
    return <ErrorPanel style={props.style} message={fatalMessage} />;
  }

  if (!Impl) {
    return (
      <View style={[styles.fill, props.style]}>
        <ActivityIndicator color={COLORS.primary} />
        <Text style={styles.msg}>MediaPipe 카메라 로드…</Text>
      </View>
    );
  }

  return <Impl {...props} />;
}

/**
 * APK: Vision Camera + MediaPipe만 사용 (관절값 필수 모드).
 * Expo Go: 네이티브 모듈 없음 안내.
 */
export default function SafePoseCamera(props) {
  const wantNative = isVisionCameraAvailable();
  const sessionReady = useCameraSessionReady(!!props.active);

  if (!props.active) {
    return <View style={[styles.fill, props.style, { backgroundColor: "#111" }]} />;
  }

  if (!sessionReady) {
    return (
      <View style={[styles.fill, props.style]}>
        <ActivityIndicator color={COLORS.primary} />
        <Text style={styles.msg}>카메라 준비 중…</Text>
      </View>
    );
  }

  if (!wantNative) {
    return (
      <ErrorPanel
        style={props.style}
        message={"이 환경에서는 Vision Camera가 로드되지 않아 MediaPipe 실측을 시작할 수 없습니다."}
      />
    );
  }

  return (
    <CameraErrorBoundary style={props.style}>
      <VisionLazy {...props} />
    </CameraErrorBoundary>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: "#111", justifyContent: "center", overflow: "hidden" },
  msg: { color: COLORS.foreground, textAlign: "center", padding: 16, marginTop: 8 },
  errTitle: { color: COLORS.destructive, textAlign: "center", fontWeight: "900", fontSize: 16 },
  errMsg: { color: COLORS.foreground, textAlign: "center", paddingHorizontal: 18, marginTop: 8 },
  errHint: { color: COLORS.muted, textAlign: "center", marginTop: 10, fontSize: 14 },
});
