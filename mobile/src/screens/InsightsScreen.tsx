import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../api/client";
import { useTheme } from "../contexts/ThemeContext";
import {
  weekReport,
  calculateWeekNumber,
  formatAgeLabel,
} from "../data/weeklyInsights";

export default function InsightsScreen() {
  const { colors } = useTheme();

  const { data: households = [], isLoading } = useQuery({
    queryKey: ["households"],
    queryFn: () => api.households.list(),
  });

  const household = households[0];
  const babyBirthDate = household?.baby_birth_date || household?.babyBirthDate;

  const currentWeekNumber = babyBirthDate ? calculateWeekNumber(babyBirthDate) : 1;

  const [selectedWeek, setSelectedWeek] = useState(currentWeekNumber);

  useEffect(() => {
    setSelectedWeek(currentWeekNumber);
  }, [currentWeekNumber]);

  const {data:entries=[], isError:reportError}=useQuery({
    queryKey:["tasks",household?.id],
    queryFn:()=>api.tasks.list(household.id),
    enabled:!!household?.id
  });
  const insight=weekReport(entries,babyBirthDate,selectedWeek);
  if(reportError) insight.activity="Could not load this week's activity. Try again when you are connected.";

  const handlePrevWeek = () => {
    if (selectedWeek > 1) setSelectedWeek(selectedWeek - 1);
  };

  const handleNextWeek = () => {
    if (selectedWeek < 52) setSelectedWeek(selectedWeek + 1);
  };

  const jumpToCurrentWeek = () => {
    setSelectedWeek(currentWeekNumber);
  };

  const babyPhotoUrl = household?.baby_photo_url || household?.babyPhotoUrl;
  const babyName = household?.baby_name || household?.babyName || "Baby";

  if (isLoading) {
    return (
      <SafeAreaView
        style={{ flex: 1, backgroundColor: colors.bg, justifyContent: "center", alignItems: "center" }}
        edges={["top", "left", "right"]}
      >
        <ActivityIndicator size="large" color={colors.accent} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={["top", "left", "right"]}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 100 }}>
        <View
          style={{
            backgroundColor: colors.card,
            borderRadius: 16,
            padding: 16,
            marginBottom: 16,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginBottom: 16,
              paddingBottom: 16,
              borderBottomWidth: 1,
              borderBottomColor: colors.border,
            }}
          >
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: 32,
                overflow: "hidden",
                backgroundColor: "rgba(143,174,139,0.1)",
                alignItems: "center",
                justifyContent: "center",
                marginRight: 16,
              }}
            >
              {babyPhotoUrl ? (
                <Image
                  source={{ uri: babyPhotoUrl }}
                  style={{ width: 64, height: 64 }}
                  resizeMode="cover"
                />
              ) : (
                <Text style={{ fontSize: 28 }}>👶</Text>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 18, fontWeight: "600", color: colors.text }}>
                {babyName}
              </Text>
              <Text style={{ fontSize: 14, color: colors.textSecondary, marginTop: 2 }}>
                {formatAgeLabel(babyBirthDate)}
              </Text>
            </View>
          </View>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 12,
            }}
          >
            <TouchableOpacity
              onPress={handlePrevWeek}
              disabled={selectedWeek === 1}
              style={{ padding: 8, opacity: selectedWeek === 1 ? 0.3 : 1 }}
            >
              <Ionicons name="chevron-back" size={24} color={colors.textSecondary} />
            </TouchableOpacity>

            <View style={{ flex: 1, alignItems: "center" }}>
              <Text style={{ fontSize: 22, fontWeight: "700", color: colors.text }}>
                {insight.weekTitle}
              </Text>
              <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 4 }}>
                {insight.ageLabel}
              </Text>
              {selectedWeek === currentWeekNumber && (
                <View
                  style={{
                    marginTop: 6,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    backgroundColor: "rgba(143,174,139,0.1)",
                    borderRadius: 12,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: "500", color: colors.accent }}>
                    Current Week
                  </Text>
                </View>
              )}
            </View>

            <TouchableOpacity
              onPress={handleNextWeek}
              disabled={selectedWeek === 52}
              style={{ padding: 8, opacity: selectedWeek === 52 ? 0.3 : 1 }}
            >
              <Ionicons name="chevron-forward" size={24} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text style={{ fontSize: 13, color: colors.textSecondary }}>
              📅 Week {selectedWeek} of 52
            </Text>
          </View>

          {selectedWeek !== currentWeekNumber && (
            <TouchableOpacity
              onPress={jumpToCurrentWeek}
              style={{ marginTop: 12, alignItems: "center" }}
            >
              <Text style={{ fontSize: 14, fontWeight: "500", color: colors.accent }}>
                Jump to Current Week
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <InsightCard
          emoji="👶"
          title="Activity summary"
          content={insight.activity}
          circleColor="rgba(201,160,220,0.15)"
          colors={colors}
        />

        <InsightCard
          emoji="🌙"
          title="Sleep log"
          content={insight.sleep}
          circleColor="rgba(142,184,212,0.15)"
          colors={colors}
        />

        <InsightCard
          emoji="🍼"
          title="Feeding log"
          content={insight.feeding}
          circleColor="rgba(232,165,152,0.15)"
          colors={colors}
        />

        {insight.coverage ? (
          <InsightCard
            emoji="⚠️"
            title="About the counts"
            content={insight.coverage}
            circleColor="rgba(233,184,114,0.15)"
            colors={colors}
          />
        ) : null}

        {insight.coordination ? (
          <InsightCard
            emoji="📋"
            title="Shared workload"
            content={insight.coordination}
            circleColor="rgba(143,174,139,0.15)"
            colors={colors}
          />
        ) : null}

        <View
          style={{
            backgroundColor: colors.card,
            borderRadius: 16,
            padding: 16,
            marginBottom: 12,
            borderWidth: 2,
            borderColor: "rgba(143,174,139,0.25)",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: "rgba(232,165,152,0.15)",
                alignItems: "center",
                justifyContent: "center",
                marginRight: 12,
              }}
            >
              <Text style={{ fontSize: 18 }}>❤️</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: "600", color: colors.text, marginBottom: 6 }}>
                This week’s question
              </Text>
              <Text
                style={{
                  fontSize: 14,
                  color: colors.text,
                  lineHeight: 20,
                  fontWeight: "500",
                }}
              >
                {insight.reflection}
              </Text>
            </View>
          </View>
        </View>

        <InsightCard
          emoji="➡️"
          title="Looking ahead"
          content={insight.next}
          circleColor="rgba(201,160,220,0.15)"
          colors={colors}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function InsightCard({
  emoji,
  title,
  content,
  circleColor,
  colors,
}: {
  emoji: string;
  title: string;
  content: string;
  circleColor: string;
  colors: any;
}) {
  return (
    <View
      style={{
        backgroundColor: colors.card,
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: circleColor,
            alignItems: "center",
            justifyContent: "center",
            marginRight: 12,
          }}
        >
          <Text style={{ fontSize: 18 }}>{emoji}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: "600", color: colors.text, marginBottom: 6 }}>
            {title}
          </Text>
          <Text style={{ fontSize: 14, color: colors.textSecondary, lineHeight: 20 }}>
            {content}
          </Text>
        </View>
      </View>
    </View>
  );
}
