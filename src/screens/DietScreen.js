import { useCallback, useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAppStore } from "../context/AppStore";
import { todayKey } from "../data/exercises";
import {
  buildAiDietTargets,
  buildAiMealRecommendation,
  sumNutritionLogs,
} from "../data/nutritionMvp";
import { CUISINES, searchFoods } from "../data/foodCatalog";
import { useAndroidBack } from "../hooks/useAndroidBack";
import { COLORS } from "../theme";

function TargetPill({ label, value }) {
  return (
    <View style={styles.targetPill}>
      <Text style={styles.targetLabel}>{label}</Text>
      <Text style={styles.targetValue}>{value}</Text>
    </View>
  );
}

export default function DietScreen() {
  const { profile, inbody, bodyAnalysis, reports, addNutritionLog, removeNutritionLog } =
    useAppStore();

  const [dietMode, setDietMode] = useState("maintain"); // cut | maintain | bulk
  const [cuisineFilter, setCuisineFilter] = useState("all");
  const [foodPickerOpen, setFoodPickerOpen] = useState(false);
  const [foodQuery, setFoodQuery] = useState("");

  const reportKey = todayKey();
  const todayReport = reports?.[reportKey] || {};
  const nutritionLogs = todayReport.nutritionLogs || [];
  const nutritionEaten = useMemo(() => sumNutritionLogs(nutritionLogs), [nutritionLogs]);

  const workoutMinutesToday = useMemo(
    () =>
      Math.min(
        180,
        (todayReport.workouts || []).reduce((sum, w) => sum + (Number(w.sets) || 0) * 2, 0),
      ),
    [todayReport.workouts],
  );

  const dietTargets = useMemo(
    () =>
      buildAiDietTargets({
        profile,
        inbody,
        mode: dietMode,
        workoutMinutes: workoutMinutesToday,
        bodyAnalysis,
      }),
    [profile, inbody, dietMode, workoutMinutesToday, bodyAnalysis],
  );
  const mealPlan = useMemo(() => buildAiMealRecommendation(dietTargets), [dietTargets]);

  const foodList = useMemo(
    () => searchFoods(foodQuery, cuisineFilter),
    [foodQuery, cuisineFilter],
  );

  const closeFoodPicker = useCallback(() => {
    setFoodPickerOpen(false);
    setFoodQuery("");
  }, []);

  const remaining = {
    kcal: dietTargets.kcal - nutritionEaten.kcal,
    protein: dietTargets.protein - nutritionEaten.protein,
    carbs: dietTargets.carbs - nutritionEaten.carbs,
    fat: dietTargets.fat - nutritionEaten.fat,
  };

  useAndroidBack(
    useCallback(() => {
      if (foodPickerOpen) {
        closeFoodPicker();
        return true;
      }
      return false;
    }, [foodPickerOpen, closeFoodPicker]),
  );

  const onPickFood = (food) => {
    addNutritionLog(food);
    closeFoodPicker();
  };

  const selectCuisine = (id) => {
    setCuisineFilter(id);
  };

  const cuisineLabel =
    cuisineFilter === "all"
      ? foodQuery.trim()
        ? "전체"
        : "자주 먹음"
      : CUISINES.find((c) => c.id === cuisineFilter)?.label || "분류";

  return (
    <>
      <ScrollView style={styles.root} contentContainerStyle={styles.content}>
        <Text style={styles.title}>식단</Text>
        <Text style={styles.sub}>
          인바디·프로필·오늘 운동량을 반영해 목표 칼로리와 식단을 추천합니다.
        </Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>목표 설정</Text>
          <View style={styles.modeRow}>
            {[
              { id: "cut", label: "감량" },
              { id: "maintain", label: "유지" },
              { id: "bulk", label: "증량" },
            ].map((m) => (
              <TouchableOpacity
                key={m.id}
                style={[styles.modeChip, dietMode === m.id && styles.modeChipOn]}
                onPress={() => setDietMode(m.id)}
              >
                <Text style={[styles.modeChipText, dietMode === m.id && styles.modeChipTextOn]}>
                  {m.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.targetGrid}>
            <TargetPill label="목표 kcal" value={`${dietTargets.kcal}`} />
            <TargetPill label="단백질" value={`${dietTargets.protein}g`} />
            <TargetPill label="탄수화물" value={`${dietTargets.carbs}g`} />
            <TargetPill label="지방" value={`${dietTargets.fat}g`} />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>오늘 섭취 / 남은량</Text>
          <Text style={styles.nutriStat}>
            {nutritionEaten.kcal}kcal 섭취 · 남은 {remaining.kcal >= 0 ? remaining.kcal : 0}kcal
          </Text>
          <Text style={styles.nutriStatSmall}>
            단백질 {nutritionEaten.protein}g (
            {remaining.protein >= 0 ? `남은 ${remaining.protein}g` : "목표 초과"})
            {" · "}탄수 {nutritionEaten.carbs}g{" · "}지방 {nutritionEaten.fat}g
          </Text>
        </View>

        <View style={styles.logCard}>
          <View style={styles.logHeader}>
            <Text style={styles.cardTitle}>오늘 먹은 음식</Text>
            <Text style={styles.logCount}>{nutritionLogs.length}개</Text>
          </View>

          <TouchableOpacity style={styles.addFoodBtn} onPress={() => setFoodPickerOpen(true)}>
            <Ionicons name="search" size={18} color={COLORS.bg} />
            <Text style={styles.addFoodBtnText}>음식 검색</Text>
          </TouchableOpacity>

          {nutritionLogs.length > 0 ? (
            <View style={styles.logList}>
              {nutritionLogs
                .slice()
                .reverse()
                .map((log) => (
                  <View key={log.id} style={styles.logItem}>
                    <View style={styles.logMain}>
                      <View style={styles.logTopRow}>
                        <View style={styles.mealBadge}>
                          <Text style={styles.mealBadgeText}>{log.mealType || "식사"}</Text>
                        </View>
                        <Text style={styles.logKcal}>{log.kcal}kcal</Text>
                      </View>
                      <Text style={styles.logName} numberOfLines={2}>
                        {log.name}
                      </Text>
                      <Text style={styles.logMacros}>
                        단백질 {log.protein ?? 0}g · 탄수 {log.carbs ?? 0}g · 지방 {log.fat ?? 0}g
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => removeNutritionLog(reportKey, log.id)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Text style={styles.deleteText}>삭제</Text>
                    </TouchableOpacity>
                  </View>
                ))}
            </View>
          ) : (
            <Text style={styles.emptyText}>
              아직 기록이 없습니다. 음식 검색으로 추가하세요.
            </Text>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>오늘 추천 식단</Text>
          {mealPlan.map((m) => (
            <View key={m.meal} style={styles.mealRow}>
              <Text style={styles.mealName}>{m.meal}</Text>
              <Text style={styles.mealMeta}>
                {m.kcal}kcal · {m.tip}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <Modal
        visible={foodPickerOpen}
        animationType="slide"
        transparent
        onRequestClose={closeFoodPicker}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Ionicons name="search" size={20} color={COLORS.primary} />
                <Text style={styles.modalTitle}>음식 검색</Text>
              </View>
              <TouchableOpacity onPress={closeFoodPicker} hitSlop={8}>
                <Ionicons name="close" size={24} color={COLORS.muted} />
              </TouchableOpacity>
            </View>

            <View style={styles.searchBox}>
              <Ionicons name="search" size={18} color={COLORS.muted} />
              <TextInput
                style={styles.searchInput}
                value={foodQuery}
                onChangeText={setFoodQuery}
                placeholder="음식 검색"
                placeholderTextColor={COLORS.muted}
                autoCorrect={false}
                returnKeyType="search"
                clearButtonMode="while-editing"
              />
              {foodQuery.length > 0 ? (
                <TouchableOpacity onPress={() => setFoodQuery("")} hitSlop={8}>
                  <Ionicons name="close-circle" size={18} color={COLORS.muted} />
                </TouchableOpacity>
              ) : null}
            </View>

            <Text style={styles.nutriStatSmall}>
              {cuisineLabel} · {foodList.length}개 · 탭하면 기록되고 식단으로 돌아갑니다.
            </Text>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipScroll}
              contentContainerStyle={styles.chipRow}
              keyboardShouldPersistTaps="handled"
            >
              <TouchableOpacity
                style={[styles.modeChip, cuisineFilter === "all" && styles.modeChipOn]}
                onPress={() => selectCuisine("all")}
              >
                <Text
                  style={[styles.modeChipText, cuisineFilter === "all" && styles.modeChipTextOn]}
                  numberOfLines={1}
                >
                  {foodQuery.trim() ? "전체" : "자주 먹음"}
                </Text>
              </TouchableOpacity>
              {CUISINES.map((c) => (
                <TouchableOpacity
                  key={c.id}
                  style={[styles.modeChip, cuisineFilter === c.id && styles.modeChipOn]}
                  onPress={() => selectCuisine(c.id)}
                >
                  <Text
                    style={[
                      styles.modeChipText,
                      cuisineFilter === c.id && styles.modeChipTextOn,
                    ]}
                    numberOfLines={1}
                  >
                    {c.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <FlatList
              style={styles.modalList}
              contentContainerStyle={styles.foodGrid}
              data={foodList}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={12}
              windowSize={8}
              ListEmptyComponent={
                <Text style={styles.emptyText}>
                  검색 결과가 없습니다. 다른 이름이나 분류를 시도해보세요.
                </Text>
              }
              renderItem={({ item: f }) => (
                <TouchableOpacity style={styles.foodChip} onPress={() => onPickFood(f)}>
                  <Text style={styles.foodName}>{f.name}</Text>
                  <Text style={styles.foodKcal}>
                    {f.kcal}kcal · P{f.protein} C{f.carbs} F{f.fat}
                  </Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  title: { color: COLORS.foreground, fontSize: 26, fontWeight: "800" },
  sub: { color: COLORS.muted, fontSize: 15, lineHeight: 20 },

  card: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 10,
  },
  cardTitle: { color: COLORS.foreground, fontSize: 17, fontWeight: "800" },

  modeRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  modeChip: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "rgba(255,255,255,0.04)",
    justifyContent: "center",
    alignItems: "center",
  },
  modeChipOn: {
    borderColor: COLORS.primary,
    backgroundColor: "rgba(95,223,232,0.16)",
  },
  modeChipText: {
    color: COLORS.muted,
    fontWeight: "700",
    fontSize: 14,
    lineHeight: 20,
    includeFontPadding: false,
    textAlignVertical: "center",
  },
  modeChipTextOn: { color: COLORS.primary },

  targetGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  targetPill: {
    width: "48%",
    flexGrow: 1,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
  },
  targetLabel: { color: COLORS.muted, fontSize: 13, fontWeight: "700" },
  targetValue: { color: COLORS.foreground, fontSize: 18, fontWeight: "800", marginTop: 2 },

  nutriStat: { color: COLORS.foreground, fontWeight: "700", fontSize: 15 },
  nutriStatSmall: { color: COLORS.muted, fontSize: 15, lineHeight: 19 },

  mealRow: {
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  mealName: { color: COLORS.foreground, fontWeight: "700" },
  mealMeta: { color: COLORS.muted, fontSize: 15, marginTop: 2 },

  chipScroll: {
    flexGrow: 0,
    flexShrink: 0,
    maxHeight: 48,
  },
  chipRow: {
    gap: 8,
    paddingVertical: 4,
    alignItems: "center",
    minHeight: 40,
  },
  foodChip: {
    width: "100%",
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 14,
    paddingHorizontal: 14,
    gap: 4,
  },
  foodName: { color: COLORS.foreground, fontWeight: "700", fontSize: 16 },
  foodKcal: { color: COLORS.primary, fontSize: 14, fontWeight: "700" },

  logCard: {
    backgroundColor: "rgba(72,210,220,0.08)",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(72,210,220,0.28)",
    padding: 14,
    gap: 12,
  },
  logHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  logCount: {
    color: COLORS.primary,
    fontWeight: "800",
    fontSize: 14,
  },
  addFoodBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 14,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
  },
  addFoodBtnText: { color: COLORS.bg, fontWeight: "800", fontSize: 16 },
  logList: { gap: 8 },
  logItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  logMain: { flex: 1, gap: 4 },
  logTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  mealBadge: {
    backgroundColor: "rgba(72,210,220,0.16)",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  mealBadgeText: { color: COLORS.primary, fontSize: 12, fontWeight: "800" },
  logName: { color: COLORS.foreground, fontSize: 16, fontWeight: "800" },
  logKcal: { color: COLORS.primary, fontSize: 15, fontWeight: "800" },
  logMacros: { color: COLORS.muted, fontSize: 13, lineHeight: 18 },
  deleteBtn: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: "rgba(232,93,93,0.12)",
  },
  deleteText: { color: COLORS.destructive, fontSize: 14, fontWeight: "800" },
  emptyText: { color: COLORS.muted, fontSize: 15, lineHeight: 22 },

  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 16,
    gap: 10,
    height: "82%",
    maxHeight: "82%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalTitle: { color: COLORS.foreground, fontSize: 19, fontWeight: "800" },
  modalTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  modalClose: { color: COLORS.primary, fontSize: 15, fontWeight: "800" },
  modalList: { flex: 1, minHeight: 0 },
  foodGrid: { gap: 8, paddingBottom: 28, flexGrow: 1 },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "rgba(255,255,255,0.06)",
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
});
