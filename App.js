import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppStoreProvider, useAppStore } from "./src/context/AppStore";
import { useAndroidBack } from "./src/hooks/useAndroidBack";
import { COLORS } from "./src/theme";
import ExerciseScreen from "./src/screens/ExerciseScreen";
import BodyAnalysisScreen from "./src/screens/BodyAnalysisScreen";
import RoutineScreen from "./src/screens/RoutineScreen";
import DietScreen from "./src/screens/DietScreen";
import ReportScreen from "./src/screens/ReportScreen";
import ProfileScreen from "./src/screens/ProfileScreen";

const TABS = [
  { id: "exercise", label: "운동" },
  { id: "body", label: "체형분석" },
  { id: "routine", label: "루틴" },
  { id: "diet", label: "식단" },
  { id: "report", label: "리포트" },
  { id: "profile", label: "내정보" },
];

const HOME_TAB = "exercise";
const MAX_TAB_HISTORY = 20;

function MainApp() {
  const { ready } = useAppStore();
  const [tab, setTab] = useState(HOME_TAB);
  const tabHistoryRef = useRef([]);

  const goToTab = useCallback((nextId, { fromBack = false } = {}) => {
    setTab((prev) => {
      if (prev === nextId) return prev;
      if (!fromBack) {
        const hist = tabHistoryRef.current;
        hist.push(prev);
        if (hist.length > MAX_TAB_HISTORY) hist.shift();
      }
      return nextId;
    });
  }, []);

  // 하위 화면이 뒤로가기를 안 소비했을 때: 이전 탭 → 홈 탭 → 앱 종료
  useAndroidBack(
    useCallback(() => {
      const prev = tabHistoryRef.current.pop();
      if (prev) {
        goToTab(prev, { fromBack: true });
        return true;
      }
      if (tab !== HOME_TAB) {
        goToTab(HOME_TAB, { fromBack: true });
        return true;
      }
      return false;
    }, [goToTab, tab]),
  );

  if (!ready) {
    return (
      <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
        <StatusBar style="light" />
        <View style={styles.boot}>
          <ActivityIndicator color={COLORS.primary} size="large" />
          <Text style={styles.bootText}>데이터 불러오는 중…</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <StatusBar style="light" />
      <View style={styles.body}>
        {tab === "exercise" && <ExerciseScreen />}
        {tab === "body" && <BodyAnalysisScreen />}
        {tab === "routine" && <RoutineScreen />}
        {tab === "diet" && <DietScreen />}
        {tab === "report" && <ReportScreen />}
        {tab === "profile" && <ProfileScreen />}
      </View>

      <View style={styles.tabBar}>
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <TouchableOpacity key={t.id} style={styles.tabItem} onPress={() => goToTab(t.id)}>
              <View style={[styles.tabIndicator, active && styles.tabIndicatorActive]} />
              <Text
                style={[styles.tabLabel, active && styles.tabLabelActive]}
                numberOfLines={1}
              >
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <AppStoreProvider>
      <MainApp />
    </AppStoreProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  body: { flex: 1 },
  boot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  bootText: { color: COLORS.muted, fontSize: 15, fontWeight: "600" },
  tabBar: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.card,
    paddingTop: 6,
    paddingBottom: 4,
  },
  tabItem: { flex: 1, alignItems: "center", gap: 4, paddingVertical: 4 },
  tabIndicator: {
    width: 22,
    height: 3,
    borderRadius: 2,
    backgroundColor: "transparent",
  },
  tabIndicatorActive: { backgroundColor: COLORS.primary },
  tabLabel: { color: COLORS.muted, fontSize: 13, fontWeight: "700" },
  tabLabelActive: { color: COLORS.primary, fontWeight: "800" },
});
