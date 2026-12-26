import { useEffect, useState } from "react";
import { Text, View, TouchableOpacity, TextInput } from "react-native";
import { useTheme } from "../contexts/ThemeContext";

export function EmailVerification({
  code,
  setCode,
  busy,
  resend,
  resendAt,
}: {
  code: string;
  setCode: (next: string) => void;
  busy: boolean;
  resend: () => void;
  resendAt: number;
}) {
  const { colors } = useTheme();
  const [now, setNow] = useState(Date.now);
  const waiting = now < resendAt;
  useEffect(() => {
    if (!waiting) return;
    const timeout = setTimeout(
      () => setNow(Date.now()),
      Math.max(0, resendAt - Date.now()),
    );
    return () => clearTimeout(timeout);
  }, [resendAt, waiting, now]);
  return (
    <View style={{ gap: 8, marginVertical: 8 }}>
      <Text style={{ color: colors.text }}>
        Enter the 8-digit code from your email. It expires in 10 minutes.
      </Text>
      <TextInput
        value={code}
        autoFocus
        editable={!busy}
        placeholder="Verification code"
        placeholderTextColor={colors.textSecondary}
        accessibilityLabel="Email verification code"
        keyboardType="number-pad"
        autoComplete="one-time-code"
        maxLength={8}
        onChangeText={(v) => setCode(v.replace(/\D/g, ""))}
        style={{
          borderWidth: 1,
          borderColor: colors.borderStrong,
          padding: 14,
          borderRadius: 12,
          color: colors.text,
        }}
      />
      <TouchableOpacity
        accessibilityRole="button"
        disabled={busy || waiting}
        onPress={resend}
        style={{ paddingVertical: 12 }}
      >
        <Text
          style={{
            color: waiting ? colors.textSecondary : colors.text,
            fontWeight: "600",
          }}
        >
          {waiting ? "You can resend the code after a minute." : "Resend code"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}
