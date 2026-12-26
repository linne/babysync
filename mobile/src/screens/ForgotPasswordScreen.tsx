import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../api/client";
import { useTheme } from "../contexts/ThemeContext";

interface ForgotPasswordScreenProps {
  navigation: any;
}

export default function ForgotPasswordScreen({ navigation }: ForgotPasswordScreenProps) {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const { colors } = useTheme();

  const handleSubmit = async () => {
    if (!email) {
      Alert.alert("Error", "Please enter your email address");
      return;
    }

    setIsLoading(true);

    try {
      await api.auth.forgotPassword(email);
      setSubmitted(true);
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to send reset email");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1, justifyContent: "center", paddingHorizontal: 24 }}
      >
        <TouchableOpacity
          style={{ position: "absolute", top: 16, left: 0, padding: 8 }}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color={colors.textSecondary} />
        </TouchableOpacity>

        <View style={{ alignItems: "center", marginBottom: 32 }}>
          <Text style={{ fontSize: 28, fontWeight: "bold", color: colors.text }}>
            Reset Password
          </Text>
          <Text style={{ color: colors.textSecondary, marginTop: 8, fontSize: 16, textAlign: "center" }}>
            {submitted
              ? "Check your email for a reset link"
              : "Enter your email to receive a reset link"}
          </Text>
        </View>

        {!submitted ? (
          <View style={{ gap: 16 }}>
            <View style={{ marginBottom: 16 }}>
              <Text style={{ color: colors.text, marginBottom: 8, fontWeight: "500" }}>Email</Text>
              <TextInput
                style={{
                  backgroundColor: colors.inputBg,
                  borderWidth: 1,
                  borderColor: colors.inputBorder,
                  borderRadius: 12,
                  paddingHorizontal: 16,
                  paddingVertical: 14,
                  fontSize: 16,
                  color: colors.text,
                }}
                placeholder="you@example.com"
                placeholderTextColor={colors.textMuted}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
              />
            </View>

            <TouchableOpacity
              style={{
                backgroundColor: colors.accent,
                borderRadius: 12,
                paddingVertical: 16,
                marginTop: 8,
              }}
              onPress={handleSubmit}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={{ color: "white", textAlign: "center", fontWeight: "600", fontSize: 18 }}>
                  Send Reset Link
                </Text>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <View style={{ alignItems: "center", paddingVertical: 24 }}>
            <View
              style={{
                width: 80,
                height: 80,
                borderRadius: 40,
                backgroundColor: colors.successBg,
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 24,
              }}
            >
              <Ionicons name="mail" size={40} color={colors.success} />
            </View>
            <Text style={{ color: colors.text, fontSize: 16, textAlign: "center", marginBottom: 12 }}>
              We've sent a password reset link to {email}. Check your inbox and follow the
              instructions.
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 14, textAlign: "center" }}>
              Didn't receive the email? Check your spam folder or try again.
            </Text>
            <TouchableOpacity
              style={{
                marginTop: 24,
                paddingVertical: 12,
                paddingHorizontal: 24,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: colors.accent,
              }}
              onPress={() => setSubmitted(false)}
            >
              <Text style={{ color: colors.accent, fontWeight: "600" }}>Try Again</Text>
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            marginTop: 24,
            gap: 8,
          }}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={16} color={colors.accent} />
          <Text style={{ color: colors.accent, fontWeight: "500" }}>Back to Sign In</Text>
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
