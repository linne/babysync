import React, { useState } from "react";
import {
  Alert,
  Linking,
  Text,
  TouchableOpacity,
  TextInput,
  View,
} from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { api, getApiUrl } from "../api/client";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";

export default function AccountControls({
  homes,
}: {
  homes?: { id: string; permission: string; name: string; babyName?: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const cache = useQueryClient();
  const { user, logout } = useAuth();
  const { colors } = useTheme();
  const active = homes?.[0];
  const owned = homes?.filter((h) => h.permission === "owner") ?? [];
  const linkStyle = {
    color: colors.text,
    fontWeight: "600" as const,
    paddingVertical: 10,
  };
  const field = {
    borderColor: colors.borderStrong,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    color: colors.text,
  };
  const browse = (path: string) =>
    Linking.openURL(getApiUrl() + path).catch(() =>
      Alert.alert("Could not open the browser."),
    );
  function leave() {
    if (!active) return;
    Alert.alert(
      "Leave this household?",
      "You will lose access to its activity and calendar. Shared entries stay with the household.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Leave household",
          style: "destructive",
          onPress: async () => {
            try {
              await api.households.leave(active.id);
              await cache.resetQueries();
            } catch (e: any) {
              Alert.alert("Unable to leave", e.message);
            }
          },
        },
      ],
    );
  }
  async function remove() {
    if (busy || confirm !== "DELETE" || !password || !homes) return;
    setBusy(true);
    try {
      await api.auth.removeAccount(password, confirm);
      await logout();
      Alert.alert("Account deleted", "You have been signed out.");
    } catch (e: any) {
      Alert.alert("Unable to delete account", e.message);
      setBusy(false);
    }
  }
  return (
    <View
      style={{
        backgroundColor: colors.card,
        padding: 16,
        marginBottom: 16,
        borderRadius: 16,
        gap: 6,
      }}
    >
      <Text style={{ color: colors.text, fontSize: 17, fontWeight: "600" }}>
        Privacy and account
      </Text>
      <TouchableOpacity onPress={() => browse("/legal?section=privacy")}>
        <Text style={linkStyle}>Data use and retention</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => browse("/delete-account")}>
        <Text style={linkStyle}>Download my records in a browser</Text>
      </TouchableOpacity>
      {active && active.permission !== "owner" && (
        <TouchableOpacity onPress={leave}>
          <Text style={linkStyle}>Leave household</Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity
        disabled={busy}
        onPress={() => {
          setOpen(!open);
          setConfirm("");
          setPassword("");
        }}
      >
        <Text style={{ ...linkStyle, color: colors.dangerText }}>
          {open ? "Cancel deletion" : "Delete account"}
        </Text>
      </TouchableOpacity>
      {open && (
        <View style={{ gap: 12 }}>
          <Text style={{ color: colors.text }}>
            Deleting {user?.email} permanently removes your account, comments,
            templates and households you own for everyone. Activities you shared
            in other households remain without your account link. Photos are
            queued for removal.
          </Text>
          {owned.map((h) => (
            <Text style={{ color: colors.text, fontWeight: "600" }} key={h.id}>
              Delete household · {h.babyName || h.name}
            </Text>
          ))}
          <TextInput
            placeholder="Current password"
            placeholderTextColor={colors.textMuted}
            secureTextEntry
            autoComplete="current-password"
            value={password}
            onChangeText={setPassword}
            style={field}
          />
          <TextInput
            placeholder="Type DELETE to confirm"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="characters"
            value={confirm}
            onChangeText={setConfirm}
            style={field}
          />
          <TouchableOpacity
            disabled={busy || !password || confirm !== "DELETE" || !homes}
            onPress={remove}
            style={{
              opacity:
                busy || !password || confirm !== "DELETE" || !homes ? 0.45 : 1,
              padding: 14,
              borderRadius: 10,
              backgroundColor: colors.danger,
            }}
          >
            <Text
              style={{
                color: colors.dangerText,
                fontWeight: "600",
                textAlign: "center",
              }}
            >
              {busy ? "Deleting…" : "Permanently delete account"}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}
