import { StyleSheet, Text, View } from "react-native";
import { COLORS } from "../theme";

/**
 * Expo Go 안전 스텁 (vision-camera import 없음).
 * EAS/Dev Build 실측: 같은 폴더의 PoseNativeCamera.eas.js 내용을 이 파일로 교체한 뒤
 * poseAvailability에서 isVisionCameraAvailable을 켜세요.
 */
export default function PoseNativeCamera({ style }) {
  return (
    <View style={[styles.fill, style]}>
      <Text style={styles.msg}>네이티브 자세 카메라는 EAS APK에서 사용합니다</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: "#111", justifyContent: "center", overflow: "hidden" },
  msg: { color: COLORS.foreground, textAlign: "center", padding: 16, fontSize: 15 },
});
