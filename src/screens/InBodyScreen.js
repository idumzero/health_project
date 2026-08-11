import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useAppStore } from "../context/AppStore";
import { COLORS } from "../theme";

export default function InBodyScreen() {
  const { inbody, bodyAnalysis } = useAppStore();

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.title}>인바디</Text>
      <Text style={styles.sub}>체성분 프로필 · 체형분석과 함께 확인</Text>

      <View style={styles.grid}>
        <Metric label="골격근량" value={`${inbody.skeletalMuscleKg}`} unit="kg" />
        <Metric label="체지방률" value={`${inbody.bodyFatPct}`} unit="%" warn />
        <Metric label="BMI" value={`${inbody.bmi}`} />
        <Metric label="FFMI" value={`${inbody.ffmi}`} />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>연동 상태</Text>
        <Text style={styles.line}>● InBody 데이터 동기화됨</Text>
        <Text style={styles.muted}>최근 동기화: {inbody.syncedAt}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>체형분석 연동</Text>
        {bodyAnalysis ? (
          <>
            <Text style={styles.line}>거북목 {bodyAnalysis.turtleNeckDeg ?? "-"}°</Text>
            <Text style={styles.line}>라운드숄더 {bodyAnalysis.roundShoulderDeg ?? "-"}°</Text>
            <Text style={styles.warn}>{(bodyAnalysis.notes || []).join(" · ")}</Text>
          </>
        ) : (
          <Text style={styles.muted}>아직 체형분석 결과가 없습니다. 체형분석 탭에서 촬영하세요.</Text>
        )}
      </View>
    </ScrollView>
  );
}

function Metric({ label, value, unit, warn }) {
  return (
    <View style={[styles.metric, warn && styles.metricWarn]}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, warn && styles.warn]}>
        {value}
        {unit ? <Text style={styles.unit}> {unit}</Text> : null}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  title: { color: COLORS.foreground, fontSize: 26, fontWeight: "800" },
  sub: { color: COLORS.muted, fontSize: 15 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  metric: {
    width: "48%",
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  metricWarn: { borderColor: "rgba(245,196,81,0.35)" },
  metricLabel: { color: COLORS.muted, fontSize: 15 },
  metricValue: { color: COLORS.foreground, fontSize: 26, fontWeight: "800", marginTop: 4 },
  unit: { color: COLORS.muted, fontSize: 15, fontWeight: "500" },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  cardTitle: { color: COLORS.foreground, fontSize: 17, fontWeight: "700" },
  line: { color: COLORS.foreground, fontSize: 16 },
  muted: { color: COLORS.muted, fontSize: 15, lineHeight: 23 },
  warn: { color: COLORS.warn },
});
