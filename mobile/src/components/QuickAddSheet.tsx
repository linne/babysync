import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Pressable,
  Dimensions,
  Alert,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useTheme } from "../contexts/ThemeContext";
import { launchCamera, launchGallery, uploadPhoto } from "../utils/photoUpload";

const TASK_TYPES: Record<string, { icon: string; label: string; defaultDuration: number }> = {
  'breastfeed': { icon: '🤱', label: 'Breastfeed', defaultDuration: 30 },
  'bottle-breastmilk': { icon: '🍼', label: 'Bottle (BM)', defaultDuration: 20 },
  'bottle-formula': { icon: '🍼', label: 'Bottle (Formula)', defaultDuration: 20 },
  'solids': { icon: '🥣', label: 'Solids', defaultDuration: 30 },
  'snack': { icon: '🍌', label: 'Snack', defaultDuration: 15 },
  'milk-popsicle': { icon: '🧊', label: 'Milk Popsicle', defaultDuration: 15 },
  'nap': { icon: '🌙', label: 'Nap', defaultDuration: 90 },
  'bedtime': { icon: '🌟', label: 'Bedtime', defaultDuration: 30 },
  'night-waking': { icon: '🌜', label: 'Night Waking', defaultDuration: 30 },
  'diaper-pee': { icon: '💧', label: 'Diaper (Pee)', defaultDuration: 5 },
  'diaper-poo': { icon: '💩', label: 'Diaper (Poo)', defaultDuration: 10 },
  'diaper-both': { icon: '🧷', label: 'Diaper (Both)', defaultDuration: 10 },
  'bath': { icon: '🛁', label: 'Bath', defaultDuration: 20 },
  'skincare': { icon: '🧴', label: 'Skincare', defaultDuration: 10 },
  'medicine': { icon: '💊', label: 'Medicine', defaultDuration: 5 },
  'vitamin': { icon: '💧', label: 'Vitamin', defaultDuration: 5 },
  'doctor': { icon: '👨‍⚕️', label: 'Doctor', defaultDuration: 60 },
  'tummy-time': { icon: '👶', label: 'Tummy Time', defaultDuration: 15 },
  'sitting-time': { icon: '🪑', label: 'Sitting Time', defaultDuration: 15 },
  'bottle-exercises': { icon: '🍼', label: 'Bottle Exercises', defaultDuration: 10 },
  'play': { icon: '🎮', label: 'Play', defaultDuration: 30 },
  'reading': { icon: '📚', label: 'Reading', defaultDuration: 15 },
  'outdoor': { icon: '🌳', label: 'Outdoor', defaultDuration: 45 },
  'music': { icon: '🎵', label: 'Music', defaultDuration: 15 },
  'pump': { icon: '🥛', label: 'Pump', defaultDuration: 20 },
  'prepare-pump': { icon: '🧴', label: 'Prepare Pump', defaultDuration: 5 },
  'bottle-wash': { icon: '🧼', label: 'Bottle Wash', defaultDuration: 15 },
  'prepare-bottle': { icon: '🍼', label: 'Prepare Bottle', defaultDuration: 10 },
  'baby-food-prep': { icon: '🥕', label: 'Baby Food Prep', defaultDuration: 30 },
  'laundry': { icon: '👕', label: 'Laundry', defaultDuration: 30 },
  'meal-prep': { icon: '🍳', label: 'Meal Prep', defaultDuration: 30 },
  'family-breakfast': { icon: '🍳', label: 'Family Breakfast', defaultDuration: 30 },
  'family-lunch': { icon: '🥗', label: 'Family Lunch', defaultDuration: 45 },
  'family-dinner': { icon: '🍽️', label: 'Family Dinner', defaultDuration: 45 },
  'family-dinner-prep': { icon: '👨‍🍳', label: 'Dinner Prep', defaultDuration: 45 },
  'family-dinner-cleanup': { icon: '🧹', label: 'Dinner Cleanup', defaultDuration: 20 },
  'groceries': { icon: '🛒', label: 'Groceries', defaultDuration: 60 },
  'photo': { icon: '📸', label: 'Photo', defaultDuration: 0 },
  'custom': { icon: '📝', label: 'Custom', defaultDuration: 30 },
};

const TASK_CATEGORIES: Record<string, string[]> = {
  feeding: ['breastfeed', 'bottle-breastmilk', 'bottle-formula', 'solids', 'snack', 'milk-popsicle'],
  sleep: ['nap', 'bedtime', 'night-waking'],
  hygiene: ['diaper-pee', 'diaper-poo', 'diaper-both', 'bath', 'skincare'],
  health: ['medicine', 'vitamin', 'doctor'],
  development: ['tummy-time', 'sitting-time', 'bottle-exercises', 'play', 'reading', 'outdoor', 'music'],
  practical: ['pump', 'prepare-pump', 'bottle-wash', 'prepare-bottle', 'baby-food-prep', 'laundry', 'meal-prep'],
  family: ['family-breakfast', 'family-lunch', 'family-dinner', 'family-dinner-prep', 'family-dinner-cleanup', 'groceries'],
  memory: ['photo'],
  other: ['custom'],
};

const ROLE_COLORS: Record<string, string> = {
  mom: "#E8A598",
  dad: "#8EB8D4",
  parent: "#8FAE8B",
  caregiver: "#9B8BB8",
  nanny: "#F5B971",
  grandparent: "#C4A484",
  other: "#9CA3AF",
};

interface QuickAddSheetProps {
  visible: boolean;
  onClose: () => void;
  onAdd: (data: any) => Promise<unknown>;
  householdId?:string;
  members?: any[];
  tasks?: any[];
  defaultStatus?: "upcoming" | "completed";
}

export default function QuickAddSheet({
  visible,
  onClose,
  onAdd,
  householdId,
  members = [],
  tasks = [],
  defaultStatus = "completed",
}: QuickAddSheetProps) {
  const { colors } = useTheme();
  const [assigneeId, setAssigneeId] = useState<string | null>(null);
  const [showMore, setShowMore] = useState(false);
  const [pendingTask, setPendingTask] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [scheduledTime, setScheduledTime] = useState(new Date());
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const screenWidth = Dimensions.get("window").width;
  const tileSize = (screenWidth - 32 - 24) / 4;

  const mostUsed = useMemo(() => {
    const freq: Record<string, number> = {};
    tasks.forEach((task: any) => {
      const type = task.taskType || task.task_type || task.category || "custom";
      freq[type] = (freq[type] || 0) + 1;
    });
    return Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([key]) => key)
      .filter((key) => TASK_TYPES[key]);
  }, [tasks]);

  const formatDate = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const formatTime = (d: Date) => {
    const hours = String(d.getHours()).padStart(2, "0");
    const minutes = String(d.getMinutes()).padStart(2, "0");
    return `${hours}:${minutes}`;
  };

  const pendingSave = React.useRef(false);
  const save = async (data:Record<string,unknown>) => {
    if(pendingSave.current) return;
    pendingSave.current=true;
    try {
      await onAdd(data);
      resetForm();
    } catch {
      // Parent displays the error. Keep the editor and notes available to retry.
    } finally {pendingSave.current=false;}
  };

  const handlePhotoCapture = async () => {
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
      void save({
        task_type: "photo",
        title: "Photo",
        duration: 0,
        date: formatDate(now),
        start_time: formatTime(now),
        status: defaultStatus,
        assignee: assigneeId,
        photos: [{
          objectPath: result.objectPath,
          capturedAt: now.toISOString(),
        }],
      });
    } catch (error) {
      Alert.alert("Error", "Failed to capture photo");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleTaskTap = (taskType: string) => {
    if (taskType === "photo") {
      handlePhotoCapture();
      return;
    }
    if (pendingTask === taskType) {
      setPendingTask(null);
      return;
    }
    const info = TASK_TYPES[taskType];
    if (!info) return;
    const now = new Date();
    void save({
      task_type: taskType,
      title: info.label,
      duration: info.defaultDuration,
      date: formatDate(now),
      start_time: formatTime(now),
      status: defaultStatus,
      assignee: assigneeId,
    });
  };

  const handleAddWithOptions = () => {
    if (!pendingTask) return;
    const info = TASK_TYPES[pendingTask];
    if (!info) return;
    void save({
      task_type: pendingTask,
      title: info.label,
      duration: info.defaultDuration,
      date: formatDate(scheduledTime),
      start_time: formatTime(scheduledTime),
      status: defaultStatus,
      assignee: assigneeId,
      notes,
    });
  };

  const resetForm = () => {
    setPendingTask(null);
    setNotes("");
    setScheduledTime(new Date());
    onClose();
  };

  const renderTile = (taskType: string) => {
    const info = TASK_TYPES[taskType];
    if (!info) return null;
    return (
      <TouchableOpacity
        key={taskType}
        onPress={() => handleTaskTap(taskType)}
        onLongPress={() => {
          setPendingTask(taskType);
          setShowMore(true);
        }}
        style={{
          width: tileSize,
          height: tileSize,
          backgroundColor: colors.card,
          borderRadius: 12,
          alignItems: "center",
          justifyContent: "center",
          marginBottom: 8,
          borderWidth: pendingTask === taskType ? 2 : 0,
          borderColor: pendingTask === taskType ? colors.accent : "transparent",
        }}
      >
        <Text style={{ fontSize: 24 }}>{info.icon}</Text>
        <Text
          style={{
            fontSize: 10,
            color: colors.textSecondary,
            marginTop: 4,
            textAlign: "center",
            paddingHorizontal: 2,
          }}
          numberOfLines={2}
        >
          {info.label}
        </Text>
      </TouchableOpacity>
    );
  };

  const renderCategoryGrid = (categoryKey: string) => {
    const taskTypes = TASK_CATEGORIES[categoryKey];
    if (!taskTypes) return null;
    return (
      <View key={categoryKey} style={{ marginBottom: 16 }}>
        <Text
          style={{
            fontSize: 12,
            fontWeight: "700",
            color: colors.textMuted,
            letterSpacing: 1,
            marginBottom: 8,
            textTransform: "uppercase",
          }}
        >
          {categoryKey}
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {taskTypes.map((type) => renderTile(type))}
        </View>
      </View>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <Pressable
        style={{ flex: 1, backgroundColor: colors.overlay }}
        onPress={onClose}
      />
      <View
        style={{
          backgroundColor: colors.header,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          paddingTop: 12,
          maxHeight: "85%",
        }}
      >
        <SafeAreaView edges={["bottom"]}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              paddingHorizontal: 16,
              paddingBottom: 12,
              borderBottomWidth: 1,
              borderBottomColor: colors.border,
            }}
          >
            <Text style={{ fontSize: 18, fontWeight: "600", color: colors.text }}>
              Add Task
            </Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={{ paddingHorizontal: 16 }}
            contentContainerStyle={{ paddingVertical: 12, paddingBottom: 24 }}
            showsVerticalScrollIndicator={false}
          >
            {members.length > 0 && (
              <View style={{ marginBottom: 16 }}>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "600",
                    color: colors.textMuted,
                    marginBottom: 8,
                  }}
                >
                  Logged by:
                </Text>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {members.map((member: any) => {
                    const roleColor = ROLE_COLORS[member.role] || ROLE_COLORS.other;
                    const isSelected = assigneeId === member.id;
                    const initials = (member.name || "?")
                      .split(" ")
                      .map((w: string) => w[0])
                      .join("")
                      .toUpperCase()
                      .slice(0, 2);
                    return (
                      <TouchableOpacity
                        key={member.id}
                        onPress={() =>
                          setAssigneeId(isSelected ? null : member.id)
                        }
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 20,
                          backgroundColor: roleColor,
                          alignItems: "center",
                          justifyContent: "center",
                          borderWidth: isSelected ? 3 : 0,
                          borderColor: isSelected ? colors.accent : "transparent",
                          opacity: isSelected || !assigneeId ? 1 : 0.5,
                        }}
                      >
                        <Text
                          style={{
                            color: "#fff",
                            fontSize: 14,
                            fontWeight: "700",
                          }}
                        >
                          {initials}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {mostUsed.length > 0 && (
              <View style={{ marginBottom: 16 }}>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "700",
                    color: colors.textMuted,
                    letterSpacing: 1,
                    marginBottom: 8,
                    textTransform: "uppercase",
                  }}
                >
                  Most Used
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {mostUsed.map((type) => renderTile(type))}
                </View>
              </View>
            )}

            {!showMore && (
              <View style={{ marginBottom: 16 }}>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "700",
                    color: colors.textMuted,
                    letterSpacing: 1,
                    marginBottom: 8,
                    textTransform: "uppercase",
                  }}
                >
                  Quick Tasks
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {["breastfeed", "nap", "diaper-pee", "diaper-poo", "bath", "play", "bottle-breastmilk", "solids", "photo"].map(
                    (type) => renderTile(type)
                  )}
                </View>
              </View>
            )}

            <TouchableOpacity
              onPress={() => setShowMore(!showMore)}
              style={{
                alignItems: "center",
                paddingVertical: 8,
                marginBottom: 12,
              }}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: "600",
                  color: colors.primary,
                }}
              >
                {showMore ? "Hide options" : "More options"}
              </Text>
            </TouchableOpacity>

            {showMore && (
              <>
                {Object.keys(TASK_CATEGORIES).map((cat) =>
                  renderCategoryGrid(cat)
                )}
              </>
            )}

            {pendingTask && showMore && (
              <View
                style={{
                  backgroundColor: colors.card,
                  borderRadius: 12,
                  padding: 16,
                  marginTop: 8,
                  marginBottom: 16,
                }}
              >
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: "600",
                    color: colors.text,
                    marginBottom: 12,
                  }}
                >
                  {TASK_TYPES[pendingTask]?.icon}{" "}
                  {TASK_TYPES[pendingTask]?.label} — Options
                </Text>

                <TouchableOpacity
                  onPress={() => setShowTimePicker(true)}
                  style={{
                    backgroundColor: colors.header,
                    borderRadius: 8,
                    padding: 12,
                    marginBottom: 8,
                  }}
                >
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                    Time
                  </Text>
                  <Text style={{ color: colors.text, fontWeight: "500" }}>
                    {scheduledTime.toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </Text>
                </TouchableOpacity>

                {showTimePicker && (
                  <DateTimePicker
                    value={scheduledTime}
                    mode="time"
                    display="spinner"
                    onChange={(_, date) => {
                      setShowTimePicker(false);
                      if (date) setScheduledTime(date);
                    }}
                  />
                )}

                <TextInput
                  style={{
                    backgroundColor: colors.header,
                    borderRadius: 8,
                    padding: 12,
                    marginBottom: 12,
                    color: colors.text,
                    fontSize: 14,
                  }}
                  placeholder="Add notes (optional)"
                  placeholderTextColor={colors.textMuted}
                  value={notes}
                  onChangeText={setNotes}
                  multiline
                />

                <TouchableOpacity
                  onPress={handleAddWithOptions}
                  style={{
                    backgroundColor: colors.accent,
                    borderRadius: 10,
                    paddingVertical: 12,
                  }}
                >
                  <Text
                    style={{
                      color: "#fff",
                      textAlign: "center",
                      fontWeight: "600",
                      fontSize: 15,
                    }}
                  >
                    Add Task
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
