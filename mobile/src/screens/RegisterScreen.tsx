import { getApiUrl } from "../api/client";
import { EmailVerification } from "../components/EmailVerification";
import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Linking,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";

interface RegisterScreenProps {
  navigation: any;
}

export default function RegisterScreen({ navigation }: RegisterScreenProps) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resendAt, setResendAt] = useState(0);
  const verifying = resendAt !== 0;
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { register } = useAuth();
  const { colors } = useTheme();

  const handleRegister = async (resend = false) => {
    if (isLoading || (verifying && !resend && code.length !== 8)) return;
    if (!email || !password) {
      setError("Email and password are required");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      if (
        !(await register(
          email,
          password,
          firstName,
          lastName,
          resend ? undefined : code || undefined,
        ))
      ) {
        setCode("");
        setResendAt(Date.now() + 60000);
      }
    } catch (err: any) {
      setError(err.message || "Registration failed");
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
          contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}
          keyboardShouldPersistTaps="handled"
        >
          <Text
            style={{
              fontSize: 32,
              fontWeight: "bold",
              color: colors.text,
              marginBottom: 8,
            }}
          >
            Create Account
          </Text>
          <Text
            style={{
              fontSize: 16,
              color: colors.textSecondary,
              marginBottom: 32,
            }}
          >
            For adult caregivers. Use fictional details in the demo.
          </Text>

          <TouchableOpacity
            accessibilityRole="link"
            onPress={() =>
              Linking.openURL(getApiUrl() + "/legal?section=privacy").catch(
                () => setError("Could not open the data use notice."),
              )
            }
          >
            <Text
              style={{
                color: colors.text,
                textDecorationLine: "underline",
                paddingBottom: 18,
              }}
            >
              Review data use and retention
            </Text>
          </TouchableOpacity>
          {error ? (
            <View
              style={{
                backgroundColor: "#FEE2E2",
                padding: 12,
                borderRadius: 8,
                marginBottom: 16,
              }}
            >
              <Text style={{ color: "#DC2626", fontSize: 14 }}>{error}</Text>
            </View>
          ) : null}

          <View style={{ gap: 16 }}>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    color: colors.text,
                    fontWeight: "500",
                    marginBottom: 8,
                  }}
                >
                  First Name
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
                  placeholder="First"
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel="First name"
                  value={firstName}
                  onChangeText={setFirstName}
                  autoCapitalize="words"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    color: colors.text,
                    fontWeight: "500",
                    marginBottom: 8,
                  }}
                >
                  Last Name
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
                  placeholder="Last"
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel="Last name"
                  value={lastName}
                  onChangeText={setLastName}
                  autoCapitalize="words"
                />
              </View>
            </View>

            <View>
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

            <View>
              <Text
                style={{
                  color: colors.text,
                  fontWeight: "500",
                  marginBottom: 8,
                }}
              >
                Password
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
                placeholder="At least 8 characters"
                placeholderTextColor={colors.textMuted}
                value={password}
                editable={!isLoading}
                accessibilityLabel="Password"
                autoComplete="new-password"
                onChangeText={setPassword}
                secureTextEntry
              />
            </View>

            {verifying && (
              <EmailVerification
                code={code}
                setCode={setCode}
                busy={isLoading}
                resendAt={resendAt}
                resend={() => handleRegister(true)}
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
              onPress={() => handleRegister()}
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
                  {verifying ? "Verify email" : "Create Account"}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => navigation.navigate("Login")}
              style={{ marginTop: 8 }}
            >
              <Text
                style={{
                  textAlign: "center",
                  color: colors.textSecondary,
                  fontSize: 15,
                }}
              >
                Already have an account?{" "}
                <Text style={{ color: colors.accent, fontWeight: "600" }}>
                  Sign In
                </Text>
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
