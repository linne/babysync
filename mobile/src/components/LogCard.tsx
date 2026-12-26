import React from "react";
import { View, Text, TouchableOpacity, Image } from "react-native";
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
  custom: { icon: "📝", label: "Custom" },
};

const ROLE_COLORS: Record<string, string> = {
  mom: "#E8A598",
  dad: "#8EB8D4",
  parent: "#8FAE8B",
  caregiver: "#9B8BB8",
  nanny: "#F5B971",
  grandparent: "#C4A484",
  other: "#9CA3AF",
  "parent-a": "#E8A598",
  "parent-b": "#8EB8D4",
};

interface LogCardProps {
  task: any;
  members?: any[];
  parentAName?: string;
  parentBName?: string;
  onPress?: () => void;
  isFirst?: boolean;
  isLast?: boolean;
  showTime?: boolean;
}

export default function LogCard({
  task,
  members = [],
  parentAName = "Mom",
  parentBName = "Dad",
  onPress,
  isFirst = false,
  isLast = false,
  showTime = true,
}: LogCardProps) {
  const { colors } = useTheme();
  const taskType = task.taskType || task.task_type || "custom";
  const taskInfo = TASK_TYPES[taskType] || TASK_TYPES.custom;
  const time = task.startTime || task.start_time || "00:00";
  const duration = task.duration || task.duration_minutes || 30;

  const getLoggerInfo = () => {
    const loggerId = task.createdBy || task.created_by;
    if (loggerId) {
      const member = members.find(
        (m: any) =>
          m.userId === loggerId || m.user_id === loggerId || m.id === loggerId
      );
      if (member) {
        return {
          name: member.displayName || member.display_name || member.name,
          role: member.role || "other",
          imageUrl: member.profilePictureUrl || member.profile_picture_url,
        };
      }
    }
    const assigneeId = task.assigneeId || task.assignee_id || task.assignee;
    if (assigneeId === "parent-a")
      return { name: parentAName, role: "mom", imageUrl: null };
    if (assigneeId === "parent-b")
      return { name: parentBName, role: "dad", imageUrl: null };
    if (assigneeId) {
      const member = members.find(
        (m: any) =>
          m.id === assigneeId || m.userId === assigneeId || m.user_id === assigneeId
      );
      if (member) {
        return {
          name: member.displayName || member.display_name || member.name,
          role: member.role || "other",
          imageUrl: member.profilePictureUrl || member.profile_picture_url,
        };
      }
    }
    return null;
  };

  const priority = task.priority || "default";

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

  const loggerInfo = getLoggerInfo();
  const dotColor = loggerInfo
    ? ROLE_COLORS[loggerInfo.role] || ROLE_COLORS.other
    : colors.accent;

  const formatDuration = (mins: number) => {
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    const remaining = mins % 60;
    return remaining > 0 ? `${hrs}h ${remaining}m` : `${hrs}h`;
  };

  const lineColor = colors.border || colors.borderStrong;

  const hasPhotos = photoUrls.length > 0;

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={{ flexDirection: "row", minHeight: hasPhotos ? 72 : 52 }}
    >
      {showTime && (
        <View style={{ width: 44, alignItems: "flex-end", paddingRight: 10, paddingTop: 4 }}>
          <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textSecondary, fontVariant: ["tabular-nums"] }}>
            {time}
          </Text>
        </View>
      )}

      <View style={{ alignItems: "center", width: 20 }}>
        <View style={{
          position: "absolute",
          top: isFirst ? 10 : 0,
          bottom: isLast ? undefined : 0,
          height: isLast ? 10 : undefined,
          width: 2,
          backgroundColor: lineColor,
          left: 9,
        }} />
        <View style={{
          width: 10,
          height: 10,
          borderRadius: 5,
          backgroundColor: dotColor,
          marginTop: 6,
          zIndex: 2,
        }} />
      </View>

      <View style={{
        flex: 1,
        marginLeft: 10,
        paddingBottom: isLast ? 4 : 4,
        paddingTop: 0,
      }}>
        <View style={{
          flexDirection: "row",
          alignItems: "center",
          paddingVertical: hasPhotos ? 10 : 6,
          paddingHorizontal: 10,
          borderBottomWidth: isLast ? 0 : 1,
          borderBottomColor: lineColor,
        }}>
          <Text style={{ fontSize: hasPhotos ? 26 : 20 }}>{taskInfo.icon}</Text>

          <View style={{ flex: 1, marginLeft: 10, minWidth: 0 }}>
            <Text
              style={{ fontSize: hasPhotos ? 15.5 : 14, fontWeight: "600", color: colors.text }}
              numberOfLines={1}
            >
              {task.title || taskInfo.label}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", marginTop: 2 }}>
              {priority !== "default" && (
                <View
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: 3,
                    backgroundColor: priority === "top" ? "#DC2626" : "#059669",
                    marginRight: 4,
                  }}
                />
              )}
              <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                {formatDuration(duration)}
                {task.notes ? ` · ${task.notes}` : ""}
              </Text>
            </View>
          </View>

          {hasPhotos && (
            <View style={{ flexDirection: "row", marginRight: 6 }}>
              {photoUrls.slice(0, 3).map((url, idx) => (
                <Image
                  key={idx}
                  source={{ uri: url }}
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 8,
                    marginLeft: idx > 0 ? 4 : 0,
                  }}
                />
              ))}
            </View>
          )}

          {loggerInfo && (
            <Avatar
              name={loggerInfo.name}
              role={loggerInfo.role}
              imageUrl={loggerInfo.imageUrl}
              size="sm"
            />
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}
