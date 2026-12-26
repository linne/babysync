import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Modal,
  Alert,
  ActivityIndicator,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format, isToday, isYesterday, subDays, addDays } from "date-fns";
import { Ionicons } from "@expo/vector-icons";
import { api, getApiUrl } from "../api/client";
import LogCard from "../components/LogCard";
import TaskDetailSheet from "../components/TaskDetailSheet";
import { useTheme } from "../contexts/ThemeContext";
import { launchCamera, uploadPhoto } from "../utils/photoUpload";

const TASK_TYPES: Record<string, { emoji: string; label: string; defaultDuration: number }> = {
  breastfeed: { emoji: "🤱", label: "Breastfeed", defaultDuration: 30 },
  "bottle-breastmilk": { emoji: "🍼", label: "Bottle (BM)", defaultDuration: 20 },
  "bottle-formula": { emoji: "🍼", label: "Bottle (Formula)", defaultDuration: 20 },
  solids: { emoji: "🥣", label: "Solids", defaultDuration: 30 },
  snack: { emoji: "🍌", label: "Snack", defaultDuration: 15 },
  "milk-popsicle": { emoji: "🧊", label: "Milk Popsicle", defaultDuration: 15 },
  nap: { emoji: "🌙", label: "Nap", defaultDuration: 90 },
  bedtime: { emoji: "🌟", label: "Bedtime", defaultDuration: 30 },
  "night-waking": { emoji: "🌜", label: "Night Waking", defaultDuration: 30 },
  "diaper-pee": { emoji: "💧", label: "Diaper (Pee)", defaultDuration: 5 },
  "diaper-poo": { emoji: "💩", label: "Diaper (Poo)", defaultDuration: 10 },
  "diaper-both": { emoji: "🧷", label: "Diaper (Both)", defaultDuration: 10 },
  bath: { emoji: "🛁", label: "Bath", defaultDuration: 20 },
  skincare: { emoji: "🧴", label: "Skincare", defaultDuration: 10 },
  medicine: { emoji: "💊", label: "Medicine", defaultDuration: 5 },
  vitamin: { emoji: "💧", label: "Vitamin", defaultDuration: 5 },
  doctor: { emoji: "👨‍⚕️", label: "Doctor", defaultDuration: 60 },
  "tummy-time": { emoji: "👶", label: "Tummy Time", defaultDuration: 15 },
  "sitting-time": { emoji: "🪑", label: "Sitting Time", defaultDuration: 15 },
  "bottle-exercises": { emoji: "🍼", label: "Bottle Exercises", defaultDuration: 10 },
  play: { emoji: "🎮", label: "Play", defaultDuration: 30 },
  reading: { emoji: "📚", label: "Reading", defaultDuration: 15 },
  outdoor: { emoji: "🌳", label: "Outdoor", defaultDuration: 45 },
  music: { emoji: "🎵", label: "Music", defaultDuration: 15 },
  pump: { emoji: "🥛", label: "Pump", defaultDuration: 20 },
  "prepare-pump": { emoji: "🧴", label: "Prepare Pump", defaultDuration: 5 },
  "bottle-wash": { emoji: "🧼", label: "Bottle Wash", defaultDuration: 15 },
  "prepare-bottle": { emoji: "🍼", label: "Prepare Bottle", defaultDuration: 10 },
  "baby-food-prep": { emoji: "🥕", label: "Baby Food Prep", defaultDuration: 30 },
  laundry: { emoji: "👕", label: "Laundry", defaultDuration: 30 },
  "meal-prep": { emoji: "🍳", label: "Meal Prep", defaultDuration: 30 },
  "family-breakfast": { emoji: "🍳", label: "Family Breakfast", defaultDuration: 30 },
  "family-lunch": { emoji: "🥗", label: "Family Lunch", defaultDuration: 45 },
  "family-dinner": { emoji: "🍽️", label: "Family Dinner", defaultDuration: 45 },
  "family-dinner-prep": { emoji: "👨‍🍳", label: "Dinner Prep", defaultDuration: 45 },
  "family-dinner-cleanup": { emoji: "🧹", label: "Dinner Cleanup", defaultDuration: 20 },
  groceries: { emoji: "🛒", label: "Groceries", defaultDuration: 60 },
  photo: { emoji: "📸", label: "Photo", defaultDuration: 0 },
  custom: { emoji: "📝", label: "Custom", defaultDuration: 30 },
};

const CATEGORIES = [
  { id: "all", label: "All", types: [] as string[] },
  { id: "feeding", label: "Feed", types: ["breastfeed", "bottle-breastmilk", "bottle-formula", "solids", "snack", "milk-popsicle"] },
  { id: "sleep", label: "Sleep", types: ["nap", "bedtime", "night-waking"] },
  { id: "hygiene", label: "Hygiene", types: ["diaper-pee", "diaper-poo", "diaper-both", "bath", "skincare"] },
  { id: "health", label: "Health", types: ["medicine", "vitamin", "doctor"] },
  { id: "development", label: "Dev", types: ["tummy-time", "sitting-time", "bottle-exercises", "play", "reading", "outdoor", "music"] },
  { id: "practical", label: "Chores", types: ["pump", "prepare-pump", "bottle-wash", "prepare-bottle", "baby-food-prep", "laundry", "meal-prep"] },
  { id: "family", label: "Family", types: ["family-breakfast", "family-lunch", "family-dinner", "family-dinner-prep", "family-dinner-cleanup", "groceries"] },
];

const ROLE_COLORS: Record<string, string> = {
  mom: "#E8A598",
  dad: "#8EB8D4",
  parent: "#8FAE8B",
  caregiver: "#9B8BB8",
  nanny: "#F5B971",
  grandparent: "#C4A484",
  other: "#9CA3AF",
};

export default function LogScreen() {
  const { colors } = useTheme();
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [selectedTask, setSelectedTask] = useState<any>(null);
  const selectedAssignee: string | null = null;
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [bulkEditMode, setBulkEditMode] = useState(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());
  const [showReassignSheet, setShowReassignSheet] = useState(false);
  const [showDuplicatePicker, setShowDuplicatePicker] = useState(false);
  const [duplicateTargetDate, setDuplicateTargetDate] = useState(new Date());
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const queryClient = useQueryClient();

  const dateStr = format(selectedDate, "yyyy-MM-dd");

  const { data: households } = useQuery({
    queryKey: ["households"],
    queryFn: () => api.households.list(),
  });

  const household = households?.[0];
  const householdId = household?.id;
  const readOnly = !householdId || household.permission === "guest";

  const { data: tasks = [] } = useQuery({
    queryKey: ["tasks", householdId],
    queryFn: () => api.tasks.list(householdId),
    enabled: !!householdId,
    refetchInterval: 15000,
  });

  const { data: members = [] } = useQuery({
    queryKey: ["members", householdId],
    queryFn: () => api.householdMembers.list(householdId),
    enabled: !!householdId,
  });

  const createTask = useMutation({
    mutationFn: (data: any) =>
      api.tasks.create({ ...data, household_id: householdId }),
    onSuccess: () => {
      queryClient.refetchQueries({ queryKey: ["tasks", householdId] });
    },
    onError: (error: any) => {
      Alert.alert("Error", error?.message || "Failed to log task. Please try again.");
    },
  });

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

  const selectAll = () => {
    const allIds = new Set(dayTasks.map((t: any) => t.id));
    setSelectedTaskIds(allIds);
  };

  const [showAllTiles, setShowAllTiles] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [reportDate, setReportDate] = useState(new Date());

  const QUICK_TILES = ["breastfeed", "bottle-formula", "solids", "nap", "diaper-pee", "diaper-poo", "bath", "photo"];

  const dayTasks = useMemo(() => {
    if (!tasks || !Array.isArray(tasks)) return [];
    let filtered = tasks.filter((task: any) => task.date === dateStr && task.status === "completed");
    if (selectedCategory !== "all") {
      const cat = CATEGORIES.find((c) => c.id === selectedCategory);
      if (cat && cat.types.length > 0) {
        filtered = filtered.filter((task: any) => {
          const taskType = task.taskType || task.task_type || "custom";
          return cat.types.includes(taskType);
        });
      }
    }
    return filtered.sort((a: any, b: any) => {
      const timeA = a.startTime || a.start_time || "00:00";
      const timeB = b.startTime || b.start_time || "00:00";
      if (timeA !== timeB) return timeA.localeCompare(timeB);
      const createdA = a.createdAt || a.created_at || "";
      const createdB = b.createdAt || b.created_at || "";
      return createdA.localeCompare(createdB);
    });
  }, [tasks, dateStr, selectedCategory]);

  const parentAName = household?.parentAName || household?.parent_a_name || "Mom";
  const parentBName = household?.parentBName || household?.parent_b_name || "Dad";

  const handlePhotoCapture = async () => {
    if (!householdId) {
      Alert.alert("Error", "Still loading — please try again in a moment.");
      return;
    }
    setUploadingPhoto(true);
    try {
      const asset = await launchCamera();
      if (!asset) { setUploadingPhoto(false); return; }

      const result = await uploadPhoto(asset,householdId);
      if (!result) {
        Alert.alert("Error", "Failed to upload photo");
        setUploadingPhoto(false);
        return;
      }

      const now = new Date();
      createTask.mutate({
        task_type: "photo",
        title: "Photo",
        duration: 0,
        date: dateStr,
        start_time: format(now, "HH:mm"),
        status: "completed",
        assignee: selectedAssignee || undefined,
        photos: [{ objectPath: result.objectPath, capturedAt: new Date().toISOString() }],
        photo_url: result.objectPath,
      });
    } catch (error) {
      Alert.alert("Error", "Failed to capture photo");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleQuickLog = (taskType: string) => {
    if (!householdId) {
      Alert.alert("Error", "Still loading — please try again in a moment.");
      return;
    }

    if (taskType === "photo") {
      handlePhotoCapture();
      return;
    }

    const now = new Date();
    const info = TASK_TYPES[taskType];
    if (!info) return;

    createTask.mutate({
      task_type: taskType,
      title: info.label,
      duration: info.defaultDuration,
      date: dateStr,
      start_time: format(now, "HH:mm"),
      status: "completed",
      assignee: selectedAssignee || undefined,
    });
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await queryClient.refetchQueries({ queryKey: ["tasks", householdId] });
    setRefreshing(false);
  };

  const reportDateStr = format(reportDate, "yyyy-MM-dd");

  const reportTasks = useMemo(() => {
    if (!tasks || !Array.isArray(tasks)) return [];
    return tasks.filter((task: any) => task.date === reportDateStr && task.status === "completed");
  }, [tasks, reportDateStr]);

  const reportData = useMemo(() => {
    const catCounts: Record<string, number> = {};
    const catMinutes: Record<string, number> = {};
    const assigneeCounts: Record<string, number> = {};
    const assigneeMinutes: Record<string, number> = {};
    let totalMinutes = 0;

    reportTasks.forEach((task: any) => {
      const taskType = task.taskType || task.task_type || "custom";
      const duration = task.duration || 0;
      totalMinutes += duration;

      const cat = CATEGORIES.find((c) => c.types.includes(taskType));
      const catId = cat ? cat.id : "other";
      catCounts[catId] = (catCounts[catId] || 0) + 1;
      catMinutes[catId] = (catMinutes[catId] || 0) + duration;

      const assignee = task.assignee || task.createdBy || task.created_by || "Unknown";
      assigneeCounts[assignee] = (assigneeCounts[assignee] || 0) + 1;
      assigneeMinutes[assignee] = (assigneeMinutes[assignee] || 0) + duration;
    });

    return { catCounts, catMinutes, assigneeCounts, assigneeMinutes, totalMinutes, totalTasks: reportTasks.length };
  }, [reportTasks]);

  const getAssigneeName = (assigneeId: string) => {
    if (!assigneeId || assigneeId === "Unknown") return "Unknown";
    const member = members.find((m: any) => m.id?.toString() === assigneeId || m.userId === assigneeId || m.user_id === assigneeId);
    return member?.name || assigneeId;
  };

  const getAssigneeRole = (assigneeId: string) => {
    const member = members.find((m: any) => m.id?.toString() === assigneeId || m.userId === assigneeId || m.user_id === assigneeId);
    return member?.role || "other";
  };

  const formatMinutes = (mins: number) => {
    if (mins < 60) return `${mins}m`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  };

  const CAT_COLORS: Record<string, string> = {
    feeding: "#F59E0B",
    sleep: "#6366F1",
    hygiene: "#06B6D4",
    health: "#EF4444",
    development: "#10B981",
    practical: "#8B5CF6",
    family: "#EC4899",
    other: "#9CA3AF",
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={["top", "left", "right"]}>
      <ScrollView
        style={{ flex: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={{
                width: 32, height: 32, borderRadius: 8,
                backgroundColor: colors.accent + "18",
                alignItems: "center", justifyContent: "center",
              }}>
                <Ionicons name="create-outline" size={18} color={colors.accent} />
              </View>
              <Text style={{ fontSize: 22, fontWeight: "700", color: colors.text }}>
                Log
              </Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              {!readOnly && dayTasks.length > 0 && (
                <TouchableOpacity
                  onPress={() => bulkEditMode ? exitBulkEdit() : setBulkEditMode(true)}
                  style={{ padding: 8 }}
                >
                  <Text style={{ fontSize: 14, fontWeight: "600", color: bulkEditMode ? "#EF4444" : colors.accent }}>
                    {bulkEditMode ? "Cancel" : "Edit"}
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={() => setShowReport(true)} style={{ padding: 8 }}>
                <Ionicons name="bar-chart-outline" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {!readOnly && <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {(showAllTiles ? Object.keys(TASK_TYPES) : QUICK_TILES).map((taskType) => {
              const info = TASK_TYPES[taskType];
              if (!info) return null;
              return (
                <TouchableOpacity
                  key={taskType}
                  onPress={() => handleQuickLog(taskType)}
                  disabled={taskType === "photo" && uploadingPhoto}
                  style={{
                    width: "23%",
                    backgroundColor: colors.card,
                    borderRadius: 16,
                    paddingVertical: 14,
                    alignItems: "center",
                    justifyContent: "center",
                    shadowColor: "#000",
                    shadowOffset: { width: 0, height: 1 },
                    shadowOpacity: 0.05,
                    shadowRadius: 3,
                    elevation: 1,
                    opacity: taskType === "photo" && uploadingPhoto ? 0.5 : 1,
                  }}
                >
                  {taskType === "photo" && uploadingPhoto ? (
                    <ActivityIndicator size="small" color={colors.accent} style={{ marginBottom: 4 }} />
                  ) : (
                    <Text style={{ fontSize: 28, marginBottom: 4 }}>{info.emoji}</Text>
                  )}
                  <Text style={{ fontSize: 11, color: colors.textSecondary, fontWeight: "500", textAlign: "center" }} numberOfLines={1}>
                    {taskType === "photo" && uploadingPhoto ? "Saving..." : info.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <TouchableOpacity
            onPress={() => setShowAllTiles(!showAllTiles)}
            style={{ paddingTop: 12, alignItems: "center" }}
          >
            <Text style={{ fontSize: 14, color: colors.accent, fontWeight: "500" }}>
              {showAllTiles ? "Show less" : "More options"}
            </Text>
          </TouchableOpacity>
        </View>}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ paddingLeft: 20, marginTop: 12, marginBottom: 8 }}
          contentContainerStyle={{ paddingRight: 20, gap: 8 }}
        >
          {CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat.id;
            return (
              <TouchableOpacity
                key={cat.id}
                onPress={() => { exitBulkEdit(); setSelectedCategory(isActive && cat.id !== "all" ? "all" : cat.id); }}
                style={{
                  paddingHorizontal: 16,
                  paddingVertical: 8,
                  borderRadius: 20,
                  backgroundColor: isActive ? colors.accent : colors.card,
                }}
              >
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: "600",
                    color: isActive ? "#FFFFFF" : colors.textSecondary,
                  }}
                >
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={{ marginTop: 16, marginBottom: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", paddingHorizontal: 20 }}>
            <TouchableOpacity onPress={() => { exitBulkEdit(); setSelectedDate(subDays(selectedDate, 1)); }} style={{ padding: 8 }}>
              <Ionicons name="chevron-back" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => { exitBulkEdit(); setSelectedDate(new Date()); }} style={{ paddingHorizontal: 12 }}>
              <Text style={{ fontSize: 16, fontWeight: "600", color: colors.text }}>
                {isToday(selectedDate) ? "Today" : isYesterday(selectedDate) ? "Yesterday" : format(selectedDate, "EEE, MMM d")}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => { exitBulkEdit(); setSelectedDate(addDays(selectedDate, 1)); }} style={{ padding: 8 }}>
              <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
            <View style={{
              backgroundColor: colors.accent + "20",
              paddingHorizontal: 10,
              paddingVertical: 3,
              borderRadius: 12,
              marginLeft: 4,
            }}>
              <Text style={{ fontSize: 12, fontWeight: "600", color: colors.accent }}>
                {dayTasks.length}
              </Text>
            </View>
          </View>
        </View>

        {bulkEditMode && (
          <View style={{
            flexDirection: "row", justifyContent: "space-between", alignItems: "center",
            paddingHorizontal: 20, paddingVertical: 8,
            backgroundColor: colors.cardAlt,
            marginHorizontal: 20, borderRadius: 10, marginBottom: 8,
          }}>
            <Text style={{ fontSize: 14, fontWeight: "600", color: colors.text }}>
              {selectedTaskIds.size} selected
            </Text>
            <TouchableOpacity onPress={selectedTaskIds.size === dayTasks.length ? () => setSelectedTaskIds(new Set()) : selectAll} style={{ padding: 8 }}>
              <Text style={{ fontSize: 14, color: colors.accent, fontWeight: "600" }}>
                {selectedTaskIds.size === dayTasks.length ? "Deselect All" : "Select All"}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={{ paddingLeft: 16, paddingRight: 20, paddingBottom: bulkEditMode ? 120 : 40, paddingTop: 4 }}>
          {dayTasks.length === 0 ? (
            <View style={{ alignItems: "center", paddingVertical: 40 }}>
              <Ionicons name="document-text-outline" size={40} color={colors.textMuted} />
              <Text style={{ fontSize: 15, color: colors.textMuted, marginTop: 8 }}>
                No entries yet
              </Text>
              <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 4 }}>
                Tap a tile above to log an activity
              </Text>
            </View>
          ) : (
            dayTasks.map((task: any, index: number) => (
              <View
                key={task.id}
                style={{ flexDirection: "row", alignItems: "flex-start" }}
              >
                {bulkEditMode && (
                  <TouchableOpacity
                    onPress={() => {
                      const newSet = new Set(selectedTaskIds);
                      if (newSet.has(task.id)) {
                        newSet.delete(task.id);
                      } else {
                        newSet.add(task.id);
                      }
                      setSelectedTaskIds(newSet);
                    }}
                    style={{
                      width: 24, height: 24, borderRadius: 12,
                      borderWidth: 2,
                      borderColor: selectedTaskIds.has(task.id) ? colors.accent : colors.borderStrong,
                      backgroundColor: selectedTaskIds.has(task.id) ? colors.accent : "transparent",
                      alignItems: "center",
                      justifyContent: "center",
                      marginRight: 4,
                      marginTop: 4,
                    }}
                  >
                    {selectedTaskIds.has(task.id) && (
                      <Ionicons name="checkmark" size={14} color="white" />
                    )}
                  </TouchableOpacity>
                )}
                <View style={{ flex: 1 }}>
                  <LogCard
                    task={task}
                    members={members}
                    parentAName={parentAName}
                    parentBName={parentBName}
                    isFirst={index === 0}
                    isLast={index === dayTasks.length - 1}
                    onPress={() => {
                      if (bulkEditMode) {
                        const newSet = new Set(selectedTaskIds);
                        if (newSet.has(task.id)) {
                          newSet.delete(task.id);
                        } else {
                          newSet.add(task.id);
                        }
                        setSelectedTaskIds(newSet);
                      } else {
                        setSelectedTask(task);
                      }
                    }}
                  />
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <TaskDetailSheet
        task={selectedTask}
        visible={!!selectedTask} readOnly={readOnly}
        onClose={() => setSelectedTask(null)}
        members={members}
        parentAName={parentAName}
        parentBName={parentBName}
        householdId={householdId}
      />

      <Modal visible={showReport} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <Text style={{ fontSize: 20, fontWeight: "700", color: colors.text }}>Daily Report</Text>
            <TouchableOpacity onPress={() => setShowReport(false)} style={{ padding: 4 }}>
              <Ionicons name="close" size={24} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", marginBottom: 20 }}>
              <TouchableOpacity onPress={() => setReportDate(subDays(reportDate, 1))} style={{ padding: 8 }}>
                <Ionicons name="chevron-back" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setReportDate(new Date())} style={{ paddingHorizontal: 8 }}>
                <Text style={{ fontSize: 16, fontWeight: "600", color: colors.text, marginHorizontal: 12 }}>
                  {isToday(reportDate) ? "Today" : isYesterday(reportDate) ? "Yesterday" : format(reportDate, "EEEE, MMM d")}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setReportDate(addDays(reportDate, 1))} style={{ padding: 8 }}>
                <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: "row", gap: 12, marginBottom: 20 }}>
              <View style={{ flex: 1, backgroundColor: colors.card, borderRadius: 16, padding: 16, alignItems: "center" }}>
                <Text style={{ fontSize: 28, fontWeight: "700", color: colors.accent }}>{reportData.totalTasks}</Text>
                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>Activities</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: colors.card, borderRadius: 16, padding: 16, alignItems: "center" }}>
                <Text style={{ fontSize: 28, fontWeight: "700", color: colors.accent }}>{formatMinutes(reportData.totalMinutes)}</Text>
                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>Total Time</Text>
              </View>
            </View>

            <Text style={{ fontSize: 16, fontWeight: "600", color: colors.text, marginBottom: 12 }}>By Category</Text>
            {reportData.totalTasks === 0 ? (
              <View style={{ paddingVertical: 16, alignItems: "center" }}>
                <Text style={{ fontSize: 14, color: colors.textMuted }}>No activities logged</Text>
              </View>
            ) : (
              CATEGORIES.filter((c) => c.id !== "all" && reportData.catCounts[c.id]).map((cat) => {
                const count = reportData.catCounts[cat.id] || 0;
                const mins = reportData.catMinutes[cat.id] || 0;
                const pct = reportData.totalTasks > 0 ? (count / reportData.totalTasks) * 100 : 0;
                const color = CAT_COLORS[cat.id] || "#9CA3AF";

                return (
                  <View key={cat.id} style={{ marginBottom: 12 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                      <Text style={{ fontSize: 14, fontWeight: "500", color: colors.text }}>{cat.label}</Text>
                      <Text style={{ fontSize: 13, color: colors.textSecondary }}>{count} · {formatMinutes(mins)}</Text>
                    </View>
                    <View style={{ height: 8, backgroundColor: colors.cardAlt, borderRadius: 4, overflow: "hidden" }}>
                      <View style={{ height: 8, backgroundColor: color, borderRadius: 4, width: `${pct}%` as any }} />
                    </View>
                  </View>
                );
              })
            )}

            {Object.keys(reportData.assigneeCounts).length > 0 && (
              <>
                <Text style={{ fontSize: 16, fontWeight: "600", color: colors.text, marginTop: 20, marginBottom: 12 }}>By Person</Text>
                {Object.entries(reportData.assigneeCounts).map(([assigneeId, count]) => {
                  const mins = reportData.assigneeMinutes[assigneeId] || 0;
                  const name = getAssigneeName(assigneeId);
                  const role = getAssigneeRole(assigneeId);
                  const roleColor = ROLE_COLORS[role] || ROLE_COLORS.other;
                  const pct = reportData.totalTasks > 0 ? ((count as number) / reportData.totalTasks) * 100 : 0;

                  return (
                    <View key={assigneeId} style={{ marginBottom: 12 }}>
                      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: roleColor }} />
                          <Text style={{ fontSize: 14, fontWeight: "500", color: colors.text }}>{name}</Text>
                        </View>
                        <Text style={{ fontSize: 13, color: colors.textSecondary }}>{count as number} · {formatMinutes(mins)}</Text>
                      </View>
                      <View style={{ height: 8, backgroundColor: colors.cardAlt, borderRadius: 4, overflow: "hidden" }}>
                        <View style={{ height: 8, backgroundColor: roleColor, borderRadius: 4, width: `${pct}%` as any }} />
                      </View>
                    </View>
                  );
                })}
              </>
            )}

            {reportTasks.length > 0 && (
              <>
                <Text style={{ fontSize: 16, fontWeight: "600", color: colors.text, marginTop: 20, marginBottom: 12 }}>Activity Timeline</Text>
                {reportTasks
                  .sort((a: any, b: any) => {
                    const timeA = a.startTime || a.start_time || "00:00";
                    const timeB = b.startTime || b.start_time || "00:00";
                    return timeA.localeCompare(timeB);
                  })
                  .map((task: any, idx: number) => {
                    const taskType = task.taskType || task.task_type || "custom";
                    const info = TASK_TYPES[taskType] || TASK_TYPES.custom;
                    const time = task.startTime || task.start_time || "";
                    const assignee = task.assignee || task.createdBy || task.created_by || "";
                    const assigneeName = getAssigneeName(assignee);
                    const role = getAssigneeRole(assignee);
                    const roleColor = ROLE_COLORS[role] || ROLE_COLORS.other;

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

                    return (
                      <View key={task.id || idx} style={{ flexDirection: "row", alignItems: "center", marginBottom: hasPhoto ? 12 : 8, gap: 10 }}>
                        <Text style={{ fontSize: 12, color: colors.textMuted, width: 38 }}>{time || "—"}</Text>
                        <View style={{ width: 3, height: hasPhoto ? 48 : 28, borderRadius: 2, backgroundColor: roleColor }} />
                        <Text style={{ fontSize: 16 }}>{info.emoji}</Text>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 13, fontWeight: "500", color: colors.text }}>{task.title || info.label}</Text>
                          <Text style={{ fontSize: 11, color: colors.textMuted }}>
                            {task.duration ? formatMinutes(task.duration) : ""}{assigneeName !== "Unknown" ? ` · ${assigneeName}` : ""}
                          </Text>
                        </View>
                        {hasPhoto && (
                          <Image
                            source={{ uri: taskPhotos[0] }}
                            style={{
                              width: 40,
                              height: 40,
                              borderRadius: 6,
                              backgroundColor: colors.cardAlt,
                            }}
                          />
                        )}
                      </View>
                    );
                  })}
              </>
            )}

            <View style={{ height: 40 }} />
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {bulkEditMode && (
        <View style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          backgroundColor: colors.card,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          paddingTop: 12,
          paddingHorizontal: 20,
          paddingBottom: 30,
          flexDirection: "row",
          justifyContent: "space-around",
          alignItems: "center",
          shadowColor: "#000",
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.1,
          shadowRadius: 4,
          elevation: 5,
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
            <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 4 }}>Complete</Text>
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
            <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 4 }}>Reassign</Text>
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
            <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 4 }}>Duplicate</Text>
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
            <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 4 }}>Delete</Text>
          </TouchableOpacity>
        </View>
      )}

      <Modal
        visible={showReassignSheet}
        transparent
        animationType="slide"
        onRequestClose={() => setShowReassignSheet(false)}
      >
        <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: "flex-end" }}>
          <View style={{
            backgroundColor: colors.card,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            paddingTop: 16,
            paddingBottom: 40,
          }}>
            <View style={{ alignItems: "center", marginBottom: 12 }}>
              <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.borderStrong }} />
            </View>

            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, marginBottom: 16 }}>
              <Text style={{ fontSize: 18, fontWeight: "600", color: colors.text }}>
                Reassign {selectedTaskIds.size} task{selectedTaskIds.size !== 1 ? "s" : ""}
              </Text>
              <TouchableOpacity onPress={() => setShowReassignSheet(false)}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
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
                backgroundColor: ROLE_COLORS["mom"] + "30",
                alignItems: "center", justifyContent: "center",
              }}>
                <Text style={{ fontSize: 16 }}>👩</Text>
              </View>
              <Text style={{ fontSize: 16, color: colors.text }}>{parentAName}</Text>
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
                backgroundColor: ROLE_COLORS["dad"] + "30",
                alignItems: "center", justifyContent: "center",
              }}>
                <Text style={{ fontSize: 16 }}>👨</Text>
              </View>
              <Text style={{ fontSize: 16, color: colors.text }}>{parentBName}</Text>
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
                <Text style={{ fontSize: 16, color: colors.text }}>
                  {member.displayName || member.display_name || member.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>

      <Modal
        visible={showDuplicatePicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowDuplicatePicker(false)}
      >
        <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: "flex-end" }}>
          <View style={{
            backgroundColor: colors.card,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            paddingTop: 16,
            paddingBottom: 40,
          }}>
            <View style={{ alignItems: "center", marginBottom: 12 }}>
              <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.borderStrong }} />
            </View>

            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, marginBottom: 16 }}>
              <Text style={{ fontSize: 18, fontWeight: "600", color: colors.text }}>
                Duplicate {selectedTaskIds.size} task{selectedTaskIds.size !== 1 ? "s" : ""} to...
              </Text>
              <TouchableOpacity onPress={() => setShowDuplicatePicker(false)}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 16, paddingVertical: 16 }}>
              <TouchableOpacity onPress={() => setDuplicateTargetDate(subDays(duplicateTargetDate, 1))}>
                <Ionicons name="chevron-back" size={28} color={colors.accent} />
              </TouchableOpacity>
              <Text style={{ fontSize: 18, fontWeight: "600", color: colors.text, minWidth: 160, textAlign: "center" }}>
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
