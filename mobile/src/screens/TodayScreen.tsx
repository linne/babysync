import type { DimensionValue } from "react-native";
import React, { useState, useMemo, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Modal,
  Alert,
  TextInput,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format, addDays, subDays, isToday, differenceInMinutes } from "date-fns";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import { api, getApiUrl } from "../api/client";
import TaskCard from "../components/TaskCard";
import QuickAddSheet from "../components/QuickAddSheet";
import TaskDetailSheet from "../components/TaskDetailSheet";
import { useTheme } from "../contexts/ThemeContext";
import {
  ALL_STAGE_TEMPLATES,
  SPECIAL_TEMPLATES,
  PRIORITY_CONFIG,
  convertTemplateToTasks,
} from "../data/StageTemplates";

const CATEGORIES = [
  { id: "all", label: "All", icon: null, types: [] },
  { id: "feeding", label: "Feed", icon: "🍼", types: ["breastfeed", "bottle-breastmilk", "bottle-formula", "solids", "snack", "milk-popsicle"] },
  { id: "sleep", label: "Sleep", icon: "🌙", types: ["nap", "bedtime", "night-waking"] },
  { id: "hygiene", label: "Hygiene", icon: "💧", types: ["diaper-pee", "diaper-poo", "diaper-both", "diaper", "bath", "skincare"] },
  { id: "health", label: "Health", icon: "💊", types: ["medicine", "vitamin", "doctor"] },
];

const TASK_TYPES: Record<string, { icon: string; label: string }> = {
  breastfeed: { icon: "🤱", label: "Breastfeed" },
  "bottle-breastmilk": { icon: "🍼", label: "Bottle (BM)" },
  "bottle-formula": { icon: "🍼", label: "Bottle (Formula)" },
  solids: { icon: "🥣", label: "Solids" },
  snack: { icon: "🍌", label: "Snack" },
  "milk-popsicle": { icon: "🧊", label: "Milk Popsicle" },
  nap: { icon: "🌙", label: "Nap" },
  bedtime: { icon: "🌟", label: "Bedtime" },
  "night-waking": { icon: "🌜", label: "Night Waking" },
  "diaper-pee": { icon: "💧", label: "Diaper (Pee)" },
  "diaper-poo": { icon: "💩", label: "Diaper (Poo)" },
  "diaper-both": { icon: "🧷", label: "Diaper (Both)" },
  diaper: { icon: "💧", label: "Diaper" },
  bath: { icon: "🛁", label: "Bath" },
  skincare: { icon: "🧴", label: "Skincare" },
  medicine: { icon: "💊", label: "Medicine" },
  vitamin: { icon: "💧", label: "Vitamin" },
  doctor: { icon: "👨‍⚕️", label: "Doctor" },
  "tummy-time": { icon: "👶", label: "Tummy Time" },
  "sitting-time": { icon: "🪑", label: "Sitting Time" },
  "bottle-exercises": { icon: "🍼", label: "Bottle Exercises" },
  play: { icon: "🎮", label: "Play" },
  reading: { icon: "📚", label: "Reading" },
  outdoor: { icon: "🌳", label: "Outdoor" },
  music: { icon: "🎵", label: "Music" },
  pump: { icon: "🥛", label: "Pump" },
  "prepare-pump": { icon: "🧴", label: "Prepare Pump" },
  "bottle-wash": { icon: "🧼", label: "Bottle Wash" },
  "prepare-bottle": { icon: "🍼", label: "Prepare Bottle" },
  "baby-food-prep": { icon: "🥕", label: "Baby Food Prep" },
  laundry: { icon: "👕", label: "Laundry" },
  "meal-prep": { icon: "🍳", label: "Meal Prep" },
  "family-breakfast": { icon: "🍳", label: "Family Breakfast" },
  "family-lunch": { icon: "🥗", label: "Family Lunch" },
  "family-dinner": { icon: "🍽️", label: "Family Dinner" },
  "family-dinner-prep": { icon: "👨‍🍳", label: "Dinner Prep" },
  "family-dinner-cleanup": { icon: "🧹", label: "Dinner Cleanup" },
  groceries: { icon: "🛒", label: "Groceries" },
  photo: { icon: "📸", label: "Photo" },
  custom: { icon: "📝", label: "Custom" },
};

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const EMPTY_ARRAY: any[] = [];

function getTimeOfDaySection(time: string): string {
  const hour = parseInt(time.split(":")[0], 10);
  if (hour < 12) return "Morning";
  if (hour < 17) return "Afternoon";
  return "Evening";
}

function getCurrentSection(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Morning";
  if (hour < 17) return "Afternoon";
  return "Evening";
}

function getProgressMessage(pct: number): string {
  if (pct === 0) return "Good morning! Here's your day";
  if (pct < 50) return "Off to a good start";
  if (pct < 80) return "Halfway through the day";
  if (pct < 100) return "Almost done!";
  return "All done for today ✓";
}

function NowIndicator() {
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingVertical: 4,
        marginVertical: 4,
      }}
    >
      <View
        style={{
          width: 8,
          height: 8,
          borderRadius: 4,
          backgroundColor: "#E55A5A",
          shadowColor: "#E55A5A",
          shadowOffset: { width: 0, height: 0 },
          shadowOpacity: 0.25,
          shadowRadius: 3,
          flexShrink: 0,
        }}
      />
      <View
        style={{
          flex: 1,
          height: 1.5,
          backgroundColor: "#E55A5A",
          opacity: 0.5,
        }}
      />
      <Text
        style={{
          fontSize: 11,
          fontWeight: "600",
          color: "#E55A5A",
          letterSpacing: 0.5,
          flexShrink: 0,
        }}
      >
        NOW · {timeStr}
      </Text>
    </View>
  );
}

function DayProgress({ done, total, isDark }: { done: number; total: number; isDark: boolean }) {
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Daily progress"
      accessibilityValue={{ min: 0, now: percent, max: 100, text: done + " of " + total + " completed" }}
      style={{ width: 56, alignItems: "center", justifyContent: "center", gap: 5 }}>
      <Text style={{ fontSize: 13, fontWeight: "700", color: isDark ? "#e5e1dc" : "#2d2926" }}>{done}/{total}</Text>
      <View style={{ height: 5, alignSelf: "stretch", borderRadius: 5, overflow: "hidden", backgroundColor: isDark ? "#39463f" : "#e5e1dc" }}>
        <View style={{ width: (percent + "%") as DimensionValue, height: 5, backgroundColor: "#6fac78" }} />
      </View>
    </View>
  );
}

export default function TodayScreen() {
  const { colors, isDark } = useTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const initialDate = route.params?.date ? new Date(route.params.date + "T12:00:00") : new Date();
  const [selectedDate, setSelectedDate] = useState(initialDate);

  useEffect(() => {
    if (route.params?.date) {
      setSelectedDate(new Date(route.params.date + "T12:00:00"));
    }
  }, [route.params?.date]);

  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [selectedTask, setSelectedTask] = useState<any>(null);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [refreshing, setRefreshing] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "timeline">("list");
  const [showTemplateSheet, setShowTemplateSheet] = useState(false);
  const [showSaveTemplate, setShowSaveTemplate] = useState(false);
  const [templateName, setTemplateName] = useState("");
  const [previewTemplate, setPreviewTemplate] = useState<any>(null);
  const [templatePriorityFilter, setTemplatePriorityFilter] = useState<string>("all");
  const [showTopMenu, setShowTopMenu] = useState(false);
  const [bulkEditMode, setBulkEditMode] = useState(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());
  const [showReassignSheet, setShowReassignSheet] = useState(false);
  const [showDuplicatePicker, setShowDuplicatePicker] = useState(false);
  const [duplicateTargetDate, setDuplicateTargetDate] = useState(new Date());
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());
  const queryClient = useQueryClient();

  const { data: unreadData } = useQuery({
    queryKey: ["notifications-unread"],
    queryFn: () => api.notifications.unreadCount(),
    refetchInterval: 30000,
  });
  const unreadCount = unreadData?.count || 0;

  const dateStr = format(selectedDate, "yyyy-MM-dd");

  const { data: households } = useQuery({
    queryKey: ["households"],
    queryFn: () => api.households.list(),
  });

  const household = households?.[0];
  const householdId = household?.id;
  const readOnly = !householdId || household.permission === "guest";

  const { data: tasks = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ["tasks", householdId],
    queryFn: () => api.tasks.list(householdId),
    enabled: !!householdId,
    refetchInterval: 15000,
  });

  const { data: members = EMPTY_ARRAY } = useQuery({
    queryKey: ["members", householdId],
    queryFn: () => api.householdMembers.list(householdId),
    enabled: !!householdId,
  });

  const { data: customTemplates = EMPTY_ARRAY } = useQuery({
    queryKey: ["templates", householdId],
    queryFn: () => api.templates.list(householdId),
    enabled: !!householdId,
  });

  const todayTasks = useMemo(() => {
    if (!tasks || !Array.isArray(tasks)) return [];
    return tasks
      .filter((task: any) => {
        if (task.date !== dateStr) return false;
        const taskType = task.taskType || task.task_type || "";
        if (taskType === "photo") return false;
        return true;
      })
      .sort((a: any, b: any) => {
        const timeA = a.startTime || a.start_time || "00:00";
        const timeB = b.startTime || b.start_time || "00:00";
        return timeA.localeCompare(timeB);
      });
  }, [tasks, dateStr]);

  const filteredTasks = useMemo(() => {
    let filtered = todayTasks.filter((t: any) => t.status !== "completed" && t.status !== "skipped");
    if (selectedCategory !== "all") {
      const category = CATEGORIES.find((c) => c.id === selectedCategory);
      if (category && category.types.length > 0) {
        filtered = filtered.filter((task: any) => {
          const taskType = task.taskType || task.task_type || "";
          return (category.types as readonly string[]).includes(taskType);
        });
      }
    }
    return filtered;
  }, [todayTasks, selectedCategory]);

  const { groupedTasks, sectionMeta } = useMemo(() => {
    const groups: Record<string, any[]> = {
      Morning: [],
      Afternoon: [],
      Evening: [],
    };

    filteredTasks.forEach((task: any) => {
      const time = task.startTime || task.start_time || "12:00";
      const section = getTimeOfDaySection(time);
      groups[section].push(task);
    });

    const currentSection = getCurrentSection();
    const meta: Record<string, { allDone: boolean; doneCount: number; total: number; hasNow: boolean }> = {};

    Object.entries(groups).forEach(([section, sectionTasks]) => {
      const doneCount = sectionTasks.filter((t: any) => t.status === "completed").length;
      const allDone = sectionTasks.length > 0 && doneCount === sectionTasks.length;
      meta[section] = {
        allDone,
        doneCount,
        total: sectionTasks.length,
        hasNow: section === currentSection && isToday(selectedDate),
      };
    });

    return { groupedTasks: groups, sectionMeta: meta };
  }, [filteredTasks, selectedDate]);

  useEffect(() => {
    setCollapsedSections((prev) => {
      const autoCollapsed = new Set<string>();
      Object.entries(sectionMeta).forEach(([section, meta]) => {
        if (meta.allDone && !meta.hasNow) {
          autoCollapsed.add(section);
        }
      });
      const prevArr = [...prev].sort().join(",");
      const nextArr = [...autoCollapsed].sort().join(",");
      if (prevArr === nextArr) return prev;
      return autoCollapsed;
    });
  }, [dateStr]);

  const progressInfo = useMemo(() => {
    const total = todayTasks.length;
    const done = todayTasks.filter((t: any) => t.status === "completed").length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    const remaining = total - done;

    const firstUpcoming = todayTasks.find((t: any) => t.status !== "completed");
    let nextInfo = "";
    if (remaining === 0 && total > 0) {
      nextInfo = "Everything's taken care of";
    } else if (firstUpcoming) {
      const time = firstUpcoming.startTime || firstUpcoming.start_time || "00:00";
      const [h, m] = time.split(":").map(Number);
      const now = new Date();
      const taskDate = new Date(selectedDate);
      taskDate.setHours(h, m, 0, 0);
      const diff = differenceInMinutes(taskDate, now);
      const title = firstUpcoming.title || (TASK_TYPES[firstUpcoming.taskType || firstUpcoming.task_type] || {}).label || "Task";

      if (diff > 0) {
        nextInfo = `${remaining} tasks left · Next: ${title} in ${diff}min`;
      } else if (diff > -60) {
        nextInfo = `${remaining} tasks left · Next: ${title} · ${Math.abs(diff)}min ago`;
      } else {
        nextInfo = `${remaining} tasks left`;
      }
    } else {
      nextInfo = `${remaining} tasks left`;
    }

    return { total, done, pct, remaining, message: getProgressMessage(pct), nextInfo };
  }, [todayTasks, selectedDate]);

  const firstUpcomingId = useMemo(() => {
    const first = filteredTasks.find((t: any) => t.status !== "completed");
    return first?.id || null;
  }, [filteredTasks]);

  const createTask = useMutation({
    mutationFn: (data: any) =>
      api.tasks.create({ ...data, household_id: householdId, date: dateStr }),
    onSuccess: () => {
      setShowQuickAdd(false);
      queryClient.refetchQueries({ queryKey: ["tasks", householdId] });
    },
    onError: (error: any) => {
      Alert.alert("Error", error?.message || "Failed to log task. Please try again.");
    },
  });

  const updateTask = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      api.tasks.update(id, data),
    onSuccess: () => {
      queryClient.refetchQueries({ queryKey: ["tasks", householdId] });
    },
    onError: (error: any) => {
      Alert.alert("Error", error?.message || "Failed to update task.");
    },
  });

  const handleToggleComplete = (task: any) => {
    const newStatus = task.status === "completed" ? "active" : "completed";
    const now = new Date();
    updateTask.mutate({
      id: task.id,
      data: {
        expected_updated_at: task.updatedAt,
        status: newStatus,
        completed_at: newStatus === "completed" ? now.toISOString() : null,

      },
    });
  };

  const applyTemplate = useMutation({
    mutationFn: async (template: any) => {
      const rows = convertTemplateToTasks(template, dateStr, householdId);
      return api.tasks.applyTemplate(rows);
    },
    onSuccess: () => {
      queryClient.refetchQueries({ queryKey: ["tasks", householdId] });
      setShowTemplateSheet(false);
      Alert.alert("Success", "Template applied successfully!");
    },
    onError: () => {
      Alert.alert("Error", "Failed to apply template");
    },
  });

  const saveAsTemplate = useMutation({
    mutationFn: (name: string) => {
      const templateTasks = todayTasks.map((t: any) => ({
        task_type: t.taskType || t.task_type,
        title: t.title,
        start_time: t.startTime || t.start_time,
        duration: t.duration,
        notes: t.notes || "",
        assignee:t.assignee,priority:t.priority || "default",
      }));
      return api.templates.create({
        name,
        household_id: householdId,
        tasks: templateTasks,
        is_system: false,
      });
    },
    onSuccess: () => {
      queryClient.refetchQueries({ queryKey: ["templates", householdId] });
      setShowSaveTemplate(false);
      setTemplateName("");
      Alert.alert("Success", "Template saved!");
    },
    onError: () => {
      Alert.alert("Error", "Failed to save template");
    },
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await queryClient.refetchQueries({ queryKey: ["tasks", householdId] });
    setRefreshing(false);
  };

  const toggleBulkSelect = (taskId: string) => {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) {
        next.delete(taskId);
      } else {
        next.add(taskId);
      }
      return next;
    });
  };

  const selectAll = () => {
    const allIds = filteredTasks.map((t: any) => t.id);
    setSelectedTaskIds(new Set(allIds));
  };

  const exitBulkEdit = () => {
    setBulkEditMode(false);
    setSelectedTaskIds(new Set());
  };

  const batchComplete = useMutation({
    mutationFn: () =>
      api.tasks.batchUpdate(Array.from(selectedTaskIds), {
        status: "completed",
        completed_at: new Date().toISOString(),
      }),
    onSuccess: () => {
      queryClient.refetchQueries({ queryKey: ["tasks", householdId] });
      exitBulkEdit();
    },
    onError: (error: any) => {
      Alert.alert("Error", error?.message || "Failed to update tasks.");
    },
  });

  const batchDelete = useMutation({
    mutationFn: () => api.tasks.batchDelete(Array.from(selectedTaskIds)),
    onSuccess: () => {
      queryClient.refetchQueries({ queryKey: ["tasks", householdId] });
      exitBulkEdit();
    },
    onError: (error: any) => {
      Alert.alert("Error", error?.message || "Failed to delete tasks.");
    },
  });

  const batchReassign = useMutation({
    mutationFn: (assignee: string) =>
      api.tasks.batchUpdate(Array.from(selectedTaskIds), { assignee }),
    onSuccess: () => {
      queryClient.refetchQueries({ queryKey: ["tasks", householdId] });
      setShowReassignSheet(false);
      exitBulkEdit();
    },
    onError: (error: any) => {
      Alert.alert("Error", error?.message || "Failed to reassign tasks.");
    },
  });

  const batchDuplicate = useMutation({
    mutationFn: (targetDate: string) =>
      api.tasks.batchDuplicate(Array.from(selectedTaskIds), targetDate),
    onSuccess: () => {
      queryClient.refetchQueries({ queryKey: ["tasks", householdId] });
      setShowDuplicatePicker(false);
      exitBulkEdit();
      Alert.alert("Done", "Tasks duplicated successfully.");
    },
    onError: (error: any) => {
      Alert.alert("Error", error?.message || "Failed to duplicate tasks.");
    },
  });

  const handleBulkComplete = () => {
    if (selectedTaskIds.size === 0) return;
    Alert.alert(
      "Mark Complete",
      `Mark ${selectedTaskIds.size} task${selectedTaskIds.size > 1 ? "s" : ""} as complete?`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Complete", onPress: () => batchComplete.mutate() },
      ]
    );
  };

  const handleBulkDelete = () => {
    if (selectedTaskIds.size === 0) return;
    Alert.alert(
      "Delete Tasks",
      `Delete ${selectedTaskIds.size} task${selectedTaskIds.size > 1 ? "s" : ""}? This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => batchDelete.mutate() },
      ]
    );
  };

  const goToPreviousDay = () => { exitBulkEdit(); setSelectedDate(subDays(selectedDate, 1)); };
  const goToNextDay = () => { exitBulkEdit(); setSelectedDate(addDays(selectedDate, 1)); };
  const goToToday = () => { exitBulkEdit(); setSelectedDate(new Date()); };

  const parentAName = household?.parentAName || household?.parent_a_name || "Mom";
  const parentBName = household?.parentBName || household?.parent_b_name || "Dad";

  const ROLE_COLORS: Record<string, string> = {
    mom: "#E88BA7",
    dad: "#5B8DEF",
    parent: "#8FAE8B",
    caregiver: "#9B8BB8",
    nanny: "#F5B971",
    grandparent: "#C4A484",
    other: "#9CA3AF",
    "parent-a": "#E88BA7",
    "parent-b": "#5B8DEF",
  };

  const getAssigneeInfo = (task: any) => {
    const assigneeId = task.assigneeId || task.assignee_id || task.assignee;
    if (assigneeId === "parent-a") return { name: parentAName, role: "mom" };
    if (assigneeId === "parent-b") return { name: parentBName, role: "dad" };
    const member = members.find(
      (m: any) => m.id === assigneeId || m.userId === assigneeId || m.user_id === assigneeId
    );
    if (member) {
      return { name: member.displayName || member.display_name || member.name, role: member.role || "other" };
    }
    return { name: assigneeId || "", role: "other" };
  };

  const now = new Date();
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();

  const allTemplates = [
    ...ALL_STAGE_TEMPLATES,
    ...SPECIAL_TEMPLATES,
  ];

  const toggleSectionCollapse = (section: string) => {
    setCollapsedSections((prev) => {
      const next = new Set(prev);
      if (next.has(section)) {
        next.delete(section);
      } else {
        next.add(section);
      }
      return next;
    });
  };

  const renderSectionWithNow = (sectionTasks: any[], section: string) => {
    const meta = sectionMeta[section];
    if (!meta) return null;

    const isCurrentSection = meta.hasNow;

    return (
      <View style={{ gap: 0 }}>
        {isCurrentSection && <NowIndicator />}
        {sectionTasks.map((task: any, idx: number) => {
          return (
            <React.Fragment key={task.id}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                {bulkEditMode && (
                  <TouchableOpacity
                    onPress={() => toggleBulkSelect(task.id)}
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      borderWidth: 2,
                      borderColor: selectedTaskIds.has(task.id) ? colors.accent : (isDark ? "#555" : "#d4d0cc"),
                      backgroundColor: selectedTaskIds.has(task.id) ? colors.accent : "transparent",
                      alignItems: "center",
                      justifyContent: "center",
                      marginRight: 8,
                    }}
                  >
                    {selectedTaskIds.has(task.id) && (
                      <Ionicons name="checkmark" size={14} color="white" />
                    )}
                  </TouchableOpacity>
                )}
                <View style={{ flex: 1 }}>
                  <TaskCard
                    task={task}
                    members={members}
                    parentAName={parentAName}
                    parentBName={parentBName}
                    onPress={() => bulkEditMode ? toggleBulkSelect(task.id) : setSelectedTask(task)}
                    onToggleComplete={readOnly || bulkEditMode ? undefined : () => handleToggleComplete(task)}
                    isNextUp={task.id === firstUpcomingId}
                  />
                </View>
              </View>
            </React.Fragment>
          );
        })}
      </View>
    );
  };

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: isDark ? colors.bg : "#FAF6F1" }}
      edges={["top", "left", "right"]}
    >
      {/* Header */}
      <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 4 }}>
        {bulkEditMode ? (
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <TouchableOpacity onPress={exitBulkEdit} style={{ padding: 8 }}>
              <Text style={{ fontSize: 16, color: colors.accent, fontWeight: "600" }}>Cancel</Text>
            </TouchableOpacity>
            <Text style={{ fontSize: 17, fontWeight: "700", color: colors.text }}>
              {selectedTaskIds.size} selected
            </Text>
            <TouchableOpacity onPress={selectedTaskIds.size === filteredTasks.length ? () => setSelectedTaskIds(new Set()) : selectAll} style={{ padding: 8 }}>
              <Text style={{ fontSize: 14, color: colors.accent, fontWeight: "600" }}>
                {selectedTaskIds.size === filteredTasks.length ? "Deselect All" : "Select All"}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              {/* Baby avatar */}
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 14,
                  overflow: "hidden",
                  shadowColor: "#E8A87C",
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.3,
                  shadowRadius: 12,
                }}
              >
                {(household?.baby_photo_url || household?.babyPhotoUrl) ? (
                  <Image
                    source={{ uri: household.baby_photo_url || household.babyPhotoUrl }}
                    style={{ width: 44, height: 44 }}
                  />
                ) : (
                  <View style={{
                    width: 44,
                    height: 44,
                    backgroundColor: "#E8A87C",
                    alignItems: "center",
                    justifyContent: "center",
                  }}>
                    <Text style={{ fontSize: 22 }}>👶</Text>
                  </View>
                )}
              </View>

              <TouchableOpacity onPress={goToToday}>
                <Text style={{ fontSize: 20, fontWeight: "700", color: isDark ? colors.text : "#2d2926", letterSpacing: -0.4 }}>
                  {isToday(selectedDate) ? "Today" : format(selectedDate, "EEEE")}
                </Text>
                <Text style={{ fontSize: 12.5, color: "#8a857f", marginTop: -1 }}>
                  {format(selectedDate, "MMM d, yyyy")} · {format(selectedDate, "EEEE")}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: "row", gap: 8 }}>
              {/* Date navigation */}
              <TouchableOpacity
                onPress={goToPreviousDay}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 12,
                  backgroundColor: isDark ? colors.cardAlt : "rgba(255,255,255,0.6)",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="chevron-back" size={18} color={isDark ? colors.textSecondary : "#7a756f"} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={goToNextDay}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 12,
                  backgroundColor: isDark ? colors.cardAlt : "rgba(255,255,255,0.6)",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="chevron-forward" size={18} color={isDark ? colors.textSecondary : "#7a756f"} />
              </TouchableOpacity>

              {/* Notifications */}
              <TouchableOpacity
                onPress={() => navigation.navigate("Notifications")}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 12,
                  backgroundColor: isDark ? colors.cardAlt : "rgba(255,255,255,0.6)",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <View>
                  <Ionicons name="notifications-outline" size={18} color={isDark ? colors.textSecondary : "#7a756f"} />
                  {unreadCount > 0 && (
                    <View style={{
                      position: "absolute", top: -4, right: -6,
                      backgroundColor: "#EF4444", borderRadius: 8,
                      minWidth: 16, height: 16,
                      justifyContent: "center", alignItems: "center",
                      paddingHorizontal: 4,
                    }}>
                      <Text style={{ color: "white", fontSize: 10, fontWeight: "700" }}>
                        {unreadCount > 9 ? "9+" : unreadCount}
                      </Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>

              {/* Menu button */}
              <TouchableOpacity
                onPress={() => setShowTopMenu(true)}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 12,
                  backgroundColor: isDark ? colors.cardAlt : "rgba(255,255,255,0.6)",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="ellipsis-horizontal" size={18} color={isDark ? colors.textSecondary : "#7a756f"} />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Progress Summary Card */}
        {!bulkEditMode && todayTasks.length > 0 && (
          <View
            style={{
              padding: 14,
              paddingHorizontal: 16,
              backgroundColor: isDark ? `${colors.card}80` : "rgba(255,255,255,0.5)",
              borderRadius: 16,
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
              marginBottom: 14,
            }}
          >
            <DayProgress done={progressInfo.done} total={progressInfo.total} isDark={isDark} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13.5, fontWeight: "600", color: isDark ? colors.text : "#2d2926" }}>
                {progressInfo.message}
              </Text>
              <Text style={{ fontSize: 12, color: isDark ? colors.textMuted : "#8a857f", marginTop: 1 }}>
                {progressInfo.nextInfo}
              </Text>
            </View>
          </View>
        )}

        {/* Filter chips — single row */}
        {!bulkEditMode && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6, paddingBottom: 2 }}
          >
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  onPress={() => { setSelectedTaskIds(new Set()); setSelectedCategory(selectedCategory === cat.id ? "all" : cat.id); }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 5,
                    paddingHorizontal: 14,
                    paddingVertical: 7,
                    borderRadius: 20,
                    backgroundColor: active
                      ? (isDark ? colors.text : "#2d2926")
                      : (isDark ? colors.cardAlt : "rgba(255,255,255,0.6)"),
                  }}
                >
                  {cat.icon && <Text style={{ fontSize: 13 }}>{cat.icon}</Text>}
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: "500",
                      color: active ? (isDark ? colors.bg : "#fff") : (isDark ? colors.textSecondary : "#7a756f"),
                    }}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}

          </ScrollView>
        )}
      </View>

      {/* Main scrollable content */}
      <ScrollView
        style={{ flex: 1, paddingHorizontal: 20, marginTop: 12 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {viewMode === "timeline" ? (
          <View style={{
            backgroundColor: isDark ? colors.card : "white",
            borderRadius: 12,
            borderWidth: 1,
            borderColor: isDark ? colors.border : "rgba(0,0,0,0.06)",
            overflow: "hidden",
          }}>
            <View style={{ flexDirection: "row" }}>
              <View style={{ width: 56, backgroundColor: isDark ? colors.cardAlt : "#f8f5f0", borderRightWidth: 1, borderRightColor: isDark ? colors.border : "rgba(0,0,0,0.06)" }}>
                {HOURS.map((hour) => (
                  <View
                    key={hour}
                    style={{
                      height: 80,
                      justifyContent: "flex-start",
                      alignItems: "flex-end",
                      paddingRight: 6,
                      paddingTop: 2,
                    }}
                  >
                    <Text style={{
                      fontSize: 11,
                      fontWeight: "500",
                      color: hour === currentHour ? colors.accent : colors.textMuted,
                    }}>
                      {`${String(hour).padStart(2, "0")}:00`}
                    </Text>
                  </View>
                ))}
              </View>

              <View style={{ flex: 1, position: "relative" }}>
                {HOURS.map((hour) => {
                  const hourTasks = filteredTasks.filter((t: any) => {
                    const timeStr = t.startTime || t.start_time || "00:00";
                    const [h] = timeStr.split(":").map(Number);
                    return h === hour;
                  });

                  return (
                    <View
                      key={hour}
                      style={{
                        height: 80,
                        borderBottomWidth: 1,
                        borderBottomColor: isDark ? colors.border : "rgba(0,0,0,0.04)",
                        backgroundColor: hour === currentHour ? `${colors.accent}10` : "transparent",
                      }}
                    >
                      {hourTasks.map((task: any, idx: number) => {
                        const taskType = task.taskType || task.task_type || "custom";
                        const taskInfo = TASK_TYPES[taskType] || TASK_TYPES.custom;
                        const isCompleted = task.status === "completed";
                        const timeStr = task.startTime || task.start_time || "00:00";
                        const [, mins] = timeStr.split(":").map(Number);
                        const topOffset = (mins / 60) * 80;
                        const assigneeInfo = getAssigneeInfo(task);
                        const roleColor = ROLE_COLORS[assigneeInfo.role] || ROLE_COLORS.other;

                        const apiUrl = getApiUrl();
                        const taskPhotos: string[] = (() => {
                          const urls: string[] = [];
                          const toUrl = (path: string) => {
                            if (path.startsWith("http")) return path;
                            if (path.startsWith("/objects/")) return `${apiUrl}${path}`;
                            const cleanPath = path.startsWith("/") ? path : `/${path}`;
                            return `${apiUrl}/objects${cleanPath}`;
                          };
                          const rawPhotos = task.photos;
                          if (rawPhotos) {
                            try {
                              const parsed = typeof rawPhotos === "string" ? JSON.parse(rawPhotos) : rawPhotos;
                              if (Array.isArray(parsed)) {
                                parsed.forEach((p: any) => {
                                  if (typeof p === "string") urls.push(toUrl(p));
                                  else if (p?.objectPath) urls.push(toUrl(p.objectPath));
                                });
                              }
                            } catch {}
                          }
                          if (urls.length === 0 && (task.photoUrl || task.photo_url)) {
                            urls.push(toUrl(task.photoUrl || task.photo_url));
                          }
                          return urls;
                        })();
                        const hasPhoto = taskPhotos.length > 0;
                        const itemHeight = hasPhoto
                          ? Math.max(((task.duration || 30) / 60) * 80, 56)
                          : hourTasks.length > 2 ? 22 : hourTasks.length > 1 ? 28 : Math.max(((task.duration || 30) / 60) * 80, 32);
                        const adjustedTop = hourTasks.length > 1 ? topOffset + idx * (itemHeight + 2) : topOffset;

                        return (
                          <TouchableOpacity
                            key={task.id}
                            onPress={() => setSelectedTask(task)}
                            activeOpacity={0.7}
                            style={{
                              position: "absolute",
                              left: 4 + idx * 4,
                              right: 4,
                              top: adjustedTop,
                              minHeight: itemHeight,
                              borderRadius: 8,
                              paddingHorizontal: 8,
                              paddingVertical: hasPhoto ? 6 : 3,
                              borderLeftWidth: 3,
                              borderLeftColor: roleColor,
                              backgroundColor: `${roleColor}20`,
                              opacity: isCompleted ? 0.6 : 1,
                              zIndex: 10 + idx,
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 6,
                              overflow: "hidden",
                            }}
                          >
                            <Text style={{ fontSize: hasPhoto ? 16 : 13 }}>{taskInfo.icon}</Text>
                            <View style={{ flex: 1, justifyContent: "center" }}>
                              <Text
                                numberOfLines={1}
                                style={{
                                  fontSize: hasPhoto ? 13 : 11,
                                  fontWeight: "600",
                                  color: isDark ? colors.text : "#2d2926",
                                  textDecorationLine: isCompleted ? "line-through" : "none",
                                }}
                              >
                                {task.title || taskInfo.label}
                              </Text>
                              {hasPhoto && (
                                <Text
                                  numberOfLines={1}
                                  style={{
                                    fontSize: 10,
                                    color: isDark ? colors.textMuted : "#8a857f",
                                    marginTop: 1,
                                  }}
                                >
                                  {timeStr} · {task.notes ? task.notes.substring(0, 30) : taskInfo.label}
                                </Text>
                              )}
                            </View>
                            {hasPhoto && (
                              <Image
                                source={{ uri: taskPhotos[0] }}
                                style={{
                                  width: 40,
                                  height: 40,
                                  borderRadius: 6,
                                  backgroundColor: isDark ? colors.cardAlt : "#f0ece6",
                                }}
                              />
                            )}
                            {isCompleted && (
                              <View style={{
                                width: 16,
                                height: 16,
                                borderRadius: 8,
                                backgroundColor: "#7BC67E",
                                alignItems: "center",
                                justifyContent: "center",
                              }}>
                                <Text style={{ color: "white", fontSize: 9, fontWeight: "700" }}>✓</Text>
                              </View>
                            )}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  );
                })}

                {isToday(selectedDate) && (
                  <View
                    style={{
                      position: "absolute",
                      left: 0,
                      right: 0,
                      top: currentHour * 80 + (currentMinute / 60) * 80,
                      height: 2,
                      backgroundColor: "#EF4444",
                      zIndex: 100,
                    }}
                  >
                    <View
                      style={{
                        position: "absolute",
                        left: -3,
                        top: -4,
                        width: 10,
                        height: 10,
                        borderRadius: 5,
                        backgroundColor: "#EF4444",
                      }}
                    />
                  </View>
                )}
              </View>
            </View>
          </View>
        ) : (
          <>
            {Object.entries(groupedTasks).map(([section, sectionTasks]) => {
              if (sectionTasks.length === 0) return null;

              const meta = sectionMeta[section];
              const isCollapsed = collapsedSections.has(section);

              return (
                <View key={section} style={{ marginBottom: 16 }}>
                  {/* Section Header */}
                  <TouchableOpacity
                    onPress={() => toggleSectionCollapse(section)}
                    activeOpacity={0.7}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      paddingVertical: 8,
                      paddingHorizontal: 4,
                    }}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: "700",
                          color: isDark ? colors.text : "#2d2926",
                          textTransform: "uppercase",
                          letterSpacing: 1,
                        }}
                      >
                        {section}
                      </Text>
                      {meta?.allDone && (
                        <View
                          style={{
                            backgroundColor: "#7BC67E18",
                            paddingHorizontal: 8,
                            paddingVertical: 2,
                            borderRadius: 6,
                          }}
                        >
                          <Text style={{ fontSize: 11, fontWeight: "600", color: "#7BC67E" }}>
                            {meta.doneCount} done
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text
                      style={{
                        fontSize: 14,
                        color: "#b5b0ab",
                        transform: [{ rotate: isCollapsed ? "-90deg" : "0deg" }],
                      }}
                    >
                      ▾
                    </Text>
                  </TouchableOpacity>

                  {/* Section Content */}
                  {!isCollapsed && renderSectionWithNow(sectionTasks, section)}
                </View>
              );
            })}

            {filteredTasks.length === 0 && (
              <View style={{ alignItems: "center", paddingTop: 40 }}>
                <Text style={{ fontSize: 40, marginBottom: 12 }}>📋</Text>
                <Text style={{ fontSize: 16, fontWeight: "600", color: isDark ? colors.text : "#2d2926" }}>
                  No tasks yet
                </Text>
                <Text style={{ fontSize: 14, color: "#8a857f", marginTop: 4, textAlign: "center" }}>
                  Tap + to add a task or use a template
                </Text>
              </View>
            )}
          </>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Bulk edit bar or FAB */}
      {bulkEditMode ? (
        <View style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          backgroundColor: isDark ? colors.card : "rgba(250,246,241,0.95)",
          borderTopWidth: 1,
          borderTopColor: isDark ? colors.border : "rgba(0,0,0,0.05)",
          paddingVertical: 12,
          paddingHorizontal: 20,
          paddingBottom: 30,
          flexDirection: "row",
          justifyContent: "space-around",
          alignItems: "center",
        }}>
          <TouchableOpacity
            onPress={handleBulkComplete}
            disabled={selectedTaskIds.size === 0}
            style={{ alignItems: "center", opacity: selectedTaskIds.size === 0 ? 0.4 : 1 }}
          >
            <View style={{
              width: 44, height: 44, borderRadius: 22,
              backgroundColor: "#22C55E20",
              alignItems: "center", justifyContent: "center",
            }}>
              <Ionicons name="checkmark-circle" size={24} color="#22C55E" />
            </View>
            <Text style={{ fontSize: 11, color: "#8a857f", marginTop: 4 }}>Complete</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              if (selectedTaskIds.size === 0) return;
              setShowReassignSheet(true);
            }}
            disabled={selectedTaskIds.size === 0}
            style={{ alignItems: "center", opacity: selectedTaskIds.size === 0 ? 0.4 : 1 }}
          >
            <View style={{
              width: 44, height: 44, borderRadius: 22,
              backgroundColor: `${colors.accent}20`,
              alignItems: "center", justifyContent: "center",
            }}>
              <Ionicons name="people" size={24} color={colors.accent} />
            </View>
            <Text style={{ fontSize: 11, color: "#8a857f", marginTop: 4 }}>Reassign</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              if (selectedTaskIds.size === 0) return;
              setDuplicateTargetDate(addDays(selectedDate, 1));
              setShowDuplicatePicker(true);
            }}
            disabled={selectedTaskIds.size === 0}
            style={{ alignItems: "center", opacity: selectedTaskIds.size === 0 ? 0.4 : 1 }}
          >
            <View style={{
              width: 44, height: 44, borderRadius: 22,
              backgroundColor: "#8B5CF620",
              alignItems: "center", justifyContent: "center",
            }}>
              <Ionicons name="copy" size={24} color="#8B5CF6" />
            </View>
            <Text style={{ fontSize: 11, color: "#8a857f", marginTop: 4 }}>Duplicate</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleBulkDelete}
            disabled={selectedTaskIds.size === 0}
            style={{ alignItems: "center", opacity: selectedTaskIds.size === 0 ? 0.4 : 1 }}
          >
            <View style={{
              width: 44, height: 44, borderRadius: 22,
              backgroundColor: "#EF444420",
              alignItems: "center", justifyContent: "center",
            }}>
              <Ionicons name="trash" size={24} color="#EF4444" />
            </View>
            <Text style={{ fontSize: 11, color: "#8a857f", marginTop: 4 }}>Delete</Text>
          </TouchableOpacity>
        </View>
      ) : readOnly ? null : (
        <TouchableOpacity
          style={{
            position: "absolute",
            bottom: 80,
            right: 20,
            width: 52,
            height: 52,
            borderRadius: 16,
            backgroundColor: "#E8A87C",
            alignItems: "center",
            justifyContent: "center",
            shadowColor: "#E8A87C",
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.4,
            shadowRadius: 24,
            elevation: 8,
          }}
          onPress={() => setShowQuickAdd(true)}
        >
          <Text style={{ fontSize: 24, color: "white", fontWeight: "300" }}>+</Text>
        </TouchableOpacity>
      )}

      <QuickAddSheet
        visible={showQuickAdd && !readOnly} householdId={householdId}
        onClose={() => setShowQuickAdd(false)}
        onAdd={(data) => createTask.mutateAsync(data)}
        members={members}
        tasks={tasks}
        defaultStatus="upcoming"
      />

      <TaskDetailSheet
        task={selectedTask}
        visible={!!selectedTask} readOnly={readOnly}
        onClose={() => setSelectedTask(null)}
        members={members}
        parentAName={parentAName}
        parentBName={parentBName}
        householdId={householdId}
      />

      {/* Top-right menu dropdown */}
      <Modal
        visible={showTopMenu}
        transparent
        animationType="fade"
        onRequestClose={() => setShowTopMenu(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setShowTopMenu(false)}
          style={{ flex: 1 }}
        />
        <View
          style={{
            position: "absolute",
            top: 100,
            right: 20,
            backgroundColor: isDark ? colors.card : "white",
            borderRadius: 14,
            paddingVertical: 6,
            minWidth: 200,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.15,
            shadowRadius: 20,
            elevation: 10,
            borderWidth: 1,
            borderColor: isDark ? colors.border : "rgba(0,0,0,0.06)",
          }}>
            <Text style={{
              fontSize: 11,
              fontWeight: "600",
              color: isDark ? colors.textMuted : "#8a857f",
              textTransform: "uppercase",
              letterSpacing: 0.5,
              paddingHorizontal: 16,
              paddingTop: 10,
              paddingBottom: 6,
            }}>View</Text>
            <TouchableOpacity
              onPress={() => { setViewMode("list"); setShowTopMenu(false); }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                paddingHorizontal: 16,
                paddingVertical: 11,
              }}
            >
              <Ionicons name="list" size={18} color={viewMode === "list" ? (isDark ? colors.accent : "#8FAE8B") : (isDark ? colors.textSecondary : "#7a756f")} />
              <Text style={{
                fontSize: 15,
                fontWeight: viewMode === "list" ? "600" : "400",
                color: viewMode === "list" ? (isDark ? colors.accent : "#8FAE8B") : (isDark ? colors.text : "#2d2926"),
              }}>Task List</Text>
              {viewMode === "list" && (
                <Ionicons name="checkmark" size={16} color={isDark ? colors.accent : "#8FAE8B"} style={{ marginLeft: "auto" }} />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => { setViewMode("timeline"); setShowTopMenu(false); }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                paddingHorizontal: 16,
                paddingVertical: 11,
              }}
            >
              <Ionicons name="time" size={18} color={viewMode === "timeline" ? (isDark ? colors.accent : "#8FAE8B") : (isDark ? colors.textSecondary : "#7a756f")} />
              <Text style={{
                fontSize: 15,
                fontWeight: viewMode === "timeline" ? "600" : "400",
                color: viewMode === "timeline" ? (isDark ? colors.accent : "#8FAE8B") : (isDark ? colors.text : "#2d2926"),
              }}>Timeline</Text>
              {viewMode === "timeline" && (
                <Ionicons name="checkmark" size={16} color={isDark ? colors.accent : "#8FAE8B"} style={{ marginLeft: "auto" }} />
              )}
            </TouchableOpacity>

            <View style={{
              height: 1,
              backgroundColor: isDark ? colors.border : "rgba(0,0,0,0.06)",
              marginVertical: 6,
              marginHorizontal: 16,
            }} />

            <TouchableOpacity
              disabled={readOnly} onPress={() => { setShowTopMenu(false); setShowTemplateSheet(true); }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                paddingHorizontal: 16,
                paddingVertical: 11,
              }}
            >
              <Ionicons name="calendar-outline" size={18} color={isDark ? colors.textSecondary : "#7a756f"} />
              <Text style={{ fontSize: 15, color: isDark ? colors.text : "#2d2926" }}>Templates</Text>
            </TouchableOpacity>

            {!readOnly && todayTasks.length > 0 && (
              <>
                <TouchableOpacity
                  onPress={() => { setShowTopMenu(false); setShowSaveTemplate(true); }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    paddingHorizontal: 16,
                    paddingVertical: 11,
                  }}
                >
                  <Ionicons name="save-outline" size={18} color={isDark ? colors.textSecondary : "#7a756f"} />
                  <Text style={{ fontSize: 15, color: isDark ? colors.text : "#2d2926" }}>Save as Template</Text>
                </TouchableOpacity>

                <View style={{
                  height: 1,
                  backgroundColor: isDark ? colors.border : "rgba(0,0,0,0.06)",
                  marginVertical: 6,
                  marginHorizontal: 16,
                }} />

                <TouchableOpacity
                  onPress={() => { setShowTopMenu(false); setBulkEditMode(true); }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    paddingHorizontal: 16,
                    paddingVertical: 11,
                    paddingBottom: 12,
                  }}
                >
                  <Ionicons name="create-outline" size={18} color={isDark ? colors.textSecondary : "#7a756f"} />
                  <Text style={{ fontSize: 15, color: isDark ? colors.text : "#2d2926" }}>Bulk Edit</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
      </Modal>

      {/* Template Sheet Modal */}
      <Modal
        visible={showTemplateSheet}
        transparent
        animationType="slide"
        onRequestClose={() => { setShowTemplateSheet(false); setPreviewTemplate(null); setTemplatePriorityFilter("all"); }}
      >
        <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: "flex-end" }}>
          <View style={{
            backgroundColor: isDark ? colors.card : "#FAF6F1",
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            maxHeight: "85%",
            paddingTop: 16,
          }}>
            <View style={{ alignItems: "center", marginBottom: 12 }}>
              <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: isDark ? colors.borderStrong : "#d4d0cc" }} />
            </View>

            {previewTemplate ? (
              <>
                <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 20, marginBottom: 12 }}>
                  <TouchableOpacity onPress={() => { setPreviewTemplate(null); setTemplatePriorityFilter("all"); }} style={{ marginRight: 12 }}>
                    <Ionicons name="arrow-back" size={22} color={isDark ? colors.text : "#2d2926"} />
                  </TouchableOpacity>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 17, fontWeight: "600", color: isDark ? colors.text : "#2d2926" }}>{previewTemplate.icon} {previewTemplate.name.split("(")[0].trim()}</Text>
                    <Text style={{ fontSize: 12, color: "#8a857f", marginTop: 2 }}>{previewTemplate.tasks?.length || 0} tasks</Text>
                  </View>
                  <TouchableOpacity onPress={() => { setShowTemplateSheet(false); setPreviewTemplate(null); setTemplatePriorityFilter("all"); }}>
                    <Ionicons name="close" size={24} color="#8a857f" />
                  </TouchableOpacity>
                </View>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ paddingHorizontal: 20, marginBottom: 12 }} contentContainerStyle={{ gap: 8 }}>
                  {[
                    { id: "all", label: "All", count: previewTemplate.tasks?.length || 0 },
                    ...Object.entries(PRIORITY_CONFIG).map(([key, config]: [string, any]) => ({
                      id: key,
                      label: config.label,
                      color: config.color,
                      icon: config.icon,
                      count: (previewTemplate.tasks || []).filter((t: any) => (t.priority || "default") === key).length,
                    })),
                  ].filter((f: any) => f.id === "all" || f.count > 0).map((filter: any) => (
                    <TouchableOpacity
                      key={filter.id}
                      onPress={() => setTemplatePriorityFilter(templatePriorityFilter === filter.id ? "all" : filter.id)}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        paddingHorizontal: 12,
                        paddingVertical: 6,
                        borderRadius: 16,
                        backgroundColor: templatePriorityFilter === filter.id
                          ? (filter.color || colors.accent)
                          : `${filter.color || colors.accent}18`,
                        gap: 4,
                      }}
                    >
                      {filter.icon && <Text style={{ fontSize: 10 }}>{filter.icon}</Text>}
                      <Text style={{
                        fontSize: 12,
                        fontWeight: "600",
                        color: templatePriorityFilter === filter.id ? "white" : (filter.color || (isDark ? colors.text : "#2d2926")),
                      }}>
                        {filter.label}
                      </Text>
                      <Text style={{
                        fontSize: 11,
                        fontWeight: "500",
                        color: templatePriorityFilter === filter.id ? "rgba(255,255,255,0.8)" : (filter.color || "#8a857f"),
                      }}>
                        {filter.count}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <ScrollView style={{ paddingHorizontal: 20 }}>
                  {(previewTemplate.tasks || [])
                    .filter((task: any) => templatePriorityFilter === "all" || (task.priority || "default") === templatePriorityFilter)
                    .sort((a: any, b: any) => (a.time || "00:00").localeCompare(b.time || "00:00"))
                    .map((task: any, idx: number) => {
                      const pKey = (task.priority || "default") as keyof typeof PRIORITY_CONFIG;
                      const pc = PRIORITY_CONFIG[pKey] || PRIORITY_CONFIG.default;
                      return (
                        <View key={idx} style={{
                          flexDirection: "row",
                          alignItems: "center",
                          paddingVertical: 10,
                          paddingHorizontal: 12,
                          marginBottom: 4,
                          borderRadius: 10,
                          backgroundColor: isDark ? colors.bg : "rgba(255,255,255,0.6)",
                          borderLeftWidth: 3,
                          borderLeftColor: pc.color,
                        }}>
                          <Text style={{ fontSize: 12, color: "#8a857f", width: 44, fontWeight: "500" }}>{task.time || task.start_time || task.startTime}</Text>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 14, fontWeight: "500", color: isDark ? colors.text : "#2d2926" }}>{task.title}</Text>
                            {task.notes ? <Text style={{ fontSize: 11, color: "#8a857f", marginTop: 1 }} numberOfLines={1}>{task.notes}</Text> : null}
                          </View>
                          <View style={{
                            paddingHorizontal: 6,
                            paddingVertical: 2,
                            borderRadius: 4,
                            backgroundColor: pc.bgColor,
                          }}>
                            <Text style={{ fontSize: 9, fontWeight: "700", color: pc.color }}>{pc.label.toUpperCase()}</Text>
                          </View>
                        </View>
                      );
                    })}
                  <View style={{ height: 20 }} />
                </ScrollView>

                <View style={{ paddingHorizontal: 20, paddingVertical: 14, borderTopWidth: 1, borderTopColor: isDark ? colors.border : "rgba(0,0,0,0.05)" }}>
                  <TouchableOpacity
                    onPress={() => {
                      Alert.alert(
                        "Apply Template",
                        `Apply "${previewTemplate.name}" to ${format(selectedDate, "MMMM d")}? Only missing tasks will be added. Your logs stay in place.`,
                        [
                          { text: "Cancel", style: "cancel" },
                          { text: "Apply", onPress: () => { applyTemplate.mutate({...previewTemplate, tasks:previewTemplate.tasks.filter((t:any)=>templatePriorityFilter==="all"||(t.priority||"default")===templatePriorityFilter)}); setPreviewTemplate(null); setTemplatePriorityFilter("all"); } },
                        ]
                      );
                    }}
                    style={{
                      backgroundColor: colors.accent,
                      borderRadius: 12,
                      paddingVertical: 14,
                      alignItems: "center",
                    }}
                  >
                    <Text style={{ color: "white", fontWeight: "600", fontSize: 15 }}>Apply to {format(selectedDate, "MMMM d")}</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, marginBottom: 16 }}>
                  <Text style={{ fontSize: 18, fontWeight: "600", color: isDark ? colors.text : "#2d2926" }}>Apply Template</Text>
                  <TouchableOpacity onPress={() => setShowTemplateSheet(false)}>
                    <Ionicons name="close" size={24} color="#8a857f" />
                  </TouchableOpacity>
                </View>

                <Text style={{ fontSize: 12, color: "#8a857f", paddingHorizontal: 20, marginBottom: 4 }}>
                  Tap a template to preview its tasks and priorities
                </Text>

                <ScrollView style={{ paddingHorizontal: 20 }}>
                  <Text style={{ fontSize: 13, fontWeight: "600", color: "#8a857f", marginTop: 16, marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.5 }}>
                    Age-Based Templates
                  </Text>
                  {allTemplates.map((template: any) => {
                    const tTasks = template.tasks || [];
                    const topCount = tTasks.filter((t: any) => t.priority === "top").length;
                    const defaultCount = tTasks.filter((t: any) => !t.priority || t.priority === "default").length;
                    const flexCount = tTasks.filter((t: any) => t.priority === "flex").length;
                    return (
                      <TouchableOpacity
                        key={template.id}
                        onPress={() => setPreviewTemplate(template)}
                        style={{
                          backgroundColor: isDark ? colors.bg : "rgba(255,255,255,0.6)",
                          borderRadius: 12,
                          padding: 14,
                          marginBottom: 10,
                        }}
                      >
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                          <Text style={{ fontSize: 28 }}>{template.icon}</Text>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 14, fontWeight: "600", color: isDark ? colors.text : "#2d2926" }}>
                              {template.name.split("(")[0].trim()}
                            </Text>
                            <Text style={{ fontSize: 12, color: "#8a857f", marginTop: 2 }}>
                              {tTasks.length} tasks
                            </Text>
                          </View>
                          <Ionicons name="chevron-forward" size={18} color="#b5b0ab" />
                        </View>
                        <View style={{ flexDirection: "row", marginTop: 8, marginLeft: 40, gap: 8 }}>
                          {topCount > 0 && (
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: PRIORITY_CONFIG.top.bgColor, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                              <Text style={{ fontSize: 8 }}>🔴</Text>
                              <Text style={{ fontSize: 10, fontWeight: "600", color: PRIORITY_CONFIG.top.color }}>{topCount}</Text>
                            </View>
                          )}
                          {defaultCount > 0 && (
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: PRIORITY_CONFIG.default.bgColor, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                              <Text style={{ fontSize: 8 }}>🟡</Text>
                              <Text style={{ fontSize: 10, fontWeight: "600", color: PRIORITY_CONFIG.default.color }}>{defaultCount}</Text>
                            </View>
                          )}
                          {flexCount > 0 && (
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: PRIORITY_CONFIG.flex.bgColor, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                              <Text style={{ fontSize: 8 }}>🟢</Text>
                              <Text style={{ fontSize: 10, fontWeight: "600", color: PRIORITY_CONFIG.flex.color }}>{flexCount}</Text>
                            </View>
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  })}

                  {customTemplates.length > 0 && (
                    <>
                      <Text style={{ fontSize: 13, fontWeight: "600", color: "#8a857f", marginTop: 16, marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.5 }}>
                        My Templates
                      </Text>
                      {customTemplates.map((template: any) => (
                        <TouchableOpacity
                          key={template.id}
                          onPress={() => setPreviewTemplate(template)}
                          style={{
                            backgroundColor: isDark ? colors.bg : "rgba(255,255,255,0.6)",
                            borderRadius: 12,
                            padding: 14,
                            marginBottom: 10,
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 12,
                          }}
                        >
                          <Text style={{ fontSize: 28 }}>📋</Text>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 14, fontWeight: "600", color: isDark ? colors.text : "#2d2926" }}>
                              {template.name}
                            </Text>
                            <Text style={{ fontSize: 12, color: "#8a857f", marginTop: 2 }}>
                              {template.tasks?.length || 0} tasks
                            </Text>
                          </View>
                          <Ionicons name="chevron-forward" size={18} color="#b5b0ab" />
                        </TouchableOpacity>
                      ))}
                    </>
                  )}

                  <View style={{ height: 40 }} />
                </ScrollView>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* Save Template Modal */}
      <Modal
        visible={showSaveTemplate}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSaveTemplate(false)}
      >
        <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: "center", paddingHorizontal: 32 }}>
          <View style={{
            backgroundColor: isDark ? colors.card : "#FAF6F1",
            borderRadius: 16,
            padding: 24,
          }}>
            <Text style={{ fontSize: 18, fontWeight: "600", color: isDark ? colors.text : "#2d2926", marginBottom: 4 }}>
              Save as Template
            </Text>
            <Text style={{ fontSize: 13, color: "#8a857f", marginBottom: 16 }}>
              Save today's {todayTasks.length} tasks as a reusable template
            </Text>

            <View style={{
              backgroundColor: isDark ? colors.inputBg : "rgba(255,255,255,0.6)",
              borderRadius: 10,
              borderWidth: 1,
              borderColor: isDark ? colors.inputBorder : "rgba(0,0,0,0.06)",
              paddingHorizontal: 14,
              paddingVertical: 12,
              marginBottom: 20,
            }}>
              <TextInput
                style={{ fontSize: 16, color: isDark ? colors.text : "#2d2926" }}
                placeholder="Template name"
                placeholderTextColor="#b5b0ab"
                value={templateName}
                onChangeText={setTemplateName}
              />
            </View>

            <View style={{ flexDirection: "row", gap: 12 }}>
              <TouchableOpacity
                onPress={() => { setShowSaveTemplate(false); setTemplateName(""); }}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: isDark ? colors.borderStrong : "rgba(0,0,0,0.08)",
                  alignItems: "center",
                }}
              >
                <Text style={{ color: "#8a857f", fontWeight: "600" }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  if (!templateName.trim()) {
                    Alert.alert("Error", "Please enter a template name");
                    return;
                  }
                  saveAsTemplate.mutate(templateName.trim());
                }}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  borderRadius: 10,
                  backgroundColor: colors.accent,
                  alignItems: "center",
                }}
              >
                <Text style={{ color: "white", fontWeight: "600" }}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Reassign Modal */}
      <Modal
        visible={showReassignSheet}
        transparent
        animationType="slide"
        onRequestClose={() => setShowReassignSheet(false)}
      >
        <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: "flex-end" }}>
          <View style={{
            backgroundColor: isDark ? colors.card : "#FAF6F1",
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            paddingTop: 16,
            paddingBottom: 40,
          }}>
            <View style={{ alignItems: "center", marginBottom: 12 }}>
              <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: isDark ? colors.borderStrong : "#d4d0cc" }} />
            </View>

            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, marginBottom: 16 }}>
              <Text style={{ fontSize: 18, fontWeight: "600", color: isDark ? colors.text : "#2d2926" }}>
                Reassign {selectedTaskIds.size} task{selectedTaskIds.size !== 1 ? "s" : ""}
              </Text>
              <TouchableOpacity onPress={() => setShowReassignSheet(false)}>
                <Ionicons name="close" size={24} color="#8a857f" />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              onPress={() => batchReassign.mutate("parent-a")}
              style={{
                flexDirection: "row", alignItems: "center", gap: 12,
                paddingHorizontal: 20, paddingVertical: 14,
              }}
            >
              <View style={{
                width: 36, height: 36, borderRadius: 18,
                backgroundColor: ROLE_COLORS["parent-a"] + "30",
                alignItems: "center", justifyContent: "center",
              }}>
                <Text style={{ fontSize: 16 }}>👩</Text>
              </View>
              <Text style={{ fontSize: 16, color: isDark ? colors.text : "#2d2926" }}>{parentAName}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => batchReassign.mutate("parent-b")}
              style={{
                flexDirection: "row", alignItems: "center", gap: 12,
                paddingHorizontal: 20, paddingVertical: 14,
              }}
            >
              <View style={{
                width: 36, height: 36, borderRadius: 18,
                backgroundColor: ROLE_COLORS["parent-b"] + "30",
                alignItems: "center", justifyContent: "center",
              }}>
                <Text style={{ fontSize: 16 }}>👨</Text>
              </View>
              <Text style={{ fontSize: 16, color: isDark ? colors.text : "#2d2926" }}>{parentBName}</Text>
            </TouchableOpacity>

            {members.filter((m: any) => {
              const role = m.role || "";
              return role !== "mom" && role !== "dad";
            }).map((member: any) => (
              <TouchableOpacity
                key={member.id}
                onPress={() => batchReassign.mutate(member.id)}
                style={{
                  flexDirection: "row", alignItems: "center", gap: 12,
                  paddingHorizontal: 20, paddingVertical: 14,
                }}
              >
                <View style={{
                  width: 36, height: 36, borderRadius: 18,
                  backgroundColor: (ROLE_COLORS[member.role] || ROLE_COLORS.other) + "30",
                  alignItems: "center", justifyContent: "center",
                }}>
                  <Text style={{ fontSize: 16 }}>👤</Text>
                </View>
                <Text style={{ fontSize: 16, color: isDark ? colors.text : "#2d2926" }}>
                  {member.displayName || member.display_name || member.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>

      {/* Duplicate Picker Modal */}
      <Modal
        visible={showDuplicatePicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowDuplicatePicker(false)}
      >
        <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: "flex-end" }}>
          <View style={{
            backgroundColor: isDark ? colors.card : "#FAF6F1",
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            paddingTop: 16,
            paddingBottom: 40,
          }}>
            <View style={{ alignItems: "center", marginBottom: 12 }}>
              <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: isDark ? colors.borderStrong : "#d4d0cc" }} />
            </View>

            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, marginBottom: 16 }}>
              <Text style={{ fontSize: 18, fontWeight: "600", color: isDark ? colors.text : "#2d2926" }}>
                Duplicate {selectedTaskIds.size} task{selectedTaskIds.size !== 1 ? "s" : ""} to...
              </Text>
              <TouchableOpacity onPress={() => setShowDuplicatePicker(false)}>
                <Ionicons name="close" size={24} color="#8a857f" />
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 16, paddingVertical: 16 }}>
              <TouchableOpacity onPress={() => setDuplicateTargetDate(subDays(duplicateTargetDate, 1))}>
                <Ionicons name="chevron-back" size={28} color={colors.accent} />
              </TouchableOpacity>
              <Text style={{ fontSize: 18, fontWeight: "600", color: isDark ? colors.text : "#2d2926", minWidth: 160, textAlign: "center" }}>
                {isToday(duplicateTargetDate) ? "Today" : format(duplicateTargetDate, "EEE, MMM d")}
              </Text>
              <TouchableOpacity onPress={() => setDuplicateTargetDate(addDays(duplicateTargetDate, 1))}>
                <Ionicons name="chevron-forward" size={28} color={colors.accent} />
              </TouchableOpacity>
            </View>

            <View style={{ paddingHorizontal: 20, marginTop: 8 }}>
              <TouchableOpacity
                onPress={() => batchDuplicate.mutate(format(duplicateTargetDate, "yyyy-MM-dd"))}
                style={{
                  backgroundColor: "#8B5CF6",
                  borderRadius: 12,
                  paddingVertical: 14,
                  alignItems: "center",
                }}
              >
                <Text style={{ color: "white", fontSize: 16, fontWeight: "600" }}>
                  Duplicate to {isToday(duplicateTargetDate) ? "Today" : format(duplicateTargetDate, "MMM d")}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
