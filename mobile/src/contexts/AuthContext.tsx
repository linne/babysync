import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";
import * as SecureStore from "expo-secure-store";
import { api, onUnauthorized } from "../api/client";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, ActivityIndicator, Button, Text, View } from "react-native";
import { useTheme } from "./ThemeContext";

interface User {
  id: string;
  username: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  profileImageUrl?: string;
  receivesNotifications?: boolean;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string, code?: string) => Promise<boolean>;
  register: (
    email: string,
    password: string,
    firstName: string,
    lastName: string,
    code?: string,
  ) => Promise<boolean>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const cache = useQueryClient();
  const { colors } = useTheme();
  const [connectionFailed, setConnectionFailed] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    checkAuth();

    const unsubscribe = onUnauthorized(() => {
      console.log("[AUTH] Session expired, forcing re-login");
      cache.clear();
      setUser(null);
      Alert.alert(
        "Session Expired",
        "Your session has expired. Please log in again.",
      );
    });
    return unsubscribe;
  }, []);

  const checkAuth = async () => {
    setIsLoading(true);
    setConnectionFailed(false);
    try {
      const token = await SecureStore.getItemAsync("authToken");
      if (token) {
        const userData = await api.auth.getUser();
        setUser(userData);
      }
    } catch {
      // A 401 removes the key. Preserve it while the network is unavailable.
      if (await SecureStore.getItemAsync("authToken").catch(() => null))
        setConnectionFailed(true);
    } finally {
      setIsLoading(false);
    }
  };

  const accept = async (response: any) => {
    if (response.verificationRequired) return false;
    const { apiToken, ...identity } = response;
    if (!apiToken || !identity.id)
      throw new Error("Unable to establish a device session.");
    await SecureStore.setItemAsync("authToken", apiToken);
    cache.clear();
    setUser(identity);
    return true;
  };
  const login = async (email: string, password: string, code?: string) =>
    accept(await api.auth.login(email, password, code));
  const register = async (
    email: string,
    password: string,
    firstName: string,
    lastName: string,
    code?: string,
  ) =>
    accept(await api.auth.register(email, password, firstName, lastName, code));

  const logout = async () => {
    try {
      await api.auth.logout();
    } catch (e) {}
    await SecureStore.deleteItemAsync("authToken");
    cache.clear();
    setUser(null);
  };

  const refreshUser = async () => {
    try {
      const userData = await api.auth.getUser();
      setUser(userData);
    } catch (error) {
      console.error("Failed to refresh user:", error);
    }
  };

  if (isLoading || connectionFailed) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          padding: 32,
          gap: 14,
          backgroundColor: colors.bg,
        }}
      >
        {isLoading ? (
          <ActivityIndicator
            accessibilityLabel="Checking your session"
            color={colors.text}
          />
        ) : (
          <>
            <Text
              style={{ fontSize: 20, color: colors.text, fontWeight: "600" }}
            >
              Couldn’t connect to Tend
            </Text>
            <Text style={{ color: colors.text }}>
              Your sign-in is saved. Check your connection and try again.
            </Text>
            <Button title="Try again" onPress={checkAuth} />
            <Button
              title="Go to sign in"
              onPress={() => setConnectionFailed(false)}
            />
          </>
        )}
      </View>
    );
  }
  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
