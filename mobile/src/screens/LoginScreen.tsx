import { EmailVerification } from "../components/EmailVerification";
import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";

interface LoginScreenProps {
  navigation: any;
}

export default function LoginScreen({ navigation }: LoginScreenProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resendAt, setResendAt] = useState(0);
  const verifying = resendAt !== 0;
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const { colors } = useTheme();

  const handleLogin = async (resend = false) => {
    if (isLoading || (verifying && !resend && code.length !== 8)) return;
    if (!email || !password) {
      setError("Please enter email and password");
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      if (
        !(await login(email, password, resend ? undefined : code || undefined))
      ) {
        setCode("");
        setResendAt(Date.now() + 60000);
      }
    } catch (err: any) {
      setError(err.message || "Login failed");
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
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "center",
            paddingVertical: 24,
          }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ alignItems: "center", marginBottom: 48 }}>
            <Text
              style={{ fontSize: 36, fontWeight: "bold", color: colors.text }}
            >
              Tend
            </Text>
            <Text
              style={{
                color: colors.textSecondary,
                marginTop: 8,
                fontSize: 16,
              }}
            >
              Baby care coordination made easy
            </Text>
          </View>

          <View style={{ gap: 16 }}>
            <View style={{ marginBottom: 16 }}>
              <Text
                style={{
                  color: colors.text,
                  fontWeight: "500",
                  marginBottom: 8,
                }}
              >
                Email
              </Text>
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
                editable={!isLoading}
                autoComplete="email"
                accessibilityLabel="Email"
                onChangeText={(value) => {
                  setEmail(value);
                  setCode("");
                  setResendAt(0);
                }}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
              />
            </View>

            <View style={{ marginBottom: 16 }}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 8,
                }}
              >
                <Text style={{ color: colors.text, fontWeight: "500" }}>
                  Password
                </Text>
                <TouchableOpacity
                  onPress={() => navigation.navigate("ForgotPassword")}
                >
                  <Text style={{ color: colors.accent, fontSize: 13 }}>
                    Forgot password?
                  </Text>
                </TouchableOpacity>
              </View>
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
                placeholder="Enter password"
                placeholderTextColor={colors.textMuted}
                value={password}
                editable={!isLoading}
                accessibilityLabel="Password"
                autoComplete="current-password"
                onChangeText={setPassword}
                secureTextEntry
              />
            </View>

            {error ? (
              <Text
                style={{
                  color: colors.dangerText,
                  textAlign: "center",
                  marginBottom: 8,
                }}
              >
                {error}
              </Text>
            ) : null}

            {verifying && (
              <EmailVerification
                code={code}
                setCode={setCode}
                busy={isLoading}
                resendAt={resendAt}
                resend={() => handleLogin(true)}
              />
            )}
            <TouchableOpacity
              style={{
                backgroundColor: colors.primary,
                opacity:
                  isLoading || (verifying && code.length !== 8) ? 0.6 : 1,
                borderRadius: 12,
                paddingVertical: 16,
                marginTop: 8,
              }}
              onPress={() => handleLogin()}
              disabled={isLoading || (verifying && code.length !== 8)}
            >
              {isLoading ? (
                <ActivityIndicator color="#241904" />
              ) : (
                <Text
                  style={{
                    color: "#241904",
                    textAlign: "center",
                    fontWeight: "600",
                    fontSize: 18,
                  }}
                >
                  {verifying ? "Verify email" : "Sign In"}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => navigation.navigate("Register")}
              style={{ marginTop: 16 }}
            >
              <Text
                style={{
                  textAlign: "center",
                  color: colors.textSecondary,
                  fontSize: 15,
                }}
              >
                Don't have an account?{" "}
                <Text style={{ color: colors.accent, fontWeight: "600" }}>
                  Create Account
                </Text>
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
