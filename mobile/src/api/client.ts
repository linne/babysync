import * as SecureStore from "expo-secure-store";

const API_URL =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "") ||
  (__DEV__ ? "http://localhost:3001" : "");
export const configured = __DEV__ || API_URL.startsWith("https://");

export function getApiUrl() {
  return API_URL;
}

type AuthListener = () => void;
const unauthorizedListeners: AuthListener[] = [];

export function onUnauthorized(listener: AuthListener) {
  unauthorizedListeners.push(listener);
  return () => {
    const idx = unauthorizedListeners.indexOf(listener);
    if (idx >= 0) unauthorizedListeners.splice(idx, 1);
  };
}

function emitUnauthorized() {
  unauthorizedListeners.forEach((fn) => fn());
}

async function getAuthHeaders() {
  const token = await SecureStore.getItemAsync("authToken");
  return {
    "Content-Type": "application/json",
    "X-Tend-Client": "mobile",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function request(endpoint: string, options: RequestInit = {}) {
  const headers = await getAuthHeaders();
  let response: Response;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      credentials: "omit",
      signal: controller.signal,
      ...options,
      headers: { ...headers, ...options.headers },
    });
  } catch {
    if (controller.signal.aborted)
      throw new Error(
        "The server is taking too long. Check your connection and refresh before trying again.",
      );
    throw new Error("Network error — check your connection and try again.");
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    if (
      response.status === 401 &&
      headers.Authorization &&
      headers.Authorization === (await getAuthHeaders()).Authorization &&
      !endpoint.includes("/api/auth/login") &&
      !endpoint.includes("/api/auth/register")
    ) {
      await SecureStore.deleteItemAsync("authToken");
      emitUnauthorized();
    }
    const error = await response
      .json()
      .catch(() => ({ message: `Server error (${response.status})` }));
    throw new Error(error.message || `Request failed (${response.status})`);
  }

  return response.json();
}

export const api = {
  auth: {
    removeAccount: (password: string, confirmation: string) =>
      request("/api/account/delete", {
        method: "POST",
        body: JSON.stringify({ password, confirmation }),
      }),
    getUser: () => request("/api/auth/user"),
    setNotifications: (value: boolean) =>
      request("/api/auth/user", {
        method: "PUT",
        body: JSON.stringify({ receivesNotifications: value }),
      }),
    login: (email: string, password: string, verificationCode?: string) =>
      request("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password, verificationCode }),
      }),
    register: (
      email: string,
      password: string,
      firstName: string,
      lastName: string,
      verificationCode?: string,
      inviteToken?: string,
    ) =>
      request("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          email,
          password,
          firstName,
          lastName,
          verificationCode,
          inviteToken,
        }),
      }),
    logout: () => request("/api/auth/logout", { method: "POST" }),
    forgotPassword: (email: string) =>
      request("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      }),
    resetPassword: (token: string, password: string) =>
      request("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, password }),
      }),
  },

  households: {
    leave: (id: string) =>
      request("/api/households/" + id + "/leave", { method: "POST" }),
    select: (id: string) =>
      request("/api/households/" + id + "/select", { method: "POST" }),
    list: () => request("/api/households"),
    get: (id: string) => request(`/api/households/${id}`),
    create: (data: any) =>
      request("/api/households", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (id: string, data: any) =>
      request(`/api/households/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
  },

  householdMembers: {
    list: (householdId: string) =>
      request(`/api/household-members?household_id=${householdId}`),
    create: (data: any) =>
      request("/api/household-members", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (id: string, data: any) =>
      request(`/api/household-members/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      request(`/api/household-members/${id}`, { method: "DELETE" }),
  },

  tasks: {
    applyTemplate: (tasks: unknown[]) =>
      request("/api/tasks/apply-template", {
        method: "POST",
        body: JSON.stringify(tasks),
      }),
    list: (householdId: string) =>
      request(`/api/tasks?household_id=${householdId}`),
    create: (data: any) =>
      request("/api/tasks", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (id: string, data: any) =>
      request(`/api/tasks/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    delete: (id: string) => request(`/api/tasks/${id}`, { method: "DELETE" }),
    batchUpdate: (ids: string[], data: any) =>
      request("/api/tasks/batch-update", {
        method: "PUT",
        body: JSON.stringify({ ids, data }),
      }),
    batchDelete: (ids: string[]) =>
      request("/api/tasks/batch-delete", {
        method: "POST",
        body: JSON.stringify({ ids }),
      }),
    batchDuplicate: (ids: string[], targetDate: string) =>
      request("/api/tasks/batch-duplicate", {
        method: "POST",
        body: JSON.stringify({ ids, target_date: targetDate }),
      }),
  },

  templates: {
    list: (householdId: string) =>
      request(`/api/templates?household_id=${householdId}`),
    create: (data: any) =>
      request("/api/templates", {
        method: "POST",
        body: JSON.stringify(data),
      }),
  },

  notifications: {
    list: () => request("/api/notifications"),
    unreadCount: () => request("/api/notifications/unread-count"),
    markRead: (id: string) =>
      request(`/api/notifications/${id}/read`, { method: "PUT" }),
    markAllRead: () =>
      request("/api/notifications/read-all", { method: "PUT" }),
  },

  calendar: {
    getToken: (householdId: string) =>
      request("/api/calendar/token", {
        method: "POST",
        body: JSON.stringify({ householdId }),
      }),
    regenerateToken: (householdId: string) =>
      request("/api/calendar/token", {
        method: "POST",
        body: JSON.stringify({ regenerate: true, householdId }),
      }),
  },

  comments: {
    list: (taskId: string) => request(`/api/tasks/${taskId}/comments`),
    create: (taskId: string, content: string) =>
      request(`/api/tasks/${taskId}/comments`, {
        method: "POST",
        body: JSON.stringify({ content }),
      }),
    delete: (commentId: string) =>
      request(`/api/comments/${commentId}`, { method: "DELETE" }),
  },
};
