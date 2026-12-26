import React, { useRef } from "react";
import { View, Text, TouchableOpacity, Image } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Swipeable, { type SwipeableMethods } from "react-native-gesture-handler/ReanimatedSwipeable";
import Avatar from "./Avatar";
import { useTheme } from "../contexts/ThemeContext";
import { getApiUrl } from "../api/client";

const API_URL = getApiUrl();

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

const CATEGORY_COLORS: Record<string, string> = {
  breastfeed: "#E88BA7",
  "bottle-breastmilk": "#E88BA7",
  "bottle-formula": "#E88BA7",
  solids: "#E8A87C",
  snack: "#E8A87C",
  "milk-popsicle": "#E8A87C",
  nap: "#9B8EC4",
  bedtime: "#9B8EC4",
  "night-waking": "#9B8EC4",
  "diaper-pee": "#6BC5D2",
  "diaper-poo": "#6BC5D2",
  "diaper-both": "#6BC5D2",
  diaper: "#6BC5D2",
  bath: "#6BC5D2",
  skincare: "#6BC5D2",
  medicine: "#7BC67E",
  vitamin: "#7BC67E",
  doctor: "#7BC67E",
  "tummy-time": "#E8C87C",
  "sitting-time": "#E8C87C",
  "bottle-exercises": "#E8C87C",
  play: "#E8C87C",
  reading: "#E8C87C",
  outdoor: "#E8C87C",
  music: "#E8C87C",
  pump: "#C4A8D4",
  "prepare-pump": "#C4A8D4",
  "bottle-wash": "#C4A8D4",
  "prepare-bottle": "#C4A8D4",
  "baby-food-prep": "#C4A8D4",
  laundry: "#C4A8D4",
  "meal-prep": "#C4A8D4",
  "family-breakfast": "#E8A87C",
  "family-lunch": "#E8A87C",
  "family-dinner": "#E8A87C",
  "family-dinner-prep": "#E8A87C",
  "family-dinner-cleanup": "#E8A87C",
  groceries: "#E8A87C",
  photo: "#E8A87C",
  custom: "#9CA3AF",
};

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

const ROLE_GRADIENTS: Record<string, [string, string]> = {
  mom: ["#E88BA7", "#D4789A"],
  dad: ["#5B8DEF", "#4A7ADB"],
  parent: ["#8FAE8B", "#7A9E7A"],
  caregiver: ["#9B8BB8", "#8A7AA7"],
  nanny: ["#F5B971", "#E0A560"],
  grandparent: ["#C4A484", "#B39373"],
  other: ["#9CA3AF", "#8B929E"],
  "parent-a": ["#E88BA7", "#D4789A"],
  "parent-b": ["#5B8DEF", "#4A7ADB"],
};

interface TaskCardProps {
  task: any;
  members?: any[];
  parentAName?: string;
  parentBName?: string;
  onPress?: () => void;
  onToggleComplete?: () => void;
  isNextUp?: boolean;
}

export default function TaskCard({
  task,
  members = [],
  parentAName = "Mom",
  parentBName = "Dad",
  onPress,
  onToggleComplete,
  isNextUp = false,
}: TaskCardProps) {
  const { colors, isDark } = useTheme();
  const taskType = task.taskType || task.task_type || "custom";
  const taskInfo = TASK_TYPES[taskType] || TASK_TYPES.custom;
  const time = task.startTime || task.start_time || "00:00";
  const duration = task.duration || task.duration_minutes || 30;
  const categoryColor = CATEGORY_COLORS[taskType] || "#9CA3AF";

  const isCompleted = task.status === "completed";
  const isSkipped = task.status === "skipped";
  const isDone = isCompleted || isSkipped;

  const photoUrls: string[] = (() => {
    const urls: string[] = [];
    const toUrl = (path: string) => {
      if (path.startsWith("http")) return path;
      if (path.startsWith("/objects/")) return `${API_URL}${path}`;
      const cleanPath = path.startsWith("/") ? path : `/${path}`;
      return `${API_URL}/objects${cleanPath}`;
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

  const getAssigneeInfo = () => {
    const assigneeId = task.assigneeId || task.assignee_id || task.assignee;
    if (assigneeId === "parent-a")
      return { name: parentAName, role: "mom", imageUrl: null, initial: parentAName.charAt(0).toUpperCase() };
    if (assigneeId === "parent-b")
      return { name: parentBName, role: "dad", imageUrl: null, initial: parentBName.charAt(0).toUpperCase() };
    const member = members.find(
      (m) =>
        m.id === assigneeId || m.userId === assigneeId || m.user_id === assigneeId
    );
    if (member) {
      const name = member.displayName || member.display_name || member.name || "";
      return {
        name,
        role: member.role || "other",
        imageUrl: member.profilePictureUrl || member.profile_picture_url,
        initial: name.charAt(0).toUpperCase(),
      };
    }
    if (assigneeId) {
      const name = assigneeId.replace(/-/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase());
      return { name, role: "other", imageUrl: null, initial: name.charAt(0).toUpperCase() };
    }
    return null;
  };

  const assigneeInfo = getAssigneeInfo();
  const roleColor = assigneeInfo ? (ROLE_COLORS[assigneeInfo.role] || ROLE_COLORS.other) : ROLE_COLORS.other;
  const roleGradient = assigneeInfo ? (ROLE_GRADIENTS[assigneeInfo.role] || ROLE_GRADIENTS.other) : ROLE_GRADIENTS.other;

  const formatDuration = (mins: number) => {
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    const remaining = mins % 60;
    return remaining > 0 ? `${hrs}h ${remaining}m` : `${hrs}h`;
  };

  const swipeableRef = useRef<SwipeableMethods>(null);

  const renderRightActions = () => {
    return (
      <View style={{ width: 80, marginBottom: 6 }}>
        <TouchableOpacity
          onPress={() => {
            if (onToggleComplete) {
              onToggleComplete();
              swipeableRef.current?.close();
            }
          }}
          style={{
            flex: 1,
            backgroundColor: isCompleted ? "#F59E0B" : "#22C55E",
            borderRadius: 16,
            marginLeft: 4,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons
            name={isCompleted ? "arrow-undo" : "checkmark-circle"}
            size={24}
            color="white"
          />
          <Text style={{ color: "white", fontSize: 11, fontWeight: "600", marginTop: 2 }}>
            {isCompleted ? "Undo" : "Done"}
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  const cardContent = (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 12,
        paddingHorizontal: 16,
        backgroundColor: isDone
          ? (isDark ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.4)")
          : isNextUp
          ? (isDark ? colors.cardAlt : "#ffffff")
          : (isDark ? colors.card : "rgba(255,255,255,0.75)"),
        borderRadius: 16,
        opacity: isDone ? (isDark ? 0.7 : 0.55) : 1,
        marginBottom: 6,
        ...(isNextUp && !isDone ? {
          shadowColor: isDark ? "#000" : "#000",
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: isDark ? 0.3 : 0.08,
          shadowRadius: 20,
          elevation: 4,
          borderWidth: 1.5,
          borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
        } : isDone ? {} : {
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: isDark ? 0.2 : 0.04,
          shadowRadius: 4,
          elevation: 1,
        }),
      }}
    >
      {/* Toggle complete / Icon container */}
      {onToggleComplete ? (
        <TouchableOpacity
          onPress={onToggleComplete}
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            backgroundColor: isDone
              ? (isDark ? "rgba(34,197,94,0.15)" : "#f0ede8")
              : `${categoryColor}15`,
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          {isDone ? (
            <Ionicons name="checkmark" size={18} color={isDark ? "#7BC67E" : "#22C55E"} />
          ) : (
            <Text style={{ fontSize: 18 }}>{taskInfo.icon}</Text>
          )}
        </TouchableOpacity>
      ) : (
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            backgroundColor: isDone
              ? (isDark ? "rgba(255,255,255,0.06)" : "#f0ede8")
              : `${categoryColor}15`,
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          {isDone ? (
            <Text style={{ fontSize: 16, color: isDark ? "#666" : "#b5b0ab" }}>✓</Text>
          ) : (
            <Text style={{ fontSize: 18 }}>{taskInfo.icon}</Text>
          )}
        </View>
      )}

      {/* Content */}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          style={{
            fontSize: 15,
            fontWeight: "600",
            color: isDone ? (isDark ? "#666" : "#9a9590") : (isDark ? colors.text : "#2d2926"),
            textDecorationLine: isDone ? "line-through" : "none",
            textDecorationColor: "#c8c3be",
            letterSpacing: -0.15,
          }}
          numberOfLines={1}
        >
          {task.title || taskInfo.label}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 1 }}>
          <Text style={{ fontSize: 12.5, color: isDone ? (isDark ? "#555" : "#b5b0ab") : (isDark ? colors.textSecondary : "#8a857f") }}>
            {time}
          </Text>
          <Text style={{ fontSize: 12.5, color: isDone ? (isDark ? "#555" : "#b5b0ab") : (isDark ? colors.textSecondary : "#8a857f"), opacity: 0.4, marginHorizontal: 6 }}>
            ·
          </Text>
          <Text style={{ fontSize: 12.5, color: isDone ? (isDark ? "#555" : "#b5b0ab") : (isDark ? colors.textSecondary : "#8a857f") }}>
            {formatDuration(duration)}
          </Text>
        </View>
      </View>

      {photoUrls.length > 0 && (
        <View style={{
          flexDirection: "row",
          alignItems: "center",
          marginRight: -2,
        }}>
          {photoUrls.slice(0, 2).map((url, idx) => (
            <Image
              key={idx}
              source={{ uri: url }}
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                marginLeft: idx > 0 ? -8 : 0,
                borderWidth: 1.5,
                borderColor: isDone
                  ? (isDark ? colors.card : "#f5f3f0")
                  : (isDark ? colors.card : "#ffffff"),
                opacity: isDone ? 0.5 : 1,
              }}
            />
          ))}
          {photoUrls.length > 2 && (
            <View style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              marginLeft: -8,
              backgroundColor: isDone
                ? (isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)")
                : `${categoryColor}25`,
              alignItems: "center",
              justifyContent: "center",
              borderWidth: 1.5,
              borderColor: isDone
                ? (isDark ? colors.card : "#f5f3f0")
                : (isDark ? colors.card : "#ffffff"),
            }}>
              <Text style={{
                fontSize: 10,
                fontWeight: "700",
                color: isDone ? (isDark ? "#555" : "#b5b0ab") : (isDark ? colors.textSecondary : "#8a857f"),
              }}>
                +{photoUrls.length - 2}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Assignee */}
      {assigneeInfo && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 0 }}>
          <Text
            style={{
              fontSize: 11.5,
              fontWeight: "500",
              color: isDone ? (isDark ? "#555" : "#b5b0ab") : roleColor,
              letterSpacing: 0.3,
            }}
          >
            {assigneeInfo.name}
          </Text>
          <View
            style={{
              width: 28,
              height: 28,
              borderRadius: 10,
              backgroundColor: isDone ? (isDark ? "rgba(255,255,255,0.08)" : "#e5e1dc") : roleGradient[0],
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: "700",
                color: isDone ? (isDark ? "#555" : "#a39e99") : "#fff",
              }}
            >
              {assigneeInfo.initial}
            </Text>
          </View>
        </View>
      )}
    </TouchableOpacity>
  );

  if (onToggleComplete) {
    return (
      <Swipeable
        ref={swipeableRef}
        renderRightActions={renderRightActions}
        rightThreshold={40}
        overshootRight={false}
      >
        {cardContent}
      </Swipeable>
    );
  }

  return cardContent;
}
