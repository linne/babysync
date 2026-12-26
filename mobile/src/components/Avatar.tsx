import React from "react";
import { View, Text, Image } from "react-native";

const ROLE_COLORS: Record<string, string> = {
  mom: "#EC4899",
  dad: "#3B82F6",
  parent: "#8B5CF6",
  caregiver: "#10B981",
  nanny: "#F59E0B",
  grandparent: "#6366F1",
  other: "#6B7280",
};

interface AvatarProps {
  name: string;
  role?: string;
  imageUrl?: string;
  size?: "sm" | "md" | "lg";
}

const SIZE_CLASSES = {
  sm: { container: 24, text: 10 },
  md: { container: 40, text: 14 },
  lg: { container: 64, text: 24 },
};

export default function Avatar({ name, role, imageUrl, size = "md" }: AvatarProps) {
  const dimensions = SIZE_CLASSES[size];
  const backgroundColor = role ? ROLE_COLORS[role] || ROLE_COLORS.other : "#6B7280";
  const initial = name?.charAt(0)?.toUpperCase() || "?";

  if (imageUrl) {
    return (
      <View
        style={{
          width: dimensions.container,
          height: dimensions.container,
          borderRadius: dimensions.container / 2,
          overflow: "hidden",
        }}
      >
        <Image
          source={{ uri: imageUrl }}
          style={{
            width: "100%",
            height: "100%",
          }}
          resizeMode="cover"
        />
      </View>
    );
  }

  return (
    <View
      style={{
        width: dimensions.container,
        height: dimensions.container,
        borderRadius: dimensions.container / 2,
        backgroundColor,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text
        style={{
          color: "white",
          fontSize: dimensions.text,
          fontWeight: "600",
        }}
      >
        {initial}
      </Text>
    </View>
  );
}
