import { ScrollView, StyleSheet, Text, View } from "react-native";
import { COLORS } from "../theme";

function Meter({ pct, color }) {
  const w = Math.max(0, Math.min(100, pct));
  return (
    <View style={styles.meterTrack}>
      <View style={[styles.meterFill, { width: `${w}%`, backgroundColor: color }]} />
    </View>
  );
}

function statusColor(status) {
  if (status === "limit") return COLORS.destructive;
  if (status === "caution") return COLORS.warn;
  if (status === "unknown") return COLORS.muted;
  return COLORS.good;
}

export default function PersonalizedPlanPanel({ plan, progress }) {
  if (!plan) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>맞춤 플랜을 만들 수 없습니다</Text>
        <Text style={styles.muted}>인바디·체형분석 데이터를 먼저 입력/측정해 주세요.</Text>
      </View>
    );
  }

  const confColor =
    plan.confidence.level === "high"
      ? COLORS.good
      : plan.confidence.level === "medium"
        ? COLORS.warn
        : COLORS.destructive;

  return (
    <ScrollView contentContainerStyle={styles.root}>
      <View style={styles.hero}>
        <Text style={styles.heroEyebrow}>PERSONAL SAFETY · VOLUME</Text>
        <Text style={styles.heroTitle}>개인 맞춤 안전 가동 · 일일 볼륨</Text>
        <Text style={styles.muted}>
          골격근량 · 부위 불균형 · 거북목/체형 각도를 결합한 공식 산출
        </Text>
        <View style={styles.confRow}>
          <Text style={styles.confLabel}>신뢰도</Text>
          <Text style={[styles.confValue, { color: confColor }]}>
            {plan.confidence.score}% · {plan.confidence.label}
          </Text>
        </View>
        <Meter pct={plan.confidence.score} color={confColor} />
        {plan.confidence.missing?.length ? (
          <Text style={styles.missing}>보완: {plan.confidence.missing.join(" · ")}</Text>
        ) : null}
      </View>

      {plan.alerts?.length ? (
        <View style={styles.alertBox}>
          <Text style={styles.alertTitle}>안전 알림</Text>
          {plan.alerts.map((a, i) => (
            <Text key={i} style={styles.alertLine}>
              · {a}
            </Text>
          ))}
        </View>
      ) : null}

      <Text style={styles.section}>입력 요약</Text>
      <View style={styles.grid}>
        <MiniStat label="체중" value={`${plan.inputs.weightKg}kg`} />
        <MiniStat label="골격근" value={`${plan.inputs.skeletalMuscleKg}kg`} />
        <MiniStat label="체지방" value={`${plan.inputs.bodyFatPct}%`} />
        <MiniStat label="FFMI" value={`${plan.inputs.ffmi}`} />
        <MiniStat
          label="거북목"
          value={plan.inputs.turtleNeckDeg != null ? `${plan.inputs.turtleNeckDeg}°` : "-"}
        />
        <MiniStat
          label="라운드숄더"
          value={plan.inputs.roundShoulderDeg != null ? `${plan.inputs.roundShoulderDeg}°` : "-"}
        />
      </View>

      <Text style={styles.section}>부위별 근육 불균형</Text>
      <View style={styles.card}>
        <ImbLine label="상·하체" pct={plan.imbalance.upperLowerPct} />
        <ImbLine label="좌·우" pct={plan.imbalance.leftRightPct} />
        <ImbLine label="푸시·풀" pct={plan.imbalance.pushPullPct} />
        <Text style={styles.muted}>
          수준:{" "}
          {plan.imbalance.level === "high"
            ? "높음"
            : plan.imbalance.level === "moderate"
              ? "보통"
              : "낮음"}
        </Text>
      </View>

      <Text style={styles.section}>개인 맞춤 안전 가동범위</Text>
      {plan.safeRom.map((r) => (
        <View key={r.id} style={styles.romCard}>
          <View style={styles.romHead}>
            <Text style={styles.romJoint}>{r.joint}</Text>
            <Text style={{ color: statusColor(r.status), fontWeight: "800" }}>
              {r.status === "limit"
                ? "제한"
                : r.status === "caution"
                  ? "주의"
                  : r.status === "unknown"
                    ? "측정 필요"
                    : "안전"}
            </Text>
          </View>
          <Text style={styles.romValue}>
            개인 한도 {r.personalSafe}
            {r.unit}
            <Text style={styles.muted}> (일반 {r.baseSafe}{r.unit})</Text>
          </Text>
          <Text style={styles.romNote}>{r.guidance}</Text>
        </View>
      ))}

      <Text style={styles.section}>추천 시작 중량</Text>
      {Object.values(plan.lifts).map((lift) => (
        <View key={lift.id} style={styles.liftCard}>
          <Text style={styles.liftName}>{lift.name}</Text>
          <Text style={styles.liftMain}>
            {lift.workingKg}kg × {lift.reps}회 × {lift.sets}세트
          </Text>
          <Text style={styles.muted}>
            시작 바벨 {lift.startKg}kg · 볼륨 {lift.volumeKg}kg · {lift.rpeHint}
          </Text>
          <Text style={styles.liftCaution}>{lift.caution}</Text>
        </View>
      ))}

      <Text style={styles.section}>오늘 목표 볼륨</Text>
      <View style={styles.card}>
        <Text style={styles.dailyFocus}>{plan.daily.focus}</Text>
        <TargetRow
          label="총 볼륨"
          actual={progress?.volume?.actual}
          target={plan.daily.targetVolumeKg}
          unit="kg"
          pct={progress?.volume?.pct}
        />
        <TargetRow
          label="세트"
          actual={progress?.sets?.actual}
          target={plan.daily.targetSets}
          unit="세트"
          pct={progress?.sets?.pct}
        />
        <TargetRow
          label="칼로리"
          actual={progress?.kcal?.actual}
          target={plan.daily.targetKcal}
          unit="kcal"
          pct={progress?.kcal?.pct}
        />
        <Text style={[styles.muted, { marginTop: 8 }]}>
          예상 운동 시간 약 {plan.daily.estMinutes}분
        </Text>
      </View>

      <Text style={styles.disclaimer}>{plan.disclaimer}</Text>
    </ScrollView>
  );
}

function MiniStat({ label, value }) {
  return (
    <View style={styles.mini}>
      <Text style={styles.miniLabel}>{label}</Text>
      <Text style={styles.miniValue}>{value}</Text>
    </View>
  );
}

function ImbLine({ label, pct }) {
  const color = pct >= 18 ? COLORS.destructive : pct >= 10 ? COLORS.warn : COLORS.good;
  return (
    <View style={{ marginBottom: 10 }}>
      <View style={styles.imbHead}>
        <Text style={styles.imbLabel}>{label}</Text>
        <Text style={{ color, fontWeight: "800" }}>{pct}%</Text>
      </View>
      <Meter pct={Math.min(100, pct * 3)} color={color} />
    </View>
  );
}

function TargetRow({ label, actual, target, unit, pct }) {
  const p = pct ?? 0;
  const color = p >= 100 ? COLORS.good : p >= 60 ? COLORS.warn : COLORS.primary;
  return (
    <View style={{ marginTop: 10 }}>
      <View style={styles.imbHead}>
        <Text style={styles.imbLabel}>{label}</Text>
        <Text style={styles.miniValue}>
          {actual != null ? `${actual}` : "—"} / {target}
          {unit}
          {pct != null ? ` (${pct}%)` : ""}
        </Text>
      </View>
      <Meter pct={Math.min(100, p)} color={color} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { padding: 16, paddingBottom: 40, gap: 10 },
  empty: { padding: 24, gap: 8 },
  emptyTitle: { color: COLORS.foreground, fontWeight: "800", fontSize: 18 },
  hero: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 6,
  },
  heroEyebrow: { color: COLORS.primary, fontWeight: "800", fontSize: 13, letterSpacing: 1 },
  heroTitle: { color: COLORS.foreground, fontWeight: "800", fontSize: 20 },
  muted: { color: COLORS.muted, fontSize: 15, lineHeight: 19 },
  confRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
  confLabel: { color: COLORS.muted, fontWeight: "700" },
  confValue: { fontWeight: "800" },
  missing: { color: COLORS.warn, fontSize: 14, marginTop: 4 },
  meterTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.08)",
    overflow: "hidden",
  },
  meterFill: { height: "100%", borderRadius: 999 },
  alertBox: {
    backgroundColor: "rgba(232,93,93,0.12)",
    borderColor: COLORS.destructive,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  alertTitle: { color: COLORS.destructive, fontWeight: "800", marginBottom: 4 },
  alertLine: { color: COLORS.muted, fontSize: 15, lineHeight: 19 },
  section: {
    color: COLORS.foreground,
    fontWeight: "800",
    fontSize: 16,
    marginTop: 8,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  mini: {
    width: "31%",
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
  },
  miniLabel: { color: COLORS.muted, fontSize: 13 },
  miniValue: { color: COLORS.foreground, fontWeight: "800", fontSize: 15, marginTop: 2 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
  },
  imbHead: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  imbLabel: { color: COLORS.foreground, fontWeight: "700", fontSize: 15 },
  romCard: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 4,
  },
  romHead: { flexDirection: "row", justifyContent: "space-between" },
  romJoint: { color: COLORS.foreground, fontWeight: "800", flex: 1, paddingRight: 8 },
  romValue: { color: COLORS.primary, fontWeight: "700", fontSize: 15 },
  romNote: { color: COLORS.muted, fontSize: 14, lineHeight: 18 },
  liftCard: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 4,
  },
  liftName: { color: COLORS.foreground, fontWeight: "800", fontSize: 15 },
  liftMain: { color: COLORS.primary, fontWeight: "800", fontSize: 17 },
  liftCaution: { color: COLORS.warn, fontSize: 14, lineHeight: 19 },
  dailyFocus: { color: COLORS.foreground, fontWeight: "700", marginBottom: 4 },
  disclaimer: { color: COLORS.muted, fontSize: 13, lineHeight: 17, marginTop: 8 },
});
