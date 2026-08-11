import { useCallback, useMemo, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { EXERCISE_CATEGORIES, searchExercises } from "../data/exercises";
import { attachExerciseMedia } from "../data/exerciseMedia";
import { useAndroidBack } from "../hooks/useAndroidBack";
import ExerciseDemoPlayer from "./ExerciseDemoPlayer";
import { COLORS } from "../theme";

export default function ExerciseScreen() {
  const [categoryId, setCategoryId] = useState(EXERCISE_CATEGORIES[0].id);
  const [selected, setSelected] = useState(null);
  const [query, setQuery] = useState("");

  const category = EXERCISE_CATEGORIES.find((c) => c.id === categoryId);
  const exerciseList = useMemo(
    () => searchExercises(query, query.trim() ? "all" : categoryId),
    [query, categoryId],
  );

  useAndroidBack(
    useCallback(() => {
      if (!selected) return false;
      setSelected(null);
      return true;
    }, [selected]),
  );

  if (selected) {
    const exercise = attachExerciseMedia(selected);
    return (
      <ScrollView style={styles.root} contentContainerStyle={styles.content}>
        <TouchableOpacity onPress={() => setSelected(null)} style={styles.backBtn}>
          <Text style={styles.backText}>← 목록으로</Text>
        </TouchableOpacity>

        <Text style={styles.title}>{exercise.name}</Text>
        <Text style={styles.sub}>{exercise.category || category?.name}</Text>

        <ExerciseDemoPlayer exercise={exercise} />

        <View style={styles.card}>
          <Text style={styles.cardTitle}>타겟 부위 세부화</Text>
          <View style={styles.chipRow}>
            {exercise.targets.map((t) => (
              <View key={t} style={styles.chip}>
                <Text style={styles.chipText}>{t}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>운동 방법</Text>
          <Text style={styles.body}>{exercise.method}</Text>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>운동</Text>
      <Text style={styles.sub}>이름·부위로 검색하거나 분류를 고르세요.</Text>

      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={COLORS.muted} />
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder="운동 검색"
          placeholderTextColor={COLORS.muted}
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
        {query.length > 0 ? (
          <TouchableOpacity onPress={() => setQuery("")} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={COLORS.muted} />
          </TouchableOpacity>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabs}
        keyboardShouldPersistTaps="handled"
      >
        {EXERCISE_CATEGORIES.map((c) => (
          <TouchableOpacity
            key={c.id}
            style={[styles.tab, categoryId === c.id && styles.tabActive]}
            onPress={() => setCategoryId(c.id)}
          >
            <Text style={[styles.tabText, categoryId === c.id && styles.tabTextActive]}>
              {c.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {query.trim() ? (
        <Text style={styles.resultHint}>검색 결과 {exerciseList.length}개</Text>
      ) : null}

      <View style={styles.list}>
        {exerciseList.length > 0 ? (
          exerciseList.map((ex) => (
            <TouchableOpacity
              key={ex.id}
              style={styles.item}
              onPress={() => setSelected({ ...ex, category: ex.category || category?.name })}
            >
              <Text style={styles.itemTitle}>{ex.name}</Text>
              <Text style={styles.itemSub}>
                {ex.category ? `${ex.category} · ` : ""}
                {ex.targets.join(" · ")}
              </Text>
            </TouchableOpacity>
          ))
        ) : (
          <Text style={styles.emptyText}>
            검색 결과가 없습니다. 다른 이름이나 부위를 시도해보세요.
          </Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 40, gap: 10 },
  title: { color: COLORS.foreground, fontSize: 26, fontWeight: "800" },
  sub: { color: COLORS.muted, fontSize: 15, marginBottom: 4 },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  searchInput: {
    flex: 1,
    color: COLORS.foreground,
    fontSize: 16,
    fontWeight: "600",
    paddingVertical: 10,
  },
  resultHint: { color: COLORS.muted, fontSize: 14, fontWeight: "700" },
  tabs: { gap: 8, paddingVertical: 4 },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabActive: { backgroundColor: "rgba(72,210,220,0.15)", borderColor: COLORS.primary },
  tabText: { color: COLORS.muted, fontSize: 15, fontWeight: "600" },
  tabTextActive: { color: COLORS.primary },
  list: { gap: 8 },
  item: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  itemTitle: { color: COLORS.foreground, fontSize: 18, fontWeight: "700" },
  itemSub: { color: COLORS.muted, fontSize: 15, marginTop: 4 },
  emptyText: { color: COLORS.muted, fontSize: 15, lineHeight: 22, paddingVertical: 8 },
  backBtn: { marginBottom: 4 },
  backText: { color: COLORS.primary, fontSize: 16, fontWeight: "700" },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 10,
  },
  cardTitle: { color: COLORS.foreground, fontSize: 17, fontWeight: "800" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(72,210,220,0.14)",
  },
  chipText: { color: COLORS.primary, fontWeight: "700", fontSize: 13 },
  body: { color: COLORS.muted, fontSize: 15, lineHeight: 22 },
});
