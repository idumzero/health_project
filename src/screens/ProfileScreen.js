import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useAppStore } from "../context/AppStore";
import { COLORS } from "../theme";

export default function ProfileScreen() {
  const { profile, setProfile, bodyAnalysis, inbody } = useAppStore();

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.title}>내 정보</Text>
      <Text style={styles.sub}>나이 · 체형 정보를 확인하고 수정할 수 있습니다</Text>

      <View style={styles.card}>
        <Text style={styles.label}>이름</Text>
        <TextInput
          style={styles.input}
          value={profile.name}
          onChangeText={(name) => setProfile({ ...profile, name })}
          placeholderTextColor={COLORS.muted}
        />

        <Text style={styles.label}>나이</Text>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
          value={String(profile.age)}
          onChangeText={(v) => setProfile({ ...profile, age: Number(v) || 0 })}
          placeholderTextColor={COLORS.muted}
        />

        <Text style={styles.label}>키 (cm)</Text>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
          value={String(profile.heightCm)}
          onChangeText={(v) => setProfile({ ...profile, heightCm: Number(v) || 0 })}
          placeholderTextColor={COLORS.muted}
        />

        <Text style={styles.label}>체중 (kg)</Text>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
          value={String(profile.weightKg)}
          onChangeText={(v) => setProfile({ ...profile, weightKg: Number(v) || 0 })}
          placeholderTextColor={COLORS.muted}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>체형 요약</Text>
        <Text style={styles.line}>{profile.bodyType}</Text>
        {bodyAnalysis ? (
          <>
            <Text style={styles.line}>거북목 {bodyAnalysis.turtleNeckDeg ?? "-"}°</Text>
            <Text style={styles.line}>라운드숄더 {bodyAnalysis.roundShoulderDeg ?? "-"}°</Text>
          </>
        ) : (
          <Text style={styles.muted}>체형분석 후 상세 각도가 표시됩니다.</Text>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>인바디 요약</Text>
        <Text style={styles.line}>골격근 {inbody.skeletalMuscleKg}kg</Text>
        <Text style={styles.line}>체지방률 {inbody.bodyFatPct}%</Text>
        <Text style={styles.line}>BMI {inbody.bmi}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  title: { color: COLORS.foreground, fontSize: 26, fontWeight: "800" },
  sub: { color: COLORS.muted, fontSize: 15 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  cardTitle: { color: COLORS.foreground, fontSize: 17, fontWeight: "700", marginBottom: 4 },
  label: { color: COLORS.muted, fontSize: 15, marginTop: 6 },
  input: {
    backgroundColor: "#0f141a",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    color: COLORS.foreground,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  line: { color: COLORS.foreground, fontSize: 16 },
  muted: { color: COLORS.muted, fontSize: 15 },
});
