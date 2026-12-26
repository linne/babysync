import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  TextInput,
  Image,
  Modal,
  Pressable,
  ActivityIndicator,
  Linking,
  Share,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../contexts/AuthContext";
import { api } from "../api/client";
import AccountControls from "../components/AccountControls";
import Avatar from "../components/Avatar";
import { parseISO } from "date-fns";
import { formatAgeLabel } from "../data/weeklyInsights";
import * as SecureStore from "expo-secure-store";
import * as ImagePicker from "expo-image-picker";
import { getApiUrl } from "../api/client";
import { useTheme } from "../contexts/ThemeContext";

const API_URL = getApiUrl();

const ROLE_COLORS: Record<string, string> = {
  mom: "#E8A598",
  dad: "#8EB8D4",
  parent: "#8FAE8B",
  caregiver: "#9B8BB8",
  nanny: "#F5B971",
  grandparent: "#C4A484",
  other: "#9CA3AF",
};

const ALL_ROLES = [
  { id: "mom", label: "Mom" },
  { id: "dad", label: "Dad" },
  { id: "parent", label: "Parent" },
  { id: "caregiver", label: "Caregiver" },
  { id: "nanny", label: "Nanny" },
  { id: "grandparent", label: "Grandparent" },
  { id: "other", label: "Other" },
];

const PERMISSION_LEVELS = [
  { id: "admin", label: "Can manage", icon: "shield-checkmark", description: "Full access to manage tasks and members" },
  { id: "user", label: "Can edit", icon: "create", description: "Can create, edit, and complete tasks" },
  { id: "guest", label: "View only", icon: "eye", description: "Can only view tasks, no editing" },
];

const PERMISSION_LABELS: Record<string, string> = {
  admin: "Can manage",
  user: "Can edit",
  guest: "View only",
};

export default function SettingsScreen() {
  const { isDark, toggleDarkMode, colors } = useTheme();
  const { user, logout, refreshUser } = useAuth();
  const queryClient = useQueryClient();
  const [editingBaby, setEditingBaby] = useState(false);
  const [babyName, setBabyName] = useState("");
  const [babyBirthDate, setBabyBirthDate] = useState("");
  const [editingMember, setEditingMember] = useState<any>(null);
  const [showRolePicker, setShowRolePicker] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [showAddMember, setShowAddMember] = useState(false);
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [newMemberRole, setNewMemberRole] = useState("caregiver");
  const [addingMember, setAddingMember] = useState(false);

  const [showEditName, setShowEditName] = useState(false);
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [savingName, setSavingName] = useState(false);

  const [showChangePassword, setShowChangePassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  const [showChangeEmail, setShowChangeEmail] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);

  const [calendarToken, setCalendarToken] = useState("");
  const [calendarCopied, setCalendarCopied] = useState(false);
  const [loadingCalendar, setLoadingCalendar] = useState(false);
  const [regeneratingCalendar, setRegeneratingCalendar] = useState(false);

  const handleSaveName = async () => {
    if (!editFirstName.trim()) {
      Alert.alert("Required", "First name is required.");
      return;
    }
    setSavingName(true);
    try {
      const token = await SecureStore.getItemAsync("authToken");
      const res = await fetch(`${API_URL}/api/auth/update-name`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ firstName: editFirstName.trim(), lastName: editLastName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to update name");
      await refreshUser();
      setShowEditName(false);
      Alert.alert("Updated", "Your name has been updated.");
    } catch (e: any) {
      Alert.alert("Error", e.message || "Failed to update name.");
    } finally {
      setSavingName(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword) {
      Alert.alert("Required", "Please fill in all fields.");
      return;
    }
    if (newPassword.length < 8) {
      Alert.alert("Too short", "New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert("Mismatch", "New passwords don't match.");
      return;
    }
    setSavingPassword(true);
    try {
      const token = await SecureStore.getItemAsync("authToken");
      const res = await fetch(`${API_URL}/api/auth/change-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to change password");
      setShowChangePassword(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      await logout();
      Alert.alert("Updated", "Your password has been changed. Please sign in again.");
    } catch (e: any) {
      Alert.alert("Error", e.message || "Failed to change password.");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRequestEmailChange = async () => {
    if (!newEmail.trim() || !newEmail.includes("@")) {
      Alert.alert("Invalid", "Please enter a valid email address.");
      return;
    }
    if (!emailPassword) {
      Alert.alert("Required", "Please enter your password to confirm.");
      return;
    }
    setSavingEmail(true);
    try {
      const token = await SecureStore.getItemAsync("authToken");
      const res = await fetch(`${API_URL}/api/auth/request-email-change`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ newEmail: newEmail.trim(), password: emailPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to request email change");
      setShowChangeEmail(false);
      setNewEmail("");
      setEmailPassword("");
      Alert.alert("Confirmation Sent", "We've sent a confirmation link to your new email address. Please check your inbox and click the link to complete the change.");
    } catch (e: any) {
      Alert.alert("Error", e.message || "Failed to request email change.");
    } finally {
      setSavingEmail(false);
    }
  };

  useEffect(() => {
    setNotificationsEnabled(Boolean(user?.receivesNotifications));
  }, [user?.receivesNotifications]);


  const calendarFeedUrl = calendarToken
    ? `${API_URL}/api/calendar/feed/${calendarToken}`
    : "";

  const handleCopyCalendarUrl = async () => {
    if (!calendarFeedUrl) return;
    await Clipboard.setStringAsync(calendarFeedUrl);
    setCalendarCopied(true);
    setTimeout(() => setCalendarCopied(false), 2000);
  };

  const handleShareCalendarUrl = async () => {
    if (!calendarFeedUrl) return;
    try {
      await Share.share({
        message: calendarFeedUrl,
        title: "Tend Calendar Feed",
      });
    } catch {}
  };

  const handleRegenerateCalendar = () => {
    Alert.alert(
      "Generate New Link",
      "This will invalidate the current calendar URL. Any calendars using the old link will stop updating.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Generate New",
          style: "destructive",
          onPress: async () => {
            setRegeneratingCalendar(true);
            try {
              const result = await api.calendar.regenerateToken(householdId);
              setCalendarToken(result.token || "");
              Alert.alert("Done", "New calendar link generated. Update the URL in your calendar app.");
            } catch (e: any) {
              Alert.alert("Error", e.message || "Failed to regenerate calendar link.");
            } finally {
              setRegeneratingCalendar(false);
            }
          },
        },
      ]
    );
  };

  const toggleNotifications = async (value: boolean) => {
    setNotificationsEnabled(value);
    try {
      await api.auth.setNotifications(value);
      await refreshUser();
    } catch {
      setNotificationsEnabled(!value);
      Alert.alert("Could not update notifications", "Please try again.");
    }
  };

  const { data: households } = useQuery({
    queryKey: ["households"],
    queryFn: () => api.households.list(),
  });

  const household = households?.[0];
  const householdId = household?.id;
  const canManage = ["owner","admin"].includes(household?.permission);
  useEffect(()=>{
    let current=true;
    setCalendarToken("");
    if (!householdId) return;
    setLoadingCalendar(true);
    api.calendar.getToken(householdId).then(link=>{if(current)setCalendarToken(link.token||"");})
      .catch(()=>{if(current)setCalendarToken("");}).finally(()=>{if(current)setLoadingCalendar(false);});
    return ()=>{current=false;};
  },[householdId]);
  const selectHome = async (id: string) => {
    try {
      await api.households.select(id);
      setEditingBaby(false);
      setBabyName("");
      setBabyBirthDate("");
      setCalendarToken("");
      setCalendarCopied(false);
      await queryClient.resetQueries();

    } catch (error: any) {
      Alert.alert("Household", error.message || "Could not refresh this household.");
    }
  };

  const { data: members = [] } = useQuery({
    queryKey: ["members", householdId],
    queryFn: () => api.householdMembers.list(householdId),
    enabled: !!householdId,
  });

  const updateHousehold = useMutation({
    mutationFn: (data: any) => api.households.update(householdId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["households"] });
      setEditingBaby(false);
    },
  });

  const updateMember = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      api.householdMembers.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["members"] });
      setEditingMember(null);
      setShowRolePicker(false);
    },
    onError: (error: any) => {
      Alert.alert("Update failed", error.message || "Could not update member role. Only the household owner can change roles.");
    },
  });

  const handleLogout = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign Out", style: "destructive", onPress: logout },
    ]);
  };

  const formatBabyAge = (birthDate: string) => {
    try {
      return formatAgeLabel(birthDate);
    } catch {
      return "";
    }
  };

  const handleSaveBaby = () => {
    updateHousehold.mutate({
      baby_name: babyName.trim(),
      baby_birth_date: babyBirthDate.trim() || null,
    });
  };

  const uploadImage = async (purpose: "profile" | "baby") => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });

      if (result.canceled || !result.assets?.[0]) return;

      setUploading(true);
      const asset = result.assets[0];

      const token = await SecureStore.getItemAsync("authToken");
      const urlRes = await fetch(`${API_URL}/api/uploads/request-url`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          purpose, householdId, size: asset.fileSize,
          name: `${purpose}-${Date.now()}.jpg`,
          contentType: asset.mimeType || "image/jpeg",
        }),
      });

      if (!urlRes.ok) throw new Error("Failed to get upload URL");
      const { uploadURL, objectPath } = await urlRes.json();

      const fileResponse = await fetch(asset.uri);
      const blob = await fileResponse.blob();

      const uploadRes = await fetch(uploadURL, {
        method: "PUT",
        headers: { "Content-Type": asset.mimeType || "image/jpeg" },
        body: blob,
      });

      if (!uploadRes.ok) throw new Error("Failed to upload image");

      const imageUrl = objectPath;

      if (purpose === "profile") {
        const token2 = await SecureStore.getItemAsync("authToken");
        const saved = await fetch(`${API_URL}/api/auth/update-profile`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token2 ? { Authorization: `Bearer ${token2}` } : {}),
          },
          body: JSON.stringify({ profile_picture_url: imageUrl }),
        });
        if(!saved.ok)throw new Error("Could not save profile photo.");
        await refreshUser();
        queryClient.invalidateQueries({ queryKey: ["members"] });
      } else {
        await api.households.update(householdId, { baby_photo_url: imageUrl });
        queryClient.invalidateQueries({ queryKey: ["households"] });
      }

      setUploading(false);
      Alert.alert("Success", "Photo updated!");
    } catch (error: any) {
      setUploading(false);
      Alert.alert("Upload failed", error.message || "Could not upload the image.");
    }
  };

  const handleAddMember = async () => {
    if (!newMemberName.trim() || !newMemberEmail.trim()) {
      Alert.alert("Missing info", "Please enter both a name and email address.");
      return;
    }
    if (!newMemberEmail.includes("@")) {
      Alert.alert("Invalid email", "Please enter a valid email address.");
      return;
    }
    setAddingMember(true);
    try {
      await api.householdMembers.create({
        householdId,
        displayName: newMemberName.trim(),
        email: newMemberEmail.trim(),
        role: newMemberRole,
      });
      queryClient.invalidateQueries({ queryKey: ["members", householdId] });
      setShowAddMember(false);
      const sentTo = newMemberEmail.trim();
      setNewMemberName("");
      setNewMemberEmail("");
      setNewMemberRole("caregiver");
      Alert.alert("Invitation sent!", `An invitation email has been sent to ${sentTo}.`);
    } catch (error: any) {
      Alert.alert("Failed", error.message || "Could not add member. Please try again.");
    } finally {
      setAddingMember(false);
    }
  };

  const handleMemberPress = (member: any) => {
    setEditingMember({ ...member });
    setShowRolePicker(true);
  };

  const handleRoleSelect = (role: string) => {
    if (!editingMember) return;
    setEditingMember({ ...editingMember, role });
  };

  const handlePermissionSelect = (permission: string) => {
    if (!editingMember) return;
    setEditingMember({ ...editingMember, permission });
  };

  const handleSaveMember = () => {
    if (!editingMember) return;
    updateMember.mutate({
      id: editingMember.id,
      data: { role: editingMember.role, permission: editingMember.permission || "user" },
    });
  };

  const currentUserMember = members.find((m: any) => m.userId === user?.id || m.user_id === user?.id);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={["top", "left", "right"]}>
      <ScrollView style={{ flex: 1, padding: 16 }}>
        <View style={{ backgroundColor: colors.card, borderRadius: 16, padding: 16, marginBottom: 16 }}>
          <TouchableOpacity
            onPress={() => uploadImage("profile")}
            style={{ flexDirection: "row", alignItems: "center" }}
          >
            <View style={{ position: "relative" }}>
              <Avatar
                name={user?.username || user?.email || "U"}
                imageUrl={user?.profileImageUrl || household?.profileImageUrl || household?.profile_image_url}
                size="lg"
              />
              <View
                style={{
                  position: "absolute",
                  bottom: -2,
                  right: -2,
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  backgroundColor: colors.accent,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 2,
                  borderColor: colors.card,
                }}
              >
                <Ionicons name="camera" size={12} color="white" />
              </View>
            </View>
            <View style={{ marginLeft: 16 }}>
              <Text style={{ fontSize: 18, fontWeight: "600", color: colors.text }}>
                {user?.username || user?.email?.split("@")[0]}
              </Text>
              <Text style={{ fontSize: 14, color: colors.textSecondary }}>{user?.email}</Text>
            </View>
          </TouchableOpacity>
        </View>

        <Text style={{ fontSize: 14, fontWeight: "500", color: colors.textSecondary, marginBottom: 8, marginTop: 8 }}>
          Account
        </Text>
        <View style={{ backgroundColor: colors.card, borderRadius: 16, overflow: "hidden", marginBottom: 16 }}>
          <TouchableOpacity
            onPress={() => {
              setEditFirstName(user?.firstName || user?.username || "");
              setEditLastName(user?.lastName || "");
              setShowEditName(true);
            }}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              padding: 16,
              borderBottomWidth: 1,
              borderBottomColor: colors.border,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Ionicons name="person-outline" size={20} color={colors.textSecondary} />
              <View style={{ marginLeft: 12 }}>
                <Text style={{ fontSize: 15, color: colors.text }}>Name</Text>
                <Text style={{ fontSize: 13, color: colors.textMuted }}>
                  {[user?.firstName, user?.lastName].filter(Boolean).join(" ") || user?.username || "Not set"}
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              setNewEmail("");
              setEmailPassword("");
              setShowChangeEmail(true);
            }}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              padding: 16,
              borderBottomWidth: 1,
              borderBottomColor: colors.border,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Ionicons name="mail-outline" size={20} color={colors.textSecondary} />
              <View style={{ marginLeft: 12 }}>
                <Text style={{ fontSize: 15, color: colors.text }}>Email</Text>
                <Text style={{ fontSize: 13, color: colors.textMuted }}>{user?.email || "Not set"}</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              setCurrentPassword("");
              setNewPassword("");
              setConfirmPassword("");
              setShowCurrentPw(false);
              setShowNewPw(false);
              setShowChangePassword(true);
            }}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              padding: 16,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Ionicons name="lock-closed-outline" size={20} color={colors.textSecondary} />
              <View style={{ marginLeft: 12 }}>
                <Text style={{ fontSize: 15, color: colors.text }}>Password</Text>
                <Text style={{ fontSize: 13, color: colors.textMuted }}>Change your password</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        {households?.length > 1 && (
          <View style={{ backgroundColor: colors.card, borderRadius: 16, padding: 16, marginBottom: 16 }}>
            <Text style={{ color: colors.textSecondary }}>Household</Text>
            {households.map((home: any, index: number) => (
              <TouchableOpacity key={home.id} disabled={home.id === householdId}
                onPress={() => selectHome(home.id)} style={{ paddingVertical: 12 }}>
                <Text style={{color:colors.text}}>
                  {home.id === householdId ? "✓ " : ""}{home.babyName || home.name || "Household " + (index + 1)} · {home.permission}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <Text style={{ fontSize: 14, fontWeight: "500", color: colors.textSecondary, marginBottom: 8, marginTop: 8 }}>
          Baby
        </Text>
        <View style={{ backgroundColor: colors.card, borderRadius: 16, padding: 16, marginBottom: 16 }}>
          {editingBaby ? (
            <View>
              <TouchableOpacity
                onPress={() => uploadImage("baby")}
                style={{ alignSelf: "center", marginBottom: 16, position: "relative" }}
              >
                <View
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: 36,
                    backgroundColor: "#FEF3C7",
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                  }}
                >
                  {household?.babyPhotoUrl || household?.baby_photo_url ? (
                    <Image
                      source={{ uri: household.babyPhotoUrl || household.baby_photo_url }}
                      style={{ width: 72, height: 72, borderRadius: 36 }}
                    />
                  ) : (
                    <Text style={{ fontSize: 32 }}>👶</Text>
                  )}
                </View>
                <View
                  style={{
                    position: "absolute",
                    bottom: -2,
                    right: -2,
                    width: 24,
                    height: 24,
                    borderRadius: 12,
                    backgroundColor: colors.accent,
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: 2,
                    borderColor: colors.card,
                  }}
                >
                  <Ionicons name="camera" size={12} color="white" />
                </View>
              </TouchableOpacity>

              <Text style={{ fontSize: 14, fontWeight: "500", color: colors.textSecondary, marginBottom: 8 }}>
                Baby Name
              </Text>
              <TextInput
                value={babyName}
                onChangeText={setBabyName}
                placeholder="Enter baby's name"
                placeholderTextColor={colors.textMuted}
                style={{
                  borderWidth: 1,
                  borderColor: colors.inputBorder,
                  borderRadius: 8,
                  padding: 12,
                  fontSize: 16,
                  marginBottom: 16,
                  color: colors.text,
                  backgroundColor: colors.inputBg,
                }}
              />
              <Text style={{ fontSize: 14, fontWeight: "500", color: colors.textSecondary, marginBottom: 8 }}>
                Birth Date
              </Text>
              <TextInput
                value={babyBirthDate}
                onChangeText={setBabyBirthDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.textMuted}
                style={{
                  borderWidth: 1,
                  borderColor: colors.inputBorder,
                  borderRadius: 8,
                  padding: 12,
                  fontSize: 16,
                  marginBottom: 16,
                  color: colors.text,
                  backgroundColor: colors.inputBg,
                }}
              />
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TouchableOpacity
                  onPress={() => setEditingBaby(false)}
                  style={{
                    flex: 1,
                    paddingVertical: 12,
                    borderRadius: 8,
                    backgroundColor: colors.cardAlt,
                    alignItems: "center",
                  }}
                >
                  <Text style={{ color: colors.textSecondary, fontWeight: "500" }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleSaveBaby}
                  style={{
                    flex: 1,
                    paddingVertical: 12,
                    borderRadius: 8,
                    backgroundColor: colors.accent,
                    alignItems: "center",
                  }}
                >
                  <Text style={{ color: "white", fontWeight: "500" }}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <TouchableOpacity
              onPress={() => {
                setBabyName(household?.babyName || household?.baby_name || "");
                setBabyBirthDate(household?.babyBirthDate || household?.baby_birth_date || "");
                if(canManage) setEditingBaby(true);
              }}
              style={{ flexDirection: "row", alignItems: "center" }}
            >
              <View
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 28,
                  backgroundColor: "#FEF3C7",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                }}
              >
                {household?.babyPhotoUrl || household?.baby_photo_url ? (
                  <Image
                    source={{ uri: household.babyPhotoUrl || household.baby_photo_url }}
                    style={{ width: 56, height: 56, borderRadius: 28 }}
                  />
                ) : (
                  <Text style={{ fontSize: 24 }}>👶</Text>
                )}
              </View>
              <View style={{ marginLeft: 16, flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: "600", color: colors.text }}>
                  {household?.babyName || household?.baby_name || "Add baby name"}
                </Text>
                {(household?.babyBirthDate || household?.baby_birth_date) && (
                  <Text style={{ fontSize: 14, color: colors.textSecondary }}>
                    {formatBabyAge(household.babyBirthDate || household.baby_birth_date)}
                  </Text>
                )}
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        <Text style={{ fontSize: 14, fontWeight: "500", color: colors.textSecondary, marginBottom: 8, marginTop: 8 }}>
          Family Members
        </Text>
        <View style={{ backgroundColor: colors.card, borderRadius: 16, overflow: "hidden", marginBottom: 16 }}>
          {members.length === 0 ? (
            <View style={{ padding: 16 }}>
              <Text style={{ color: colors.textSecondary, textAlign: "center" }}>
                No family members yet
              </Text>
            </View>
          ) : (
            members.map((member: any, index: number) => {
              const isCurrentUser = member.userId === user?.id || member.user_id === user?.id;
              const memberStatus = member.status || "pending";
              const statusLabel = isCurrentUser ? "You" : memberStatus === "joined" ? "Joined" : "Pending";

              return (
                <TouchableOpacity
                  key={member.id}
                  disabled={!canManage || member.id?.startsWith("owner-") || member.userId===user?.id || (member.permission==="admin" && household?.permission!=="owner")}
                  onPress={() => handleMemberPress(member)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    padding: 16,
                    borderBottomWidth: index < members.length - 1 ? 1 : 0,
                    borderBottomColor: colors.border,
                  }}
                >
                  <Avatar
                    name={member.displayName || member.display_name || member.name}
                    role={member.role}
                    imageUrl={member.profilePictureUrl || member.profile_picture_url}
                    size="md"
                  />
                  <View style={{ marginLeft: 12, flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: "500", color: colors.text }}>
                      {member.displayName || member.display_name || member.name}
                      {isCurrentUser && " (You)"}
                    </Text>
                    <View style={{ flexDirection: "row", alignItems: "center", marginTop: 2, flexWrap: "wrap" }}>
                      <View
                        style={{
                          paddingHorizontal: 8,
                          paddingVertical: 2,
                          borderRadius: 10,
                          backgroundColor: `${ROLE_COLORS[member.role] || ROLE_COLORS.other}20`,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            color: ROLE_COLORS[member.role] || ROLE_COLORS.other,
                            textTransform: "capitalize",
                          }}
                        >
                          {member.role}
                        </Text>
                      </View>
                      <View
                        style={{
                          paddingHorizontal: 8,
                          paddingVertical: 2,
                          borderRadius: 10,
                          backgroundColor: colors.cardAlt,
                          marginLeft: 6,
                        }}
                      >
                        <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                          {PERMISSION_LABELS[member.permission] || "Can edit"}
                        </Text>
                      </View>
                      <Text style={{ fontSize: 12, color: colors.textMuted, marginLeft: 6 }}>
                        {statusLabel}
                      </Text>
                    </View>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
                </TouchableOpacity>
              );
            })
          )}

          <TouchableOpacity
            disabled={!canManage} onPress={() => setShowAddMember(true)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              padding: 16,
            }}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: colors.cardAlt,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="add" size={24} color={colors.textSecondary} />
            </View>
            <Text style={{ marginLeft: 12, fontSize: 15, color: colors.textSecondary }}>Add Family Member</Text>
          </TouchableOpacity>
        </View>

        <Text style={{ fontSize: 14, fontWeight: "500", color: colors.textSecondary, marginBottom: 8, marginTop: 8 }}>
          Preferences
        </Text>
        <View style={{ backgroundColor: colors.card, borderRadius: 16, overflow: "hidden", marginBottom: 16 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              padding: 16,
              borderBottomWidth: 1,
              borderBottomColor: colors.border,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Ionicons name="moon-outline" size={20} color={colors.textSecondary} />
              <Text style={{ marginLeft: 12, fontSize: 15, color: colors.text }}>Dark Mode</Text>
            </View>
            <Switch
              value={isDark}
              onValueChange={toggleDarkMode}
              trackColor={{ false: colors.borderStrong, true: colors.accent }}
            />
          </View>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              padding: 16,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Ionicons name="notifications-outline" size={20} color={colors.textSecondary} />
              <Text style={{ marginLeft: 12, fontSize: 15, color: colors.text }}>Notifications</Text>
            </View>
            <Switch
              value={notificationsEnabled}
              onValueChange={toggleNotifications}
              trackColor={{ false: colors.borderStrong, true: colors.accent }}
            />
          </View>
        </View>

        {/* Calendar Export */}
        <View
          style={{
            backgroundColor: colors.card,
            borderRadius: 16,
            marginBottom: 16,
            overflow: "hidden",
          }}
        >
          <View style={{ padding: 16 }}>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
              <View style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                backgroundColor: `${colors.accent}15`,
                alignItems: "center",
                justifyContent: "center",
              }}>
                <Ionicons name="calendar-outline" size={20} color={colors.accent} />
              </View>
              <View style={{ marginLeft: 12, flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: "600", color: colors.text }}>
                  Calendar Sync
                </Text>
                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 1 }}>
                  Subscribe in Google Calendar or Apple Calendar
                </Text>
              </View>
            </View>

            <Text style={{ fontSize: 12, color: colors.textMuted, marginBottom: 10, lineHeight: 17 }}>
              Anyone with this private link can read task titles and times. Generate a new link to revoke access.
            </Text>

            {loadingCalendar ? (
              <ActivityIndicator size="small" color={colors.accent} style={{ marginVertical: 12 }} />
            ) : calendarFeedUrl ? (
              <>
                <View style={{
                  backgroundColor: colors.inputBg,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: colors.inputBorder,
                  padding: 10,
                  marginBottom: 10,
                }}>
                  <Text
                    style={{ fontSize: 12, color: colors.textSecondary, fontFamily: "Courier" }}
                    numberOfLines={2}
                    selectable
                  >
                    {calendarFeedUrl}
                  </Text>
                </View>

                <View style={{ flexDirection: "row", gap: 8, opacity: regeneratingCalendar ? 0.5 : 1 }}>
                  <TouchableOpacity
                    onPress={handleCopyCalendarUrl}
                    disabled={regeneratingCalendar}
                    style={{
                      flex: 1,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                      paddingVertical: 10,
                      borderRadius: 10,
                      backgroundColor: calendarCopied ? `${colors.accent}20` : colors.cardAlt,
                    }}
                  >
                    <Ionicons
                      name={calendarCopied ? "checkmark-circle" : "copy-outline"}
                      size={16}
                      color={calendarCopied ? colors.accent : colors.text}
                    />
                    <Text style={{ fontSize: 13, fontWeight: "600", color: calendarCopied ? colors.accent : colors.text }}>
                      {calendarCopied ? "Copied!" : "Copy URL"}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={handleShareCalendarUrl}
                    disabled={regeneratingCalendar}
                    style={{
                      flex: 1,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                      paddingVertical: 10,
                      borderRadius: 10,
                      backgroundColor: colors.cardAlt,
                    }}
                  >
                    <Ionicons name="share-outline" size={16} color={colors.text} />
                    <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text }}>
                      Share
                    </Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  onPress={handleRegenerateCalendar}
                  disabled={regeneratingCalendar}
                  style={{ alignItems: "center", marginTop: 10, flexDirection: "row", justifyContent: "center", gap: 6 }}
                >
                  {regeneratingCalendar && (
                    <ActivityIndicator size="small" color={colors.textMuted} />
                  )}
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>
                    {regeneratingCalendar ? "Generating..." : "Generate new link"}
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <Text style={{ fontSize: 13, color: colors.textMuted, textAlign: "center", marginVertical: 8 }}>
                Unable to load calendar link
              </Text>
            )}
          </View>
        </View>

        <AccountControls homes={households} />
        <TouchableOpacity
          style={{
            backgroundColor: colors.danger,
            borderRadius: 16,
            padding: 16,
            marginBottom: 32,
          }}
          onPress={handleLogout}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="log-out-outline" size={20} color={colors.dangerText} />
            <Text style={{ marginLeft: 8, fontSize: 15, fontWeight: "500", color: colors.dangerText }}>
              Sign Out
            </Text>
          </View>
        </TouchableOpacity>
      </ScrollView>

      <Modal visible={showRolePicker} transparent animationType="fade">
        <Pressable
          style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: "center", alignItems: "center" }}
          onPress={() => { setShowRolePicker(false); setEditingMember(null); }}
        >
          <Pressable
            style={{
              backgroundColor: colors.card,
              borderRadius: 20,
              padding: 24,
              width: "90%",
              maxWidth: 380,
              maxHeight: "85%",
            }}
          >
            <ScrollView bounces={false} showsVerticalScrollIndicator={false}>
              <Text style={{ fontSize: 18, fontWeight: "600", color: colors.text, marginBottom: 4 }}>
                {editingMember?.displayName || editingMember?.display_name || editingMember?.name}
              </Text>
              <Text style={{ fontSize: 14, color: colors.textMuted, marginBottom: 20 }}>
                {editingMember?.email || "No email"}
              </Text>

              <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textMuted, letterSpacing: 0.5, marginBottom: 10 }}>
                ROLE
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 20 }}>
                {ALL_ROLES.map((role) => {
                  const isActive = editingMember?.role === role.id;
                  return (
                    <TouchableOpacity
                      key={role.id}
                      onPress={() => handleRoleSelect(role.id)}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        paddingVertical: 8,
                        paddingHorizontal: 12,
                        borderRadius: 20,
                        marginRight: 8,
                        marginBottom: 8,
                        backgroundColor: isActive ? `${ROLE_COLORS[role.id]}30` : colors.cardAlt,
                        borderWidth: isActive ? 1.5 : 0,
                        borderColor: isActive ? ROLE_COLORS[role.id] : "transparent",
                      }}
                    >
                      <View
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 10,
                          backgroundColor: ROLE_COLORS[role.id] || ROLE_COLORS.other,
                          marginRight: 6,
                        }}
                      />
                      <Text style={{
                        fontSize: 14,
                        color: isActive ? colors.text : colors.textSecondary,
                        fontWeight: isActive ? "600" : "400",
                      }}>
                        {role.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textMuted, letterSpacing: 0.5, marginBottom: 10 }}>
                ACCESS LEVEL
              </Text>
              {PERMISSION_LEVELS.map((perm) => {
                const isActive = (editingMember?.permission || "user") === perm.id;
                return (
                  <TouchableOpacity
                    key={perm.id}
                    onPress={() => handlePermissionSelect(perm.id)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      paddingVertical: 12,
                      paddingHorizontal: 12,
                      borderRadius: 10,
                      marginBottom: 4,
                      backgroundColor: isActive ? `${colors.accent}15` : "transparent",
                    }}
                  >
                    <Ionicons
                      name={perm.icon as any}
                      size={20}
                      color={isActive ? colors.accent : colors.textMuted}
                      style={{ marginRight: 12 }}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={{
                        fontSize: 15,
                        color: colors.text,
                        fontWeight: isActive ? "600" : "400",
                      }}>
                        {perm.label}
                      </Text>
                      <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 1 }}>
                        {perm.description}
                      </Text>
                    </View>
                    {isActive && <Ionicons name="checkmark-circle" size={22} color={colors.accent} />}
                  </TouchableOpacity>
                );
              })}

              {updateMember.isPending && (
                <ActivityIndicator style={{ marginTop: 12 }} color={colors.accent} />
              )}

              <TouchableOpacity
                onPress={handleSaveMember}
                disabled={updateMember.isPending}
                style={{
                  marginTop: 16,
                  paddingVertical: 14,
                  borderRadius: 12,
                  backgroundColor: colors.accent,
                  alignItems: "center",
                }}
              >
                <Text style={{ color: "white", fontWeight: "600", fontSize: 15 }}>Save Changes</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => { setShowRolePicker(false); setEditingMember(null); }}
                style={{
                  marginTop: 8,
                  paddingVertical: 12,
                  borderRadius: 10,
                  alignItems: "center",
                }}
              >
                <Text style={{ color: colors.textSecondary, fontWeight: "500", fontSize: 15 }}>Cancel</Text>
              </TouchableOpacity>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={showAddMember} transparent animationType="fade">
        <Pressable
          style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: "center", alignItems: "center" }}
          onPress={() => setShowAddMember(false)}
        >
          <Pressable
            style={{
              backgroundColor: colors.card,
              borderRadius: 20,
              padding: 24,
              width: "85%",
              maxWidth: 360,
            }}
          >
            <Text style={{ fontSize: 18, fontWeight: "600", color: colors.text, marginBottom: 16 }}>
              Add Family Member
            </Text>

            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textMuted, letterSpacing: 0.5, marginBottom: 6 }}>
              NAME
            </Text>
            <TextInput
              value={newMemberName}
              onChangeText={setNewMemberName}
              placeholder="e.g., Grandma, Nanny Sarah"
              placeholderTextColor={colors.textMuted}
              style={{
                borderWidth: 1,
                borderColor: colors.inputBorder,
                borderRadius: 10,
                padding: 12,
                fontSize: 16,
                color: colors.text,
                backgroundColor: colors.inputBg,
                marginBottom: 14,
              }}
            />

            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textMuted, letterSpacing: 0.5, marginBottom: 6 }}>
              EMAIL
            </Text>
            <TextInput
              value={newMemberEmail}
              onChangeText={setNewMemberEmail}
              placeholder="email@example.com"
              placeholderTextColor={colors.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              style={{
                borderWidth: 1,
                borderColor: colors.inputBorder,
                borderRadius: 10,
                padding: 12,
                fontSize: 16,
                color: colors.text,
                backgroundColor: colors.inputBg,
                marginBottom: 14,
              }}
            />

            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textMuted, letterSpacing: 0.5, marginBottom: 10 }}>
              ROLE
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 20 }}>
              {ALL_ROLES.map((role) => {
                const isActive = newMemberRole === role.id;
                return (
                  <TouchableOpacity
                    key={role.id}
                    onPress={() => setNewMemberRole(role.id)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 16,
                      marginRight: 8,
                      backgroundColor: isActive ? ROLE_COLORS[role.id] : `${ROLE_COLORS[role.id]}20`,
                    }}
                  >
                    <Text style={{
                      fontSize: 13,
                      fontWeight: "600",
                      color: isActive ? "white" : ROLE_COLORS[role.id],
                    }}>
                      {role.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={{ flexDirection: "row", gap: 10 }}>
              <TouchableOpacity
                onPress={() => setShowAddMember(false)}
                style={{
                  flex: 1,
                  paddingVertical: 14,
                  borderRadius: 10,
                  backgroundColor: colors.cardAlt,
                  alignItems: "center",
                }}
              >
                <Text style={{ color: colors.textSecondary, fontWeight: "500", fontSize: 15 }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleAddMember}
                disabled={addingMember}
                style={{
                  flex: 1,
                  paddingVertical: 14,
                  borderRadius: 10,
                  backgroundColor: colors.accent,
                  alignItems: "center",
                  opacity: addingMember ? 0.6 : 1,
                }}
              >
                {addingMember ? (
                  <ActivityIndicator color="white" size="small" />
                ) : (
                  <Text style={{ color: "white", fontWeight: "600", fontSize: 15 }}>Send Invite</Text>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Edit Name Modal */}
      <Modal visible={showEditName} transparent animationType="fade">
        <Pressable
          style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: "center", alignItems: "center" }}
          onPress={() => setShowEditName(false)}
        >
          <Pressable
            style={{ backgroundColor: colors.card, borderRadius: 20, padding: 24, width: "85%", maxWidth: 360 }}
          >
            <Text style={{ fontSize: 18, fontWeight: "600", color: colors.text, marginBottom: 16 }}>Edit Name</Text>

            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textMuted, letterSpacing: 0.5, marginBottom: 6 }}>
              FIRST NAME
            </Text>
            <TextInput
              value={editFirstName}
              onChangeText={setEditFirstName}
              placeholder="First name"
              placeholderTextColor={colors.textMuted}
              autoFocus
              style={{
                borderWidth: 1, borderColor: colors.inputBorder, borderRadius: 10, padding: 12,
                fontSize: 16, color: colors.text, backgroundColor: colors.inputBg, marginBottom: 14,
              }}
            />

            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textMuted, letterSpacing: 0.5, marginBottom: 6 }}>
              LAST NAME
            </Text>
            <TextInput
              value={editLastName}
              onChangeText={setEditLastName}
              placeholder="Last name (optional)"
              placeholderTextColor={colors.textMuted}
              style={{
                borderWidth: 1, borderColor: colors.inputBorder, borderRadius: 10, padding: 12,
                fontSize: 16, color: colors.text, backgroundColor: colors.inputBg, marginBottom: 20,
              }}
            />

            <View style={{ flexDirection: "row", gap: 10 }}>
              <TouchableOpacity
                onPress={() => setShowEditName(false)}
                style={{ flex: 1, paddingVertical: 14, borderRadius: 10, backgroundColor: colors.cardAlt, alignItems: "center" }}
              >
                <Text style={{ color: colors.textSecondary, fontWeight: "500", fontSize: 15 }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSaveName}
                disabled={savingName}
                style={{ flex: 1, paddingVertical: 14, borderRadius: 10, backgroundColor: colors.accent, alignItems: "center", opacity: savingName ? 0.6 : 1 }}
              >
                {savingName ? (
                  <ActivityIndicator color="white" size="small" />
                ) : (
                  <Text style={{ color: "white", fontWeight: "600", fontSize: 15 }}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Change Password Modal */}
      <Modal visible={showChangePassword} transparent animationType="fade">
        <Pressable
          style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: "center", alignItems: "center" }}
          onPress={() => setShowChangePassword(false)}
        >
          <Pressable
            style={{ backgroundColor: colors.card, borderRadius: 20, padding: 24, width: "85%", maxWidth: 360 }}
          >
            <Text style={{ fontSize: 18, fontWeight: "600", color: colors.text, marginBottom: 16 }}>Change Password</Text>

            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textMuted, letterSpacing: 0.5, marginBottom: 6 }}>
              CURRENT PASSWORD
            </Text>
            <View style={{ position: "relative", marginBottom: 14 }}>
              <TextInput
                value={currentPassword}
                onChangeText={setCurrentPassword}
                placeholder="Enter current password"
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!showCurrentPw}
                style={{
                  borderWidth: 1, borderColor: colors.inputBorder, borderRadius: 10, padding: 12, paddingRight: 44,
                  fontSize: 16, color: colors.text, backgroundColor: colors.inputBg,
                }}
              />
              <TouchableOpacity
                onPress={() => setShowCurrentPw(!showCurrentPw)}
                style={{ position: "absolute", right: 12, top: 12 }}
              >
                <Ionicons name={showCurrentPw ? "eye-off-outline" : "eye-outline"} size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textMuted, letterSpacing: 0.5, marginBottom: 6 }}>
              NEW PASSWORD
            </Text>
            <View style={{ position: "relative", marginBottom: 14 }}>
              <TextInput
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="At least 8 characters"
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!showNewPw}
                style={{
                  borderWidth: 1, borderColor: colors.inputBorder, borderRadius: 10, padding: 12, paddingRight: 44,
                  fontSize: 16, color: colors.text, backgroundColor: colors.inputBg,
                }}
              />
              <TouchableOpacity
                onPress={() => setShowNewPw(!showNewPw)}
                style={{ position: "absolute", right: 12, top: 12 }}
              >
                <Ionicons name={showNewPw ? "eye-off-outline" : "eye-outline"} size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textMuted, letterSpacing: 0.5, marginBottom: 6 }}>
              CONFIRM NEW PASSWORD
            </Text>
            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Re-enter new password"
              placeholderTextColor={colors.textMuted}
              secureTextEntry={!showNewPw}
              style={{
                borderWidth: 1, borderColor: colors.inputBorder, borderRadius: 10, padding: 12,
                fontSize: 16, color: colors.text, backgroundColor: colors.inputBg, marginBottom: 20,
              }}
            />

            <View style={{ flexDirection: "row", gap: 10 }}>
              <TouchableOpacity
                onPress={() => setShowChangePassword(false)}
                style={{ flex: 1, paddingVertical: 14, borderRadius: 10, backgroundColor: colors.cardAlt, alignItems: "center" }}
              >
                <Text style={{ color: colors.textSecondary, fontWeight: "500", fontSize: 15 }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleChangePassword}
                disabled={savingPassword}
                style={{ flex: 1, paddingVertical: 14, borderRadius: 10, backgroundColor: colors.accent, alignItems: "center", opacity: savingPassword ? 0.6 : 1 }}
              >
                {savingPassword ? (
                  <ActivityIndicator color="white" size="small" />
                ) : (
                  <Text style={{ color: "white", fontWeight: "600", fontSize: 15 }}>Change</Text>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Change Email Modal */}
      <Modal visible={showChangeEmail} transparent animationType="fade">
        <Pressable
          style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: "center", alignItems: "center" }}
          onPress={() => setShowChangeEmail(false)}
        >
          <Pressable
            style={{ backgroundColor: colors.card, borderRadius: 20, padding: 24, width: "85%", maxWidth: 360 }}
          >
            <Text style={{ fontSize: 18, fontWeight: "600", color: colors.text, marginBottom: 4 }}>Change Email</Text>
            <Text style={{ fontSize: 13, color: colors.textMuted, marginBottom: 16 }}>
              A confirmation link will be sent to your new email address.
            </Text>

            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textMuted, letterSpacing: 0.5, marginBottom: 6 }}>
              CURRENT EMAIL
            </Text>
            <Text style={{ fontSize: 15, color: colors.textSecondary, marginBottom: 14, paddingHorizontal: 4 }}>
              {user?.email}
            </Text>

            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textMuted, letterSpacing: 0.5, marginBottom: 6 }}>
              NEW EMAIL
            </Text>
            <TextInput
              value={newEmail}
              onChangeText={setNewEmail}
              placeholder="new@email.com"
              placeholderTextColor={colors.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoFocus
              style={{
                borderWidth: 1, borderColor: colors.inputBorder, borderRadius: 10, padding: 12,
                fontSize: 16, color: colors.text, backgroundColor: colors.inputBg, marginBottom: 14,
              }}
            />

            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textMuted, letterSpacing: 0.5, marginBottom: 6 }}>
              CONFIRM WITH PASSWORD
            </Text>
            <TextInput
              value={emailPassword}
              onChangeText={setEmailPassword}
              placeholder="Enter your password"
              placeholderTextColor={colors.textMuted}
              secureTextEntry
              style={{
                borderWidth: 1, borderColor: colors.inputBorder, borderRadius: 10, padding: 12,
                fontSize: 16, color: colors.text, backgroundColor: colors.inputBg, marginBottom: 20,
              }}
            />

            <View style={{ flexDirection: "row", gap: 10 }}>
              <TouchableOpacity
                onPress={() => setShowChangeEmail(false)}
                style={{ flex: 1, paddingVertical: 14, borderRadius: 10, backgroundColor: colors.cardAlt, alignItems: "center" }}
              >
                <Text style={{ color: colors.textSecondary, fontWeight: "500", fontSize: 15 }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleRequestEmailChange}
                disabled={savingEmail}
                style={{ flex: 1, paddingVertical: 14, borderRadius: 10, backgroundColor: colors.accent, alignItems: "center", opacity: savingEmail ? 0.6 : 1 }}
              >
                {savingEmail ? (
                  <ActivityIndicator color="white" size="small" />
                ) : (
                  <Text style={{ color: "white", fontWeight: "600", fontSize: 15 }}>Send Link</Text>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {uploading && (
        <View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: colors.overlay,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View style={{ backgroundColor: colors.card, borderRadius: 16, padding: 24, alignItems: "center" }}>
            <ActivityIndicator size="large" color={colors.accent} />
            <Text style={{ marginTop: 12, fontSize: 15, color: colors.textSecondary }}>Uploading photo...</Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}
