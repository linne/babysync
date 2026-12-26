import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from "react";
import * as SecureStore from "expo-secure-store";

const LIGHT = {
  bg: "#FDF8F3",
  card: "white",
  cardAlt: "#F3F4F6",
  text: "#1F2937",
  textSecondary: "#6B7280",
  textMuted: "#9CA3AF",
  border: "#F3F4F6",
  borderStrong: "#E5E7EB",
  tabBar: "#FFF8F0",
  tabBarBorder: "#E5E7EB",
  header: "#FFF8F0",
  inputBg: "#FAFAFA",
  inputBorder: "#E5E7EB",
  accent: "#8FAE8B",
  todayBg: "#F0F7EF",
  todayBorder: "#D5E8D2",
  overlay: "rgba(0,0,0,0.4)",
  primary: "#F5A623",
  success: "#22C55E",
  successBg: "#DCFCE7",
  danger: "#FEE2E2",
  dangerText: "#EF4444",
  statusBar: "dark" as const,
};

const DARK = {
  bg: "#111827",
  card: "#1F2937",
  cardAlt: "#374151",
  text: "#F9FAFB",
  textSecondary: "#D1D5DB",
  textMuted: "#9CA3AF",
  border: "#374151",
  borderStrong: "#4B5563",
  tabBar: "#1F2937",
  tabBarBorder: "#374151",
  header: "#1F2937",
  inputBg: "#374151",
  inputBorder: "#4B5563",
  accent: "#8FAE8B",
  todayBg: "#1a2e1a",
  todayBorder: "#2d4a2d",
  overlay: "rgba(0,0,0,0.6)",
  primary: "#F5A623",
  success: "#22C55E",
  successBg: "#1a3a1a",
  danger: "#3B1111",
  dangerText: "#F87171",
  statusBar: "light" as const,
};

export type ThemeColors = typeof LIGHT | typeof DARK;

interface ThemeContextType {
  isDark: boolean;
  toggleDarkMode: () => void;
  colors: ThemeColors;
}

const ThemeContext = createContext<ThemeContextType>({
  isDark: false,
  toggleDarkMode: () => {},
  colors: LIGHT,
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    SecureStore.getItemAsync("darkMode").then((val) => {
      if (val === "true") setIsDark(true);
    });
  }, []);

  const toggleDarkMode = useCallback(async () => {
    const next = !isDark;
    setIsDark(next);
    await SecureStore.setItemAsync("darkMode", next ? "true" : "false");
  }, [isDark]);

  const colors = isDark ? DARK : LIGHT;

  const value = useMemo(() => ({ isDark, toggleDarkMode, colors }), [isDark, toggleDarkMode, colors]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
