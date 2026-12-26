import React, { useState, useMemo, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Dimensions,
  PanResponder,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  format,
  startOfWeek,
  addDays,
  addWeeks,
  subWeeks,
  isToday,
} from "date-fns";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { api } from "../api/client";
import { useTheme } from "../contexts/ThemeContext";

const CATEGORY_MAP: Record<string, string> = {
  nap: "sleep",
  bedtime: "sleep",
  "night-waking": "sleep",
  breastfeed: "feeding",
  "bottle-breastmilk": "feeding",
  "bottle-formula": "feeding",
  solids: "feeding",
  snack: "feeding",
  "milk-popsicle": "feeding",
  play: "play",
  "tummy-time": "play",
  "sitting-time": "play",
  "bottle-exercises": "play",
  reading: "play",
  outdoor: "play",
  music: "play",
  sensory: "play",
  walk: "play",
  bath: "care",
  "diaper-pee": "care",
  "diaper-poo": "care",
  "diaper-both": "care",
  diaper: "care",
  skincare: "care",
  vitamin: "health",
  medicine: "health",
  doctor: "health",
  pump: "care",
  "prepare-pump": "care",
  "bottle-wash": "care",
  "prepare-bottle": "care",
  "baby-food-prep": "care",
  laundry: "care",
  "meal-prep": "care",
  "family-breakfast": "care",
  "family-lunch": "care",
  "family-dinner": "care",
  "family-dinner-prep": "care",
  "family-dinner-cleanup": "care",
  groceries: "care",
  custom: "care",
};

const CATEGORY_COLORS: Record<string, string> = {
  sleep: "#8B9DC3",
  feeding: "#E8A87C",
  play: "#95C89E",
  care: "#C4A8D4",
  health: "#E88B8B",
};

const CATEGORY_LEGEND = [
  { key: "sleep", color: "#8B9DC3", label: "Sleep" },
  { key: "feeding", color: "#E8A87C", label: "Feed" },
  { key: "play", color: "#95C89E", label: "Play" },
  { key: "care", color: "#C4A8D4", label: "Care" },
];

const TIME_LABELS = ["12a", "3a", "6a", "9a", "12p", "3p", "6p", "9p", "12a"];

const BAR_HEIGHT = 420;
const TOTAL_MINUTES = 24 * 60;
const DEFAULT_DURATION = 15;

interface RhythmSegment {
  category: string;
  color: string;
  startMinute: number;
  durationMinutes: number;
  proportionalHeight: number;
}

function parseTimeToMinutes(time: string): number {
  if (!time) return 0;
  const parts = time.split(":");
  return parseInt(parts[0], 10) * 60 + parseInt(parts[1] || "0", 10);
}

function buildRhythmSegments(dayTasks: any[]): RhythmSegment[] {
  if (!dayTasks || dayTasks.length === 0) return [];

  const sorted = [...dayTasks].sort((a, b) => {
    const timeA = a.startTime || a.start_time || "00:00";
    const timeB = b.startTime || b.start_time || "00:00";
    return timeA.localeCompare(timeB);
  });

  const segments: RhythmSegment[] = sorted.map((task) => {
    const taskType = task.taskType || task.task_type || "custom";
    const category = CATEGORY_MAP[taskType] || "care";
    const color = CATEGORY_COLORS[category] || CATEGORY_COLORS.care;
    const time = task.startTime || task.start_time || "00:00";
    const startMinute = parseTimeToMinutes(time);
    const durationMinutes = task.duration || DEFAULT_DURATION;

    return {
      category,
      color,
      startMinute,
      durationMinutes: Math.max(durationMinutes, 1),
      proportionalHeight: 0,
    };
  });

  const totalTrackedMinutes = segments.reduce(
    (sum, s) => sum + s.durationMinutes,
    0
  );

  if (totalTrackedMinutes === 0) return [];

  return segments.map((s) => ({
    ...s,
    proportionalHeight: Math.max(
      (s.durationMinutes / totalTrackedMinutes) * BAR_HEIGHT,
      1
    ),
  }));
}

function getNowPercentage(): number {
  const now = new Date();
  const minutesSinceMidnight = now.getHours() * 60 + now.getMinutes();
  return minutesSinceMidnight / TOTAL_MINUTES;
}

export default function WeekScreen() {
  const { colors, isDark } = useTheme();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [refreshing, setRefreshing] = useState(false);
  const queryClient = useQueryClient();
  const navigation = useNavigation<any>();

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gestureState) => {
          return (
            Math.abs(gestureState.dx) > 30 &&
            Math.abs(gestureState.dx) > Math.abs(gestureState.dy)
          );
        },
        onPanResponderRelease: (_, gestureState) => {
          if (gestureState.dx > 50) {
            setCurrentDate((d) => subWeeks(d, 1));
          } else if (gestureState.dx < -50) {
            setCurrentDate((d) => addWeeks(d, 1));
          }
        },
      }),
    []
  );

  const { data: households } = useQuery({
    queryKey: ["households"],
    queryFn: () => api.households.list(),
  });

  const household = households?.[0];
  const householdId = household?.id;

  const { data: tasks = [] } = useQuery({
    queryKey: ["tasks", householdId],
    queryFn: () => api.tasks.list(householdId),
    enabled: !!householdId,
  });

  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart.getTime()]
  );

  const tasksByDay = useMemo(() => {
    if (!tasks || !Array.isArray(tasks)) return {};
    const byDay: Record<string, any[]> = {};
    weekDays.forEach((day) => {
      const dateKey = format(day, "yyyy-MM-dd");
      byDay[dateKey] = tasks.filter((task: any) => task.date === dateKey);
    });
    return byDay;
  }, [tasks, weekDays]);

  const onRefresh = async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ["tasks"] });
    setRefreshing(false);
  };

  const goToPreviousWeek = () => setCurrentDate(subWeeks(currentDate, 1));
  const goToNextWeek = () => setCurrentDate(addWeeks(currentDate, 1));
  const goToCurrentWeek = () => setCurrentDate(new Date());

  const handleDayTap = useCallback(
    (day: Date, hasTasks: boolean) => {
      navigation.navigate("Today", { date: format(day, "yyyy-MM-dd") });
    },
    [navigation]
  );

  const nowPercentage = getNowPercentage();
  const screenWidth = Dimensions.get("window").width;
  const timeAxisWidth = 30;
  const gridWidth = screenWidth - timeAxisWidth - 16;
  const columnWidth = gridWidth / 7;
  const columnGap = 6;
  const barWidth = columnWidth - columnGap;

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: isDark ? colors.bg : "#FAFAFA" }}
      edges={["top", "left", "right"]}
    >
      {/* Week Header */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 16,
          paddingVertical: 14,
          backgroundColor: isDark ? colors.card : "#FAFAFA",
        }}
      >
        <TouchableOpacity onPress={goToPreviousWeek} style={{ padding: 8 }}>
          <Ionicons
            name="chevron-back"
            size={22}
            color={colors.textSecondary}
          />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={goToCurrentWeek}
          style={{ alignItems: "center" }}
        >
          <Text
            style={{ fontSize: 17, fontWeight: "600", color: colors.text }}
          >
            {format(weekStart, "MMM d")} –{" "}
            {format(addDays(weekStart, 6), "MMM d")}
          </Text>
          {format(weekStart, "yyyy") !== format(new Date(), "yyyy") && (
            <Text
              style={{
                fontSize: 12,
                color: colors.textSecondary,
                marginTop: 1,
              }}
            >
              {format(weekStart, "yyyy")}
            </Text>
          )}
        </TouchableOpacity>
        <TouchableOpacity onPress={goToNextWeek} style={{ padding: 8 }}>
          <Ionicons
            name="chevron-forward"
            size={22}
            color={colors.textSecondary}
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        {...panResponder.panHandlers}
      >
        {/* Day Headers + Rhythm Bars */}
        <View style={{ flexDirection: "row", paddingLeft: 8, paddingRight: 8 }}>
          {/* Time Axis */}
          <View
            style={{
              width: timeAxisWidth,
              paddingTop: 44,
            }}
          >
            {TIME_LABELS.map((label, idx) => (
              <View
                key={idx}
                style={{
                  height: idx < TIME_LABELS.length - 1 ? BAR_HEIGHT / (TIME_LABELS.length - 1) : 0,
                  justifyContent: "flex-start",
                }}
              >
                <Text
                  style={{
                    fontSize: 9,
                    color: colors.textMuted,
                    textAlign: "right",
                    paddingRight: 4,
                    marginTop: -5,
                  }}
                >
                  {label}
                </Text>
              </View>
            ))}
          </View>

          {/* Day Columns */}
          {weekDays.map((day, dayIdx) => {
            const dateKey = format(day, "yyyy-MM-dd");
            const dayTasks = tasksByDay[dateKey] || [];
            const today = isToday(day);
            const segments = buildRhythmSegments(dayTasks);
            const hasData = segments.length > 0;

            return (
              <TouchableOpacity
                key={dateKey}
                activeOpacity={0.7}
                onPress={() => handleDayTap(day, hasData)}
                style={{
                  width: columnWidth,
                  alignItems: "center",
                }}
              >
                {/* Day Header */}
                <View style={{ alignItems: "center", marginBottom: 6 }}>
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "500",
                      color: today ? colors.accent : colors.textMuted,
                    }}
                  >
                    {format(day, "EEE")}
                  </Text>
                  <View
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 13,
                      backgroundColor: today ? colors.accent : "transparent",
                      alignItems: "center",
                      justifyContent: "center",
                      marginTop: 2,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: "600",
                        color: today ? "white" : colors.text,
                      }}
                    >
                      {format(day, "d")}
                    </Text>
                  </View>
                </View>

                {/* Rhythm Bar or Empty State */}
                <View
                  style={{
                    width: barWidth,
                    height: BAR_HEIGHT,
                    borderRadius: 8,
                    overflow: "hidden",
                    backgroundColor: hasData
                      ? "transparent"
                      : isDark
                      ? colors.cardAlt
                      : "#EEEEEE",
                    justifyContent: hasData ? "flex-start" : "center",
                    alignItems: "center",
                  }}
                >
                  {hasData ? (
                    <>
                      {segments.map((seg, idx) => (
                        <View
                          key={idx}
                          style={{
                            width: "100%",
                            height: seg.proportionalHeight,
                            backgroundColor: seg.color,
                            opacity: 0.55,
                          }}
                        />
                      ))}
                    </>
                  ) : (
                    <Text
                      style={{
                        fontSize: 20,
                        color: colors.textMuted,
                        fontWeight: "300",
                      }}
                    >
                      +
                    </Text>
                  )}

                  {/* Now Indicator (today only) */}
                  {today && (
                    <View
                      style={{
                        position: "absolute",
                        top: BAR_HEIGHT * nowPercentage,
                        left: 0,
                        right: 0,
                        flexDirection: "row",
                        alignItems: "center",
                        zIndex: 10,
                      }}
                    >
                      <View
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: 3,
                          backgroundColor: "#EF4444",
                          marginLeft: -1,
                        }}
                      />
                      <View
                        style={{
                          flex: 1,
                          height: 1.5,
                          backgroundColor: "#EF4444",
                        }}
                      />
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Category Legend */}
        <View
          style={{
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
            gap: 16,
            paddingTop: 20,
            paddingBottom: 24,
          }}
        >
          {CATEGORY_LEGEND.map((cat) => (
            <View
              key={cat.key}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 5,
              }}
            >
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: cat.color,
                  opacity: 0.7,
                }}
              />
              <Text
                style={{
                  fontSize: 11,
                  color: colors.textSecondary,
                  fontWeight: "500",
                }}
              >
                {cat.label}
              </Text>
            </View>
          ))}
        </View>

        <View style={{ height: 20 }} />
      </ScrollView>
    </SafeAreaView>
  );
}
