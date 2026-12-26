import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  Animated,
  Dimensions,
  PanResponder,
  KeyboardAvoidingView,
  Platform,
  Modal,
  Image,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { format, addDays, subDays, isToday, isYesterday, parseISO } from "date-fns";
import * as ImagePicker from "expo-image-picker";
import { getApiUrl } from "../api/client";
import { api } from "../api/client";
import Avatar from "./Avatar";
import { useTheme } from "../contexts/ThemeContext";
import { useAuth } from "../contexts/AuthContext";
import { launchCamera, launchGallery, uploadPhoto, getPhotoUrl } from "../utils/photoUpload";

const API_URL = getApiUrl();

const SCREEN_HEIGHT = Dimensions.get("window").height;
const SHEET_HEIGHT = SCREEN_HEIGHT * 0.92;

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

const ROLE_COLORS: Record<string, string> = {
  mom: "#E8A598",
  dad: "#8EB8D4",
  parent: "#8FAE8B",
  caregiver: "#9B8BB8",
  nanny: "#F5B971",
  grandparent: "#C4A484",
  other: "#9CA3AF",
};

interface TaskDetailSheetProps {
  task: any;
  visible: boolean;
  readOnly?:boolean;
  onClose: () => void;
  members?: any[];
  parentAName?: string;
  parentBName?: string;
  householdId?: string;
}

export default function TaskDetailSheet({
  task,
  visible,
  readOnly=false,
  onClose,
  members = [],
  parentAName = "Mom",
  parentBName = "Dad",
  householdId,
}: TaskDetailSheetProps) {
  const { colors } = useTheme();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [previews,setPreviews]=useState<Record<string,string>>({});
  const [editedTask, setEditedTask] = useState(task);
  const [isRendered, setIsRendered] = useState(false);
  const [showDuplicatePicker, setShowDuplicatePicker] = useState(false);
  const [duplicateDate, setDuplicateDate] = useState(new Date());
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [comments, setComments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState("");
  const [sendingComment, setSendingComment] = useState(false);
  const [loadingComments, setLoadingComments] = useState(false);

  const translateY = useRef(new Animated.Value(SHEET_HEIGHT)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        return gestureState.dy > 8 && Math.abs(gestureState.dy) > Math.abs(gestureState.dx);
      },
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dy > 0) {
          translateY.setValue(gestureState.dy);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dy > 100 || gestureState.vy > 0.5) {
          closeSheet();
        } else {
          Animated.spring(translateY, {
            toValue: 0,
            useNativeDriver: true,
            tension: 65,
            friction: 11,
          }).start();
        }
      },
    })
  ).current;

  const taskIdRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (task?.id) {
      taskIdRef.current = task.id;
    }
  }, [task?.id]);

  const refetchTasks = () => {
    if (householdId) {
      queryClient.refetchQueries({ queryKey: ["tasks", householdId] });
    } else {
      queryClient.refetchQueries({ queryKey: ["tasks"] });
    }
  };

  const updateTask = useMutation({
    mutationFn: (data: any) => {
      const id = taskIdRef.current || task?.id;
      if (!id) return Promise.reject(new Error("No task selected"));
      return api.tasks.update(id, data);
    },
    onSuccess: () => {
      refetchTasks();
      closeSheet();
    },
    onError: (error: any) => {
      Alert.alert("Error", error?.message || "Failed to update task.");
    },
  });

  const deleteTask = useMutation({
    mutationFn: () => {
      const id = taskIdRef.current || task?.id;
      if (!id) return Promise.reject(new Error("No task selected"));
      return api.tasks.delete(id);
    },
    onSuccess: () => {
      refetchTasks();
      closeSheet();
    },
    onError: (error: any) => {
      Alert.alert("Error", error?.message || "Failed to delete task.");
    },
  });

  const duplicateTask = useMutation({
    mutationFn: (data: any) => api.tasks.create(data),
    onSuccess: () => {
      refetchTasks();
      setShowDuplicatePicker(false);
      Alert.alert("Duplicated", "Task copied to the selected date.");
    },
    onError: (error: any) => {
      Alert.alert("Error", error?.message || "Failed to duplicate task.");
    },
  });

  useEffect(() => {
    if (task) {
      setPreviews({});
      setEditedTask(task);
    }
  }, [task]);

  useEffect(() => {
    if (visible) {
      setIsRendered(true);
      translateY.setValue(SHEET_HEIGHT);
      backdropOpacity.setValue(0);

      Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: true,
          tension: 50,
          friction: 12,
          velocity: 3,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    } else if (isRendered) {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: SHEET_HEIGHT,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start(() => {
        setIsRendered(false);
      });
    }
  }, [visible]);

  const closeSheet = () => {
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: SHEET_HEIGHT,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setIsRendered(false);
      onClose();
    });
  };

  const loadComments = async (taskId: string) => {
    setLoadingComments(true);
    try {
      const data = await api.comments.list(taskId);
      setComments(data || []);
    } catch {
      setComments([]);
    } finally {
      setLoadingComments(false);
    }
  };

  useEffect(() => {
    if (visible && task?.id) {
      loadComments(task.id);
      setNewComment("");
    }
  }, [visible, task?.id]);

  const handleSendComment = async () => {
    if (!newComment.trim() || !task?.id) return;
    setSendingComment(true);
    try {
      await api.comments.create(task.id, newComment.trim());
      setNewComment("");
      loadComments(task.id);
    } catch (e: any) {
      Alert.alert("Error", e.message || "Failed to send comment.");
    } finally {
      setSendingComment(false);
    }
  };

  const handleDeleteComment = (commentId: string) => {
    Alert.alert("Delete Comment", "Remove this comment?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await api.comments.delete(commentId);
            loadComments(task.id);
          } catch (e: any) {
            Alert.alert("Error", e.message || "Failed to delete comment.");
          }
        },
      },
    ]);
  };

  const formatCommentTime = (dateStr: string) => {
    try {
      const d = parseISO(dateStr);
      const now = new Date();
      const diffMs = now.getTime() - d.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      if (diffMins < 1) return "just now";
      if (diffMins < 60) return `${diffMins}m ago`;
      const diffHrs = Math.floor(diffMins / 60);
      if (diffHrs < 24) return `${diffHrs}h ago`;
      const diffDays = Math.floor(diffHrs / 24);
      if (diffDays < 7) return `${diffDays}d ago`;
      return format(d, "MMM d");
    } catch {
      return "";
    }
  };

  if (!isRendered || !task || !editedTask) return null;

  const taskType = task.taskType || task.task_type || "custom";
  const taskInfo = TASK_TYPES[taskType] || TASK_TYPES.custom;

  const handleStatusChange = (status: string) => {
    setEditedTask({ ...editedTask, status });
  };

  const handleSave = () => {
    if(readOnly || uploadingPhoto || updateTask.isPending) return;
    const payload:Record<string,unknown>={};
    for(const key of ["start_time","duration","date","notes","assignee","status","photos","photo_url"]) {
      if(editedTask[key]!==task[key]) payload[key]=editedTask[key];
    }
    if(!Object.keys(payload).length){closeSheet();return;}
    payload.expected_updated_at=task.updatedAt || task.updated_at;
    updateTask.mutate(payload);
  };

  const getTaskPhotos = (): string[] => {
    let photos: string[] = [];
    const rawPhotos = editedTask.photos || task?.photos;
    if (rawPhotos) {
      try {
        const parsed = typeof rawPhotos === "string" ? JSON.parse(rawPhotos) : rawPhotos;
        if (Array.isArray(parsed)) {
          photos = parsed.map((p: any) => typeof p === "string" ? p : p.objectPath).filter(Boolean);
        }
      } catch {}
    }
    const legacyPhoto = editedTask.photo_url === undefined ? editedTask.photoUrl : editedTask.photo_url;
    if (legacyPhoto && !photos.includes(legacyPhoto)) {
      photos.unshift(legacyPhoto);
    }
    return photos;
  };

  const handleAddPhoto = async (source: "camera" | "gallery") => {
    const currentPhotos = getTaskPhotos();
    if (currentPhotos.length >= 3) {
      Alert.alert("Limit reached", "Maximum 3 photos per task.");
      return;
    }
    setUploadingPhoto(true);
    try {
      const asset = source === "camera" ? await launchCamera() : await launchGallery();
      if (!asset) { setUploadingPhoto(false); return; }

      const result = await uploadPhoto(asset,householdId);
      if (!result) {
        Alert.alert("Error", "Failed to upload photo");
        setUploadingPhoto(false);
        return;
      }

      const newPhotos = [...currentPhotos.map(p => ({ objectPath: p, capturedAt: new Date().toISOString() })),
        { objectPath: result.objectPath, capturedAt: new Date().toISOString() }];
      setEditedTask({ ...editedTask, photos: newPhotos, photo_url: newPhotos[0]?.objectPath });
      setPreviews(previous=>({...previous,[result.objectPath]:asset.uri}));
    } catch (error) {
      console.error("Photo upload error:", error);
      Alert.alert("Error", "Failed to upload photo");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = (index: number) => {
    const currentPhotos = getTaskPhotos();
    const newPhotos = currentPhotos.filter((_, i) => i !== index).map(p => ({ objectPath: p, capturedAt: new Date().toISOString() }));
    const newPhotoUrl = newPhotos[0]?.objectPath || null;
    setEditedTask({ ...editedTask, photos: newPhotos, photo_url: newPhotoUrl, photoUrl: newPhotoUrl });

  };

  const handleDelete = () => {
    Alert.alert("Delete Task", "Are you sure you want to delete this task?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteTask.mutate() },
    ]);
  };

  const handleDuplicate = () => {
    setDuplicateDate(new Date());
    setShowDuplicatePicker(true);
  };

  const confirmDuplicate = () => {
    const sourceTask = editedTask || task;
    if (!sourceTask) return;
    const householdId = sourceTask.householdId || sourceTask.household_id;
    duplicateTask.mutate({
      task_type: sourceTask.taskType || sourceTask.task_type,
      title: sourceTask.title,
      duration: sourceTask.duration,
      date: format(duplicateDate, "yyyy-MM-dd"),
      start_time: sourceTask.startTime || sourceTask.start_time,
      status: sourceTask.status || "completed",
      assignee: sourceTask.assignee,
      notes: sourceTask.notes,
      household_id: householdId,
    });
  };

  const formatDateLabel = (dateStr: string) => {
    try {
      const d = parseISO(dateStr);
      if (isToday(d)) return "Today";
      if (isYesterday(d)) return "Yesterday";
      return format(d, "EEE, MMM d");
    } catch {
      return dateStr;
    }
  };

  const shiftDate = (direction: number) => {
    const currentDate = editedTask.date ? parseISO(editedTask.date) : new Date();
    const newDate = direction > 0 ? addDays(currentDate, 1) : subDays(currentDate, 1);
    setEditedTask({ ...editedTask, date: format(newDate, "yyyy-MM-dd") });
  };

  const assignees: Array<{ id: string; name: string; role: string; imageUrl?: string | undefined }> = [
    { id: "parent-a", name: parentAName, role: "mom", imageUrl: undefined },
    { id: "parent-b", name: parentBName, role: "dad", imageUrl: undefined },
    ...members
      .filter((m: any) => m.status === "joined")
      .map((m: any) => ({
        id: m.id,
        name: m.displayName || m.display_name,
        role: m.role,
        imageUrl: m.profilePictureUrl || m.profile_picture_url,
      })),
  ];

  if (readOnly) return (
    <Modal visible={visible} presentationStyle="pageSheet" onRequestClose={onClose}>
      <ScrollView style={{backgroundColor:colors.bg}} contentContainerStyle={{padding:28,gap:16}}>
        <TouchableOpacity onPress={onClose}><Text style={{color:colors.accent}}>Close</Text></TouchableOpacity>
        <Text style={{fontSize:22,fontWeight:"700",color:colors.text}}>{task.title}</Text>
        <Text style={{color:colors.textSecondary}}>View only · {task.date} {task.startTime}</Text>
        <Text style={{color:colors.text}}>{task.notes}</Text>
        {getTaskPhotos().map(path=><Image key={path} source={{uri:getPhotoUrl(path)}} style={{width:"100%",height:200,borderRadius:12}}/>)}
        {comments.map(comment=><Text style={{color:colors.text}} key={comment.id}>{comment.authorName} · {comment.content}</Text>)}
      </ScrollView>
    </Modal>
  );

  return (
    <Modal
      visible={isRendered}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={closeSheet}
    >
      <View
        style={{
          flex: 1,
        }}
      >
        <Animated.View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: colors.overlay,
            opacity: backdropOpacity,
          }}
        >
          <TouchableOpacity
            style={{ flex: 1 }}
            activeOpacity={1}
            onPress={closeSheet}
          />
        </Animated.View>

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1, justifyContent: "flex-end" }}
          pointerEvents="box-none"
        >
        <Animated.View
          style={{
            backgroundColor: colors.card,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            height: SHEET_HEIGHT,
            transform: [{ translateY }],
            shadowColor: "#000",
            shadowOffset: { width: 0, height: -4 },
            shadowOpacity: 0.15,
            shadowRadius: 12,
            elevation: 20,
          }}
        >
          <View {...panResponder.panHandlers}>
            <View style={{ alignItems: "center", paddingTop: 10, paddingBottom: 6 }}>
              <View
                style={{
                  width: 40,
                  height: 5,
                  backgroundColor: colors.borderStrong,
                  borderRadius: 3,
                }}
              />
            </View>

            <View style={{ alignItems: "center", paddingVertical: 16 }}>
              <View
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: 36,
                  backgroundColor: colors.bg,
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 10,
                }}
              >
                <Text style={{ fontSize: 40 }}>{taskInfo.icon}</Text>
              </View>
              <Text style={{ fontSize: 22, fontWeight: "700", color: colors.text }}>
                {task.title || taskInfo.label}
              </Text>
            </View>
          </View>

          <ScrollView
            style={{ flex: 1, paddingHorizontal: 24 }}
            bounces={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ flexGrow: 1, paddingBottom: 40 }}
          >
            <View style={{ marginBottom: 20 }}>
              <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textMuted, letterSpacing: 0.5, marginBottom: 8 }}>
                DATE
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 }}>
                <TouchableOpacity onPress={() => shiftDate(-1)} style={{ padding: 8 }}>
                  <Ionicons name="chevron-back" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
                <View style={{
                  backgroundColor: colors.inputBg,
                  borderWidth: 1,
                  borderColor: colors.inputBorder,
                  borderRadius: 12,
                  paddingHorizontal: 20,
                  paddingVertical: 10,
                  minWidth: 140,
                  alignItems: "center",
                }}>
                  <Text style={{ fontSize: 15, fontWeight: "500", color: colors.text }}>
                    {formatDateLabel(editedTask.date || task.date)}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => shiftDate(1)} style={{ padding: 8 }}>
                  <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={{ flexDirection: "row", gap: 16, marginBottom: 20 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textMuted, letterSpacing: 0.5, marginBottom: 8 }}>
                  TIME
                </Text>
                <TextInput
                  value={editedTask.start_time || editedTask.startTime || ""}
                  onChangeText={(text) => setEditedTask({ ...editedTask, start_time: text })}
                  placeholder="HH:MM"
                  placeholderTextColor={colors.borderStrong}
                  style={{
                    borderWidth: 1,
                    borderColor: colors.inputBorder,
                    borderRadius: 12,
                    padding: 12,
                    fontSize: 16,
                    backgroundColor: colors.inputBg,
                    color: colors.text,
                  }}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textMuted, letterSpacing: 0.5, marginBottom: 8 }}>
                  DURATION
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {[5, 10, 15, 30, 60, 90].map((d) => {
                    const isActive = (editedTask.duration || 30) === d;
                    return (
                      <TouchableOpacity
                        key={d}
                        onPress={() => setEditedTask({ ...editedTask, duration: d })}
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 8,
                          borderRadius: 10,
                          backgroundColor: isActive ? colors.accent : colors.cardAlt,
                        }}
                      >
                        <Text
                          style={{
                            color: isActive ? "white" : colors.textSecondary,
                            fontSize: 13,
                            fontWeight: isActive ? "600" : "400",
                          }}
                        >
                          {d < 60 ? `${d}m` : `${d / 60}h`}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </View>

            <View style={{ marginBottom: 20 }}>
              <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textMuted, letterSpacing: 0.5, marginBottom: 12 }}>
                ASSIGNED TO
              </Text>
              <View style={{ flexDirection: "row", gap: 20, justifyContent: "center" }}>
                {assignees.map((a) => {
                  const isActive = (editedTask.assignee || editedTask.assigneeId || editedTask.assignee_id) === a.id;
                  return (
                    <TouchableOpacity
                      key={a.id}
                      onPress={() => setEditedTask({ ...editedTask, assignee: a.id })}
                      style={{ alignItems: "center" }}
                    >
                      <View
                        style={{
                          borderWidth: 3,
                          borderColor: isActive ? colors.accent : "transparent",
                          borderRadius: 26,
                          padding: 2,
                        }}
                      >
                        <Avatar name={a.name} role={a.role} imageUrl={a.imageUrl} size="md" />
                      </View>
                      <Text style={{
                        fontSize: 12,
                        color: isActive ? colors.text : colors.textMuted,
                        marginTop: 6,
                        fontWeight: isActive ? "600" : "400",
                      }}>
                        {a.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={{ marginBottom: 20 }}>
              <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textMuted, letterSpacing: 0.5, marginBottom: 8 }}>
                NOTES
              </Text>
              <TextInput
                value={editedTask.notes || ""}
                onChangeText={(text) => setEditedTask({ ...editedTask, notes: text })}
                placeholder="Add notes..."
                placeholderTextColor={colors.borderStrong}
                multiline
                numberOfLines={2}
                style={{
                  borderWidth: 1,
                  borderColor: colors.inputBorder,
                  borderRadius: 12,
                  padding: 14,
                  fontSize: 15,
                  minHeight: 60,
                  backgroundColor: colors.inputBg,
                  textAlignVertical: "top",
                  color: colors.text,
                }}
              />
            </View>

            <View style={{ marginBottom: 20 }}>
              <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textMuted, letterSpacing: 0.5, marginBottom: 8 }}>
                PHOTOS {getTaskPhotos().length > 0 ? `(${getTaskPhotos().length}/3)` : ""}
              </Text>
              <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                {getTaskPhotos().map((photoPath, idx) => (
                  <View key={idx} style={{ width: 90, height: 90, borderRadius: 12, overflow: "hidden", position: "relative" }}>
                    <Image
                      source={{ uri: previews[photoPath] || getPhotoUrl(photoPath) }}
                      style={{ width: 90, height: 90 }}
                      resizeMode="cover"
                    />
                    <TouchableOpacity
                      onPress={() => handleRemovePhoto(idx)}
                      style={{
                        position: "absolute", top: 4, right: 4,
                        width: 22, height: 22, borderRadius: 11,
                        backgroundColor: "rgba(0,0,0,0.6)",
                        alignItems: "center", justifyContent: "center",
                      }}
                    >
                      <Ionicons name="close" size={13} color="white" />
                    </TouchableOpacity>
                  </View>
                ))}
                {getTaskPhotos().length < 3 && (
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <TouchableOpacity
                      onPress={() => handleAddPhoto("camera")}
                      disabled={uploadingPhoto}
                      style={{
                        width: 90, height: 90,
                        borderWidth: 2, borderStyle: "dashed",
                        borderColor: colors.borderStrong,
                        borderRadius: 12,
                        alignItems: "center", justifyContent: "center",
                      }}
                    >
                      {uploadingPhoto ? (
                        <ActivityIndicator size="small" color={colors.accent} />
                      ) : (
                        <>
                          <Ionicons name="camera" size={22} color={colors.textMuted} />
                          <Text style={{ fontSize: 10, color: colors.textMuted, marginTop: 2 }}>Camera</Text>
                        </>
                      )}
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleAddPhoto("gallery")}
                      disabled={uploadingPhoto}
                      style={{
                        width: 90, height: 90,
                        borderWidth: 2, borderStyle: "dashed",
                        borderColor: colors.borderStrong,
                        borderRadius: 12,
                        alignItems: "center", justifyContent: "center",
                      }}
                    >
                      <Ionicons name="images-outline" size={22} color={colors.textMuted} />
                      <Text style={{ fontSize: 10, color: colors.textMuted, marginTop: 2 }}>Gallery</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>

            {/* Comments Section */}
            <View style={{ marginBottom: 20 }}>
              <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textMuted, letterSpacing: 0.5, marginBottom: 8 }}>
                COMMENTS {comments.length > 0 ? `(${comments.length})` : ""}
              </Text>

              {loadingComments ? (
                <ActivityIndicator size="small" color={colors.accent} style={{ marginVertical: 12 }} />
              ) : comments.length > 0 ? (
                <View style={{ marginBottom: 12 }}>
                  {comments.map((c: any) => {
                    const isOwn = c.authorId === user?.id || c.author_id === user?.id;
                    return (
                      <View
                        key={c.id}
                        style={{
                          backgroundColor: colors.inputBg,
                          borderRadius: 12,
                          padding: 12,
                          marginBottom: 8,
                          borderLeftWidth: 3,
                          borderLeftColor: isOwn ? colors.accent : colors.borderStrong,
                        }}
                      >
                        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text }}>
                              {c.authorName || c.author_name}
                            </Text>
                            <Text style={{ fontSize: 11, color: colors.textMuted }}>
                              {formatCommentTime(c.createdAt || c.created_at)}
                            </Text>
                          </View>
                          {isOwn && (
                            <TouchableOpacity onPress={() => handleDeleteComment(c.id)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                              <Ionicons name="trash-outline" size={14} color={colors.textMuted} />
                            </TouchableOpacity>
                          )}
                        </View>
                        <Text style={{ fontSize: 14, color: colors.text, lineHeight: 20 }}>{c.content}</Text>
                      </View>
                    );
                  })}
                </View>
              ) : (
                <Text style={{ fontSize: 13, color: colors.textMuted, marginBottom: 8 }}>
                  No comments yet
                </Text>
              )}

              <View style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
              }}>
                <TextInput
                  value={newComment}
                  onChangeText={setNewComment}
                  placeholder="Add a comment..."
                  placeholderTextColor={colors.borderStrong}
                  multiline
                  style={{
                    flex: 1,
                    borderWidth: 1,
                    borderColor: colors.inputBorder,
                    borderRadius: 12,
                    padding: 10,
                    paddingRight: 12,
                    fontSize: 14,
                    maxHeight: 80,
                    backgroundColor: colors.inputBg,
                    color: colors.text,
                  }}
                />
                <TouchableOpacity
                  onPress={handleSendComment}
                  disabled={sendingComment || !newComment.trim()}
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 19,
                    backgroundColor: newComment.trim() ? colors.accent : colors.cardAlt,
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: sendingComment ? 0.6 : 1,
                  }}
                >
                  {sendingComment ? (
                    <ActivityIndicator size="small" color="white" />
                  ) : (
                    <Ionicons name="send" size={16} color={newComment.trim() ? "white" : colors.textMuted} />
                  )}
                </TouchableOpacity>
              </View>
            </View>

            <View style={{ marginBottom: 20 }}>
              <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textMuted, letterSpacing: 0.5, marginBottom: 12 }}>
                STATUS
              </Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {[
                  { id: "completed", label: "Done", color: "#22C55E", icon: "checkmark-circle" as const },
                  { id: "skipped", label: "Skip", color: colors.textMuted, icon: "close-circle" as const },
                  { id: "in-progress", label: "Active", color: "#F59E0B", icon: "time" as const },
                ].map((s) => {
                  const isActive = (editedTask.status || task.status) === s.id;
                  return (
                    <TouchableOpacity
                      key={s.id}
                      onPress={() => handleStatusChange(s.id)}
                      style={{
                        flex: 1,
                        flexDirection: "row",
                        paddingVertical: 12,
                        borderRadius: 12,
                        backgroundColor: isActive ? s.color : colors.cardAlt,
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6,
                      }}
                    >
                      <Ionicons
                        name={s.icon}
                        size={16}
                        color={isActive ? "white" : colors.textMuted}
                      />
                      <Text
                        style={{
                          color: isActive ? "white" : colors.textSecondary,
                          fontWeight: "600",
                          fontSize: 14,
                        }}
                      >
                        {s.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <TouchableOpacity
              disabled={uploadingPhoto || updateTask.isPending} onPress={handleSave}
              style={{
                backgroundColor: colors.accent,
                paddingVertical: 16,
                borderRadius: 14,
                alignItems: "center",
                marginBottom: 12,
              }}
            >
              <Text style={{ color: "white", fontSize: 16, fontWeight: "700" }}>Save Changes</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleDuplicate}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                paddingVertical: 14,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.inputBorder,
                marginBottom: 12,
              }}
            >
              <Ionicons name="copy-outline" size={18} color={colors.accent} />
              <Text style={{ color: colors.accent, fontSize: 15, fontWeight: "600" }}>Duplicate to Another Date</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleDelete}
              style={{ alignItems: "center", paddingVertical: 14, marginBottom: 40 }}
            >
              <Text style={{ color: colors.dangerText, fontSize: 14, fontWeight: "500" }}>Delete task</Text>
            </TouchableOpacity>
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>

      <Modal visible={showDuplicatePicker} transparent animationType="fade">
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "rgba(0,0,0,0.5)" }}>
          <View style={{
            backgroundColor: colors.card,
            borderRadius: 20,
            padding: 24,
            width: "80%",
            alignItems: "center",
          }}>
            <Text style={{ fontSize: 18, fontWeight: "700", color: colors.text, marginBottom: 16 }}>
              Duplicate To
            </Text>

            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 24, gap: 4 }}>
              <TouchableOpacity onPress={() => setDuplicateDate(subDays(duplicateDate, 1))} style={{ padding: 10 }}>
                <Ionicons name="chevron-back" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
              <View style={{
                backgroundColor: colors.inputBg,
                borderWidth: 1,
                borderColor: colors.inputBorder,
                borderRadius: 12,
                paddingHorizontal: 20,
                paddingVertical: 12,
                minWidth: 140,
                alignItems: "center",
              }}>
                <Text style={{ fontSize: 16, fontWeight: "600", color: colors.text }}>
                  {isToday(duplicateDate) ? "Today" : isYesterday(duplicateDate) ? "Yesterday" : format(duplicateDate, "EEE, MMM d")}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setDuplicateDate(addDays(duplicateDate, 1))} style={{ padding: 10 }}>
                <Ionicons name="chevron-forward" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: "row", gap: 12, width: "100%" }}>
              <TouchableOpacity
                onPress={() => setShowDuplicatePicker(false)}
                style={{
                  flex: 1,
                  paddingVertical: 14,
                  borderRadius: 12,
                  backgroundColor: colors.cardAlt,
                  alignItems: "center",
                }}
              >
                <Text style={{ color: colors.textSecondary, fontWeight: "600", fontSize: 15 }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={confirmDuplicate}
                style={{
                  flex: 1,
                  paddingVertical: 14,
                  borderRadius: 12,
                  backgroundColor: colors.accent,
                  alignItems: "center",
                }}
              >
                <Text style={{ color: "white", fontWeight: "600", fontSize: 15 }}>Duplicate</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
    </Modal>
  );
}
