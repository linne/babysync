import React from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../api/client";
import { useTheme } from "../contexts/ThemeContext";

const TASK_EMOJIS: Record<string, string> = {
  breastfeed: "🤱",
  "bottle-breastmilk": "🍼",
  "bottle-formula": "🍼",
  solids: "🥣",
  snack: "🍌",
  "milk-popsicle": "🧊",
  nap: "🌙",
  bedtime: "🌟",
  "night-waking": "🌜",
  "diaper-pee": "💧",
  "diaper-poo": "💩",
  "diaper-both": "🧷",
  diaper: "💧",
  bath: "🛁",
  skincare: "🧴",
  medicine: "💊",
  vitamin: "💧",
  doctor: "👨‍⚕️",
  "tummy-time": "👶",
  play: "🎮",
  reading: "📚",
  outdoor: "🌳",
  pump: "🍼",
  laundry: "👕",
};

const TYPE_ICONS: Record<string, string> = {
  task_created: "add-circle",
  task_updated: "create",
  task_deleted: "trash",
  comment: "chatbubble-ellipses",
};

function timeAgo(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

export default function NotificationsScreen({ navigation }: any) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();

  const { data: notificationsList = [], isLoading, refetch } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => api.notifications.list(),
    refetchInterval: 30000,
  });

  const markRead = useMutation({
    mutationFn: (id: string) => api.notifications.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notifications-unread"] });
    },
  });

  const markAllRead = useMutation({
    mutationFn: () => api.notifications.markAllRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notifications-unread"] });
    },
  });

  const unreadCount = notificationsList.filter((n: any) => !n.isRead && !n.is_read).length;

  const renderNotification = ({ item }: { item: any }) => {
    const isRead = item.isRead || item.is_read;
    const taskType = item.taskType || item.task_type;
    const emoji = TASK_EMOJIS[taskType] || "📋";
    const typeIcon = TYPE_ICONS[item.type] || "notifications";
    const createdAt = item.createdAt || item.created_at;

    return (
      <TouchableOpacity
        onPress={() => {
          if (!isRead) {
            markRead.mutate(item.id);
          }
        }}
        style={{
          flexDirection: "row",
          alignItems: "center",
          padding: 14,
          backgroundColor: isRead ? colors.card : colors.todayBg,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
        }}
      >
        <Text style={{ fontSize: 28, marginRight: 12 }}>{emoji}</Text>
        <View style={{ flex: 1 }}>
          <Text
            style={{
              fontSize: 14,
              color: colors.text,
              fontWeight: isRead ? "400" : "600",
            }}
          >
            {item.message}
          </Text>
          <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
            {createdAt ? timeAgo(createdAt) : ""}
          </Text>
        </View>
        {!isRead && (
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: colors.primary,
              marginLeft: 8,
            }}
          />
        )}
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={["top"]}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 16,
          paddingVertical: 12,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
          backgroundColor: colors.header,
        }}
      >
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={{ fontSize: 18, fontWeight: "700", color: colors.text }}>
          Notifications
        </Text>
        {unreadCount > 0 ? (
          <TouchableOpacity onPress={() => markAllRead.mutate()}>
            <Text style={{ fontSize: 14, color: colors.accent, fontWeight: "600" }}>
              Read all
            </Text>
          </TouchableOpacity>
        ) : (
          <View style={{ width: 60 }} />
        )}
      </View>

      {isLoading ? (
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : notificationsList.length === 0 ? (
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 40 }}>
          <Ionicons name="notifications-off-outline" size={48} color={colors.textMuted} />
          <Text style={{ fontSize: 16, color: colors.textMuted, marginTop: 12, textAlign: "center" }}>
            No notifications yet
          </Text>
          <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 4, textAlign: "center" }}>
            You'll see updates here when family members log tasks
          </Text>
        </View>
      ) : (
        <FlatList
          data={notificationsList}
          keyExtractor={(item: any) => item.id}
          renderItem={renderNotification}
          refreshControl={
            <RefreshControl
              refreshing={false}
              onRefresh={() => { void refetch(); }}
              tintColor={colors.accent}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}
