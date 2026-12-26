import * as ImagePicker from "expo-image-picker";
import * as SecureStore from "expo-secure-store";
import { Alert } from "react-native";
import { getApiUrl } from "../api/client";

const API_URL = getApiUrl();

export interface PhotoAttachment {
  id: string;
  uri: string;
  objectPath: string;
  capturedAt: string;
  capturedBy?: string;
  caption?: string;
}

export async function uploadPhoto(asset: ImagePicker.ImagePickerAsset, householdId?:string): Promise<{ objectPath: string } | null> {
  try {
    const token=await SecureStore.getItemAsync("authToken");
    const urlRes = await fetch(`${API_URL}/api/uploads/request-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer "+token },
      body: JSON.stringify({
        householdId,
        name: asset.fileName || `photo-${Date.now()}.jpg`,
        size: asset.fileSize || 0,
        contentType: asset.mimeType || "image/jpeg",
      }),
    });
    if (!urlRes.ok) throw new Error("Failed to get upload URL");
    const { uploadURL, objectPath } = await urlRes.json();

    const photoResp = await fetch(asset.uri);
    const blob = await photoResp.blob();
    const uploaded=await fetch(uploadURL, {
      method: "PUT",
      body: blob,
      headers: { "Content-Type": asset.mimeType || "image/jpeg" },
    });

    if(!uploaded.ok)throw new Error("Upload failed.");
    return { objectPath };
  } catch (error) {
    console.error("Photo upload error:", error);
    return null;
  }
}

export async function launchCamera(): Promise<ImagePicker.ImagePickerAsset | null> {
  const permResult = await ImagePicker.requestCameraPermissionsAsync();
  if (!permResult.granted) {
    Alert.alert("Camera Permission", "Please allow camera access in Settings to take photos.");
    return null;
  }

  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [4, 3],
    quality: 0.7,
  });

  if (result.canceled || !result.assets?.[0]) return null;
  return result.assets[0];
}

export async function launchGallery(): Promise<ImagePicker.ImagePickerAsset | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [4, 3],
    quality: 0.7,
  });

  if (result.canceled || !result.assets?.[0]) return null;
  return result.assets[0];
}

export function getPhotoUrl(objectPath: string): string {
  if (objectPath.startsWith("http")) return objectPath;
  return `${API_URL}${objectPath.startsWith("/") ? "" : "/"}${objectPath}`;
}
