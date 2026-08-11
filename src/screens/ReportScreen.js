import { useCallback, useMemo, useState } from "react";
import {
  Alert,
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
import { dateKey } from "../data/exercises";
import { buildAiDietTargets, sumNutritionLogs } from "../data/nutritionMvp";
import { buildPersonalizedPlan, compareDailyProgress } from "../data/personalizedPlan";
import { useAndroidBack } from "../hooks/useAndroidBack";
import { COLORS } from "../theme";

const WEEK_LABELS = ["일", "월", "화", "수", "목", "금", "토"];
const MEAL_ORDER = ["아침", "점심", "저녁", "간식", "식사"];

function mealSortKey(type) {
  const i = MEAL_ORDER.indexOf(type);
  return i >= 0 ? i : MEAL_ORDER.length;
}

function StatCard({ mark, value, unit, label }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statIcon}>{mark}</Text>
      <Text style={styles.statValue}>
        {value}
        {unit ? <Text style={styles.statUnit}> {unit}</Text> : null}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function ensureSetDetails(w) {
  if (Array.isArray(w.setDetails) && w.setDetails.length) return w.setDetails;
  const count = Math.max(1, Number(w.sets) || 1);
  const weightKg = Number(w.weightKg) || 0;
  const repsList = String(w.reps || "10")
    .split("/")
    .map((n) => Number(n) || 10);
  return Array.from({ length: count }, (_, i) => ({
    reps: repsList[i] ?? repsList[0] ?? 10,
    weightKg,
    done: true,
  }));
}

export default function ReportScreen() {
  const {
    reports,
    profile,
    inbody,
    bodyAnalysis,
    deleteWorkoutFromReport,
    updateWorkoutSetInReport,
    addSetToWorkoutInReport,
    removeSetFromWorkoutInReport,
    deleteBodyAnalysisFromReport,
    clearDayReport,
    removeNutritionLog,
  } = useAppStore();
  const now = new Date();
  const currentYear = now.getFullYear();
  const [year, setYear] = useState(currentYear);
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [selectedDay, setSelectedDay] = useState(now.getDate());
  const [detailWorkoutId, setDetailWorkoutId] = useState(null);
  const [periodPickerOpen, setPeriodPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(currentYear);

  const yearOptions = useMemo(() => {
    let minY = currentYear - 5;
    let maxY = currentYear + 1;
    for (const key of Object.keys(reports || {})) {
      const y = Number(String(key).slice(0, 4));
      if (!Number.isFinite(y)) continue;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const list = [];
    for (let y = maxY; y >= minY; y -= 1) list.push(y);
    return list;
  }, [reports, currentYear]);

  const closePeriodPicker = useCallback(() => {
    setPeriodPickerOpen(false);
  }, []);

  const openPeriodPicker = () => {
    setPickerYear(year);
    setPeriodPickerOpen(true);
  };

  const applyPeriod = (nextYear, nextMonth) => {
    const dim = new Date(nextYear, nextMonth, 0).getDate();
    setYear(nextYear);
    setMonth(nextMonth);
    setSelectedDay((d) => Math.min(d, dim));
    setDetailWorkoutId(null);
    setPeriodPickerOpen(false);
  };

  useAndroidBack(
    useCallback(() => {
      if (periodPickerOpen) {
        closePeriodPicker();
        return true;
      }
      if (!detailWorkoutId) return false;
      setDetailWorkoutId(null);
      return true;
    }, [detailWorkoutId, periodPickerOpen, closePeriodPicker]),
  );

  const daysInMonth = useMemo(() => new Date(year, month, 0).getDate(), [year, month]);
  const firstWeekday = useMemo(() => new Date(year, month - 1, 1).getDay(), [year, month]);

  const selectedKey = dateKey(year, month, selectedDay);
  const report = reports[selectedKey];
  const workouts = report?.workouts || [];
  const nutritionLogs = report?.nutritionLogs || [];
  const detailWorkout = workouts.find((w) => w.id === detailWorkoutId) || null;

  const nutritionSummary = useMemo(
    () => report?.nutrition || sumNutritionLogs(nutritionLogs),
    [report?.nutrition, nutritionLogs],
  );

  const mealsByType = useMemo(() => {
    const map = {};
    for (const log of nutritionLogs) {
      const type = log.mealType || "식사";
      if (!map[type]) map[type] = [];
      map[type].push(log);
    }
    return Object.entries(map)
      .sort(([a], [b]) => mealSortKey(a) - mealSortKey(b))
      .map(([mealType, items]) => ({
        mealType,
        items,
        totals: sumNutritionLogs(items),
      }));
  }, [nutritionLogs]);

  const dietTargets = useMemo(
    () =>
      buildAiDietTargets({
        profile,
        inbody,
        mode: "maintain",
        workoutMinutes: Math.min(
          180,
          workouts.reduce((sum, w) => sum + (Number(w.sets) || 0) * 2, 0),
        ),
      }),
    [profile, inbody, workouts],
  );

  const summary = useMemo(() => {
    const completedSets = workouts.reduce((s, w) => s + (Number(w.sets) || 0), 0);
    const volume = report?.totalWeight || workouts.reduce((s, w) => s + (w.totalWeight || 0), 0);
    const scores = workouts.map((w) => w.postureScore).filter((n) => typeof n === "number");
    const avgPosture =
      scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
    const safetyDetected = report?.safety?.detected ?? 0;
    const formCount = report?.safety?.formIssues?.length ?? 0;
    return { completedSets, volume, avgPosture, safetyDetected, formCount };
  }, [report, workouts]);

  const plan = useMemo(
    () => buildPersonalizedPlan({ profile, inbody, bodyAnalysis: report?.bodyAnalysis || bodyAnalysis }),
    [profile, inbody, bodyAnalysis, report],
  );
  const progress = useMemo(() => compareDailyProgress(plan, report), [plan, report]);

  const byExercise = useMemo(() => {
    const map = {};
    workouts.forEach((w) => {
      const key = w.exerciseId || w.name;
      if (!map[key]) {
        map[key] = {
          key,
          name: w.name,
          sets: 0,
          volume: 0,
          calories: 0,
          scores: [],
          entries: [],
        };
      }
      map[key].sets += Number(w.sets) || 0;
      map[key].volume += Number(w.totalWeight) || 0;
      map[key].calories += Number(w.calories) || 0;
      if (typeof w.postureScore === "number") map[key].scores.push(w.postureScore);
      map[key].entries.push(w);
    });
    return Object.values(map);
  }, [workouts]);

  const cells = useMemo(() => {
    const arr = [];
    for (let i = 0; i < firstWeekday; i += 1) arr.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) arr.push(d);
    return arr;
  }, [firstWeekday, daysInMonth]);

  const prevMonth = () => {
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else setMonth((m) => m - 1);
    setSelectedDay(1);
    setDetailWorkoutId(null);
  };

  const nextMonth = () => {
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else setMonth((m) => m + 1);
    setSelectedDay(1);
    setDetailWorkoutId(null);
  };

  const confirmDeleteWorkout = (workout) => {
    Alert.alert("기록 삭제", `"${workout.name}" 기록을 삭제할까요?`, [
      { text: "취소", style: "cancel" },
      {
        text: "삭제",
        style: "destructive",
        onPress: () => {
          deleteWorkoutFromReport(selectedKey, workout.id);
          setDetailWorkoutId(null);
        },
      },
    ]);
  };

  const confirmDeleteFood = (log) => {
    Alert.alert("식단 삭제", `"${log.name}" 기록을 삭제할까요?`, [
      { text: "취소", style: "cancel" },
      {
        text: "삭제",
        style: "destructive",
        onPress: () => removeNutritionLog(selectedKey, log.id),
      },
    ]);
  };

  const confirmClearDay = () => {
    if (!report) return;
    Alert.alert("이날 리포트 삭제", "선택한 날짜의 모든 리포트를 삭제할까요?", [
      { text: "취소", style: "cancel" },
      {
        text: "전체 삭제",
        style: "destructive",
        onPress: () => {
          clearDayReport(selectedKey);
          setDetailWorkoutId(null);
        },
      },
    ]);
  };

  // —— 종목 상세 (세트별 수정) ——
  if (detailWorkout) {
    const sets = ensureSetDetails(detailWorkout);
    return (
      <ScrollView style={styles.root} contentContainerStyle={styles.content}>
        <TouchableOpacity onPress={() => setDetailWorkoutId(null)}>
          <Text style={styles.backText}>← 종목별 기록으로</Text>
        </TouchableOpacity>

        <Text style={styles.title}>{detailWorkout.name}</Text>
        <Text style={styles.sub}>
          {year}.{month}.{selectedDay} · 각 세트의 횟수와 무게를 수정할 수 있습니다
        </Text>

        <View style={styles.detailCard}>
          <Text style={styles.cardTitle}>세트별 기록</Text>
          {sets.map((s, idx) => (
            <View key={`${detailWorkout.id}-${idx}`} style={styles.setRow}>
              <Text style={styles.setIndex}>{idx + 1}세트</Text>
              <View style={styles.editField}>
                <Text style={styles.editLabel}>횟수</Text>
                <TextInput
                  style={styles.editInput}
                  keyboardType="number-pad"
                  value={String(s.reps ?? "")}
                  onChangeText={(v) =>
                    updateWorkoutSetInReport(selectedKey, detailWorkout.id, idx, "reps", v)
                  }
                />
              </View>
              <View style={styles.editField}>
                <Text style={styles.editLabel}>무게(kg)</Text>
                <TextInput
                  style={styles.editInput}
                  keyboardType="number-pad"
                  value={String(s.weightKg ?? "")}
                  onChangeText={(v) =>
                    updateWorkoutSetInReport(selectedKey, detailWorkout.id, idx, "weightKg", v)
                  }
                />
              </View>
              <TouchableOpacity
                onPress={() => removeSetFromWorkoutInReport(selectedKey, detailWorkout.id, idx)}
                disabled={sets.length <= 1}
              >
                <Text style={[styles.deleteBtn, sets.length <= 1 && styles.disabled]}>삭제</Text>
              </TouchableOpacity>
            </View>
          ))}

          <TouchableOpacity
            style={styles.addSetBtn}
            onPress={() => addSetToWorkoutInReport(selectedKey, detailWorkout.id)}
          >
            <Text style={styles.addSetBtnText}>+ 세트 추가</Text>
          </TouchableOpacity>

          <Text style={styles.metaLine}>
            총 {detailWorkout.sets}세트 · 볼륨 {detailWorkout.totalWeight || 0}kg ·{" "}
            {detailWorkout.calories || 0}kcal
            {detailWorkout.postureScore != null ? ` · 자세 ${detailWorkout.postureScore}점` : ""}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.dangerBtn}
          onPress={() => confirmDeleteWorkout(detailWorkout)}
        >
          <Text style={styles.dangerBtnText}>이 기록 삭제</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  return (
    <>
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.title}>리포트</Text>

      <View style={styles.calendar}>
        <View style={styles.calHeader}>
          <TouchableOpacity onPress={prevMonth} hitSlop={8}>
            <Ionicons name="chevron-back" size={28} color={COLORS.primary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={openPeriodPicker} style={styles.calTitleBtn}>
            <View style={styles.calTitleRow}>
              <Ionicons name="calendar-outline" size={18} color={COLORS.primary} />
              <Text style={styles.calTitle}>
                {year}년 {month}월
              </Text>
              <Ionicons name="chevron-down" size={16} color={COLORS.muted} />
            </View>
          </TouchableOpacity>
          <TouchableOpacity onPress={nextMonth} hitSlop={8}>
            <Ionicons name="chevron-forward" size={28} color={COLORS.primary} />
          </TouchableOpacity>
        </View>

        <View style={styles.weekRow}>
          {WEEK_LABELS.map((w) => (
            <Text key={w} style={styles.weekLabel}>
              {w}
            </Text>
          ))}
        </View>

        <View style={styles.grid}>
          {cells.map((d, idx) => {
            if (!d) return <View key={`e-${idx}`} style={styles.dayCell} />;
            const key = dateKey(year, month, d);
            const hasWorkout = !!(reports[key]?.workouts?.length);
            const hasFood = !!(reports[key]?.nutritionLogs?.length);
            const hasBody = !!reports[key]?.bodyAnalysis;
            const has = hasWorkout || hasFood || hasBody;
            const selected = d === selectedDay;
            return (
              <TouchableOpacity
                key={key}
                style={[styles.dayCell, selected && styles.daySelected]}
                onPress={() => {
                  setSelectedDay(d);
                  setDetailWorkoutId(null);
                }}
              >
                <Text style={[styles.dayNum, selected && styles.dayNumSelected]}>{d}</Text>
                {has ? (
                  <View style={styles.dotRow}>
                    {hasWorkout ? <View style={[styles.dot, styles.dotWorkout]} /> : null}
                    {hasFood ? <View style={[styles.dot, styles.dotFood]} /> : null}
                    {hasBody && !hasWorkout && !hasFood ? (
                      <View style={[styles.dot, styles.dotBody]} />
                    ) : null}
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <Text style={styles.dateLabel}>
        {year}.{month}.{selectedDay}
      </Text>

      <View style={styles.statRow}>
        <StatCard mark="세트" value={summary.completedSets} unit="세트" label="완료 세트" />
        <StatCard mark="총무게" value={summary.volume} unit="kg" label="총 볼륨" />
        <StatCard
          mark="자세"
          value={summary.avgPosture == null ? "-" : summary.avgPosture}
          unit="점"
          label="평균 자세"
        />
      </View>

      {progress ? (
        <View style={styles.planCard}>
          <Text style={styles.planTitle}>맞춤 일일 목표 대비</Text>
          <Text style={styles.planSub}>
            신뢰도 {plan.confidence.score}% · {plan.daily.focus}
          </Text>
          <Text style={styles.planLine}>
            볼륨 {progress.volume.actual}/{progress.volume.target}kg ({progress.volume.pct}%)
          </Text>
          <Text style={styles.planLine}>
            세트 {progress.sets.actual}/{progress.sets.target} ({progress.sets.pct}%)
          </Text>
          <Text style={styles.planLine}>
            칼로리 {progress.kcal.actual}/{progress.kcal.target}kcal ({progress.kcal.pct}%)
          </Text>
          <Text style={styles.planLift}>
            벤치 {plan.lifts.bench.workingKg}kg · 스쿼트 {plan.lifts.squat.workingKg}kg 권장
          </Text>
        </View>
      ) : null}

      <View style={styles.safetyCard}>
        <View style={styles.safetyIcon}>
          <Text style={styles.safetyIconText}>✓</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.safetyTitle}>안전 기록</Text>
          <Text style={styles.safetySub}>
            {summary.safetyDetected > 0
              ? `위급 감지 ${summary.safetyDetected}건`
              : "위급 감지 없음"}
            {summary.formCount > 0
              ? ` · 자세 이상 ${summary.formCount}건 기록`
              : " · 자세 이상 기록 없음"}
          </Text>
        </View>
        <Text style={styles.safetyCount}>{summary.safetyDetected + summary.formCount}</Text>
      </View>

      {(report?.safety?.formIssues || []).length > 0 ? (
        <View style={styles.formLogCard}>
          <Text style={styles.planTitle}>자세 이상 기록</Text>
          {(report.safety.formIssues || []).slice(-5).reverse().map((f, i) => (
            <Text key={`${f.at}-${i}`} style={styles.planLine}>
              · [{f.severity === "risk" ? "위험" : "주의"}] {f.message}
            </Text>
          ))}
        </View>
      ) : null}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>종목별 기록</Text>
        {report && (workouts.length || nutritionLogs.length || report.bodyAnalysis) ? (
          <TouchableOpacity onPress={confirmClearDay}>
            <Text style={styles.clearAll}>전체 삭제</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {!workouts.length ? (
        <View style={styles.emptyBox}>
          <Text style={styles.empty}>
            아직 완료한 세트가 없습니다.{"\n"}루틴 탭에서 루틴을 시작해 보세요.
          </Text>
        </View>
      ) : (
        byExercise.map((group) => {
          const avg =
            group.scores.length > 0
              ? Math.round(group.scores.reduce((a, b) => a + b, 0) / group.scores.length)
              : null;
          return (
            <View key={group.key} style={styles.exCard}>
              <Text style={styles.exName}>{group.name}</Text>
              <Text style={styles.exMeta}>
                {group.sets}세트 · {group.volume}kg · {group.calories}kcal
                {avg != null ? ` · 자세 ${avg}점` : ""}
              </Text>
              {group.entries.map((w) => (
                <TouchableOpacity
                  key={w.id}
                  style={styles.entryRow}
                  onPress={() => setDetailWorkoutId(w.id)}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.entryLine}>
                      {w.sets}세트 · {w.weightLabel || `${w.weightKg}kg`}
                      {w.postureScore != null ? ` · 자세 ${w.postureScore}점` : ""}
                    </Text>
                    <Text style={styles.entryHint}>탭하여 세트·무게 수정</Text>
                  </View>
                  <Text style={styles.chevron}>›</Text>
                </TouchableOpacity>
              ))}
            </View>
          );
        })
      )}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>식단 기록</Text>
        {nutritionLogs.length > 0 ? (
          <Text style={styles.sectionHint}>{nutritionLogs.length}건</Text>
        ) : null}
      </View>

      {!nutritionLogs.length ? (
        <View style={styles.emptyBox}>
          <Text style={styles.empty}>
            이날 기록된 식단이 없습니다.{"\n"}식단 탭에서 음식·사진을 남겨 보세요.
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.dietSummaryCard}>
            <Text style={styles.planTitle}>하루 섭취 합계</Text>
            <Text style={styles.dietKcal}>
              {Math.round(nutritionSummary.kcal)}
              <Text style={styles.dietKcalUnit}> kcal</Text>
            </Text>
            <Text style={styles.planSub}>
              목표(유지) {dietTargets.kcal}kcal 대비{" "}
              {nutritionSummary.kcal >= dietTargets.kcal ? "+" : ""}
              {Math.round(nutritionSummary.kcal - dietTargets.kcal)}kcal
            </Text>
            <View style={styles.macroRow}>
              <View style={styles.macroPill}>
                <Text style={styles.macroLabel}>단백질</Text>
                <Text style={styles.macroValue}>{Math.round(nutritionSummary.protein)}g</Text>
              </View>
              <View style={styles.macroPill}>
                <Text style={styles.macroLabel}>탄수화물</Text>
                <Text style={styles.macroValue}>{Math.round(nutritionSummary.carbs)}g</Text>
              </View>
              <View style={styles.macroPill}>
                <Text style={styles.macroLabel}>지방</Text>
                <Text style={styles.macroValue}>{Math.round(nutritionSummary.fat)}g</Text>
              </View>
            </View>
          </View>

          {mealsByType.map((meal) => (
            <View key={meal.mealType} style={styles.exCard}>
              <View style={styles.exHeader}>
                <Text style={styles.exName}>{meal.mealType}</Text>
                <Text style={styles.exMetaInline}>{Math.round(meal.totals.kcal)}kcal</Text>
              </View>
              <Text style={styles.exMeta}>
                P {Math.round(meal.totals.protein)}g · C {Math.round(meal.totals.carbs)}g · F{" "}
                {Math.round(meal.totals.fat)}g
              </Text>
              {meal.items.map((log) => (
                <View key={log.id} style={styles.foodRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.entryLine}>{log.name}</Text>
                    <Text style={styles.entryHint}>
                      {Math.round(log.kcal || 0)}kcal · P {Math.round(log.protein || 0)}g · C{" "}
                      {Math.round(log.carbs || 0)}g · F {Math.round(log.fat || 0)}g
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => confirmDeleteFood(log)} hitSlop={8}>
                    <Text style={styles.foodDelete}>삭제</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          ))}
        </>
      )}

      {report?.bodyAnalysis ? (
        <View style={styles.exCard}>
          <View style={styles.exHeader}>
            <Text style={styles.exName}>체형분석</Text>
            <TouchableOpacity
              onPress={() => {
                Alert.alert("체형분석 삭제", "이날 체형분석 기록을 삭제할까요?", [
                  { text: "취소", style: "cancel" },
                  {
                    text: "삭제",
                    style: "destructive",
                    onPress: () => deleteBodyAnalysisFromReport(selectedKey),
                  },
                ]);
              }}
            >
              <Text style={styles.deleteBtn}>삭제</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.exMeta}>
            점수 {report.bodyAnalysis.score ?? "-"}점 · 거북목 {report.bodyAnalysis.turtleNeckDeg ?? "-"}° ·
            라운드숄더 {report.bodyAnalysis.roundShoulderDeg ?? "-"}°
          </Text>
        </View>
      ) : null}
    </ScrollView>

      <Modal
        visible={periodPickerOpen}
        animationType="slide"
        transparent
        onRequestClose={closePeriodPicker}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Ionicons name="calendar-outline" size={20} color={COLORS.primary} />
                <Text style={styles.modalTitle}>년·월 선택</Text>
              </View>
              <TouchableOpacity onPress={closePeriodPicker} hitSlop={8}>
                <Ionicons name="close" size={24} color={COLORS.muted} />
              </TouchableOpacity>
            </View>

            <Text style={styles.pickerLabel}>년도</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.yearRow}
            >
              {yearOptions.map((y) => (
                <TouchableOpacity
                  key={y}
                  style={[styles.periodChip, pickerYear === y && styles.periodChipOn]}
                  onPress={() => setPickerYear(y)}
                >
                  <Text
                    style={[
                      styles.periodChipText,
                      pickerYear === y && styles.periodChipTextOn,
                    ]}
                  >
                    {y}년
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.pickerLabel}>월</Text>
            <View style={styles.monthGrid}>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
                const selected = year === pickerYear && month === m;
                return (
                  <TouchableOpacity
                    key={m}
                    style={[styles.monthCell, selected && styles.monthCellOn]}
                    onPress={() => applyPeriod(pickerYear, m)}
                  >
                    <Text style={[styles.monthCellText, selected && styles.monthCellTextOn]}>
                      {m}월
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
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
  sub: { color: COLORS.muted, fontSize: 15 },
  backText: { color: COLORS.primary, fontSize: 16, fontWeight: "600" },
  dateLabel: { color: COLORS.muted, fontSize: 15, fontWeight: "600" },

  calendar: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  calHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  calTitleBtn: { alignItems: "center", paddingHorizontal: 8, paddingVertical: 4 },
  calTitleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  calTitle: { color: COLORS.foreground, fontSize: 19, fontWeight: "800" },
  calTitleHint: { color: COLORS.muted, fontSize: 12, fontWeight: "600", marginTop: 2 },
  nav: { color: COLORS.primary, fontSize: 32, paddingHorizontal: 8 },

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
    gap: 12,
    paddingBottom: 28,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalTitle: { color: COLORS.foreground, fontSize: 19, fontWeight: "800" },
  modalTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  modalClose: { color: COLORS.primary, fontSize: 15, fontWeight: "800" },
  pickerLabel: { color: COLORS.muted, fontSize: 14, fontWeight: "700" },
  yearRow: { gap: 8, paddingVertical: 2 },
  periodChip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  periodChipOn: {
    borderColor: COLORS.primary,
    backgroundColor: "rgba(95,223,232,0.16)",
  },
  periodChipText: { color: COLORS.muted, fontWeight: "700", fontSize: 14 },
  periodChipTextOn: { color: COLORS.primary },
  monthGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  monthCell: {
    width: "22%",
    flexGrow: 1,
    minWidth: "22%",
    maxWidth: "24%",
    alignItems: "center",
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  monthCellOn: {
    borderColor: COLORS.primary,
    backgroundColor: "rgba(95,223,232,0.16)",
  },
  monthCellText: { color: COLORS.foreground, fontWeight: "800", fontSize: 15 },
  monthCellTextOn: { color: COLORS.primary },
  weekRow: { flexDirection: "row", marginTop: 12 },
  weekLabel: { width: `${100 / 7}%`, textAlign: "center", color: COLORS.muted, fontSize: 15 },
  grid: { flexDirection: "row", flexWrap: "wrap", marginTop: 8 },
  dayCell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
  },
  daySelected: { backgroundColor: "rgba(72,210,220,0.18)" },
  dayNum: { color: COLORS.foreground, fontSize: 16, fontWeight: "600" },
  dayNumSelected: { color: COLORS.primary },
  dotRow: { flexDirection: "row", gap: 3, marginTop: 2, minHeight: 5 },
  dot: { width: 5, height: 5, borderRadius: 999 },
  dotWorkout: { backgroundColor: COLORS.good },
  dotFood: { backgroundColor: COLORS.primary },
  dotBody: { backgroundColor: COLORS.warn },

  statRow: { flexDirection: "row", gap: 8 },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
    minHeight: 96,
  },
  statIcon: { color: COLORS.muted, fontSize: 13, fontWeight: "800", letterSpacing: 0.5 },
  statValue: { color: COLORS.foreground, fontSize: 18, fontWeight: "800" },
  statUnit: { color: COLORS.foreground, fontSize: 15, fontWeight: "700" },
  statLabel: { color: COLORS.muted, fontSize: 15 },

  planCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 4,
  },
  planTitle: { color: COLORS.foreground, fontWeight: "800", fontSize: 16 },
  planSub: { color: COLORS.muted, fontSize: 15, marginBottom: 4 },
  planLine: { color: COLORS.foreground, fontSize: 15, fontWeight: "600" },
  planLift: { color: COLORS.primary, fontWeight: "700", fontSize: 15, marginTop: 6 },
  formLogCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.warn,
    padding: 14,
    gap: 4,
  },

  safetyCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  safetyIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "rgba(95,212,160,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  safetyIconText: { color: COLORS.good, fontWeight: "900", fontSize: 16 },
  safetyTitle: { color: COLORS.foreground, fontSize: 16, fontWeight: "800" },
  safetySub: { color: COLORS.muted, fontSize: 15, marginTop: 2 },
  safetyCount: { color: COLORS.good, fontSize: 22, fontWeight: "800" },

  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },
  sectionTitle: { color: COLORS.foreground, fontSize: 18, fontWeight: "800" },
  sectionHint: { color: COLORS.muted, fontSize: 15, fontWeight: "700" },
  clearAll: { color: COLORS.destructive, fontSize: 15, fontWeight: "700" },

  dietSummaryCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 6,
  },
  dietKcal: { color: COLORS.primary, fontSize: 32, fontWeight: "900" },
  dietKcalUnit: { color: COLORS.primary, fontSize: 16, fontWeight: "700" },
  macroRow: { flexDirection: "row", gap: 8, marginTop: 8 },
  macroPill: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: "center",
    gap: 2,
  },
  macroLabel: { color: COLORS.muted, fontSize: 13, fontWeight: "700" },
  macroValue: { color: COLORS.foreground, fontSize: 16, fontWeight: "800" },
  exMetaInline: { color: COLORS.primary, fontSize: 15, fontWeight: "800" },
  foodRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 8,
  },
  foodDelete: { color: COLORS.destructive, fontSize: 15, fontWeight: "700" },

  emptyBox: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 28,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
  },
  empty: { color: COLORS.muted, fontSize: 15, lineHeight: 23, textAlign: "center" },

  exCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  exHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  exName: { color: COLORS.foreground, fontSize: 17, fontWeight: "800" },
  exMeta: { color: COLORS.muted, fontSize: 15 },
  entryRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 8,
  },
  entryLine: { color: COLORS.foreground, fontSize: 15, fontWeight: "600" },
  entryHint: { color: COLORS.primary, fontSize: 14, marginTop: 3, fontWeight: "600" },
  chevron: { color: COLORS.muted, fontSize: 28, fontWeight: "300" },

  detailCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  cardTitle: { color: COLORS.foreground, fontSize: 17, fontWeight: "800" },
  setRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  setIndex: {
    color: COLORS.foreground,
    fontWeight: "800",
    fontSize: 15,
    width: 48,
    paddingBottom: 12,
  },
  editField: { flex: 1 },
  editLabel: { color: COLORS.muted, fontSize: 14, marginBottom: 4, fontWeight: "600" },
  editInput: {
    backgroundColor: "#0f151b",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    color: COLORS.foreground,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontSize: 16,
    fontWeight: "700",
  },
  addSetBtn: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingVertical: 12,
    alignItems: "center",
  },
  addSetBtnText: { color: COLORS.primary, fontWeight: "700", fontSize: 15 },
  metaLine: { color: COLORS.muted, fontSize: 15 },
  deleteBtn: { color: COLORS.destructive, fontSize: 15, fontWeight: "700", paddingBottom: 12 },
  disabled: { opacity: 0.35 },
  dangerBtn: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.destructive,
    paddingVertical: 14,
    alignItems: "center",
  },
  dangerBtnText: { color: COLORS.destructive, fontWeight: "800", fontSize: 16 },
});
