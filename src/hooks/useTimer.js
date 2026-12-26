import { useState, useEffect, useCallback } from "react";

import { useAuth } from "@/lib/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
function timerKey(userId, householdId) {
  return userId && householdId
    ? ["tend_active_timer", userId, householdId].join(":")
    : null;
}

function getActiveTimer(key) {
  if (!key) return null;
  try {
    const data = localStorage.getItem(key);
    if (!data) return null;
    return JSON.parse(data);
  } catch {
    return null;
  }
}

function startTimerStorage(timerData) {
  const timer = {
    ...timerData,
    startedAt: new Date().toISOString(),
  };
  localStorage.setItem(
    timerKey(timer.userId, timer.householdId),
    JSON.stringify(timer),
  );
  window.dispatchEvent(new Event("tend-timer-change"));
  return timer;
}

function clearTimerStorage(key) {
  localStorage.removeItem(key);
  window.dispatchEvent(new Event("tend-timer-change"));
}

export default function useTimer() {
  const { user } = useAuth();
  const { data: homes } = useQuery({
    queryKey: ["households"],
    queryFn: base44.entities.Household.list,
  });
  const householdId = homes?.[0]?.id;
  const key = timerKey(user?.id, householdId);
  const [stored, setTimer] = useState(() => getActiveTimer(key));
  const timer =
    stored && stored.userId === user?.id && stored.householdId === householdId
      ? stored
      : null;
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const handleChange = () => setTimer(getActiveTimer(key));
    handleChange();
    window.addEventListener("tend-timer-change", handleChange);
    window.addEventListener("storage", handleChange);
    return () => {
      window.removeEventListener("tend-timer-change", handleChange);
      window.removeEventListener("storage", handleChange);
    };
  }, [key]);

  useEffect(() => {
    if (!timer) {
      setElapsed(0);
      return;
    }
    const calcElapsed = () => {
      const diff = Math.floor(
        (Date.now() - new Date(timer.startedAt).getTime()) / 1000,
      );
      setElapsed(Math.max(0, diff));
    };
    calcElapsed();
    const interval = setInterval(calcElapsed, 1000);
    return () => clearInterval(interval);
  }, [timer]);

  const startTimer = useCallback(
    (timerData) => {
      if (householdId && user?.id)
        startTimerStorage({ ...timerData, userId: user.id, householdId });
    },
    [householdId, user?.id],
  );

  const stopTimer = useCallback(() => {
    if (!timer) return null;
    const durationMinutes = Math.max(1, Math.round(elapsed / 60));
    const startedAt = new Date(timer.startedAt);
    const startTime = `${String(startedAt.getHours()).padStart(2, "0")}:${String(startedAt.getMinutes()).padStart(2, "0")}`;
    const startDate = `${startedAt.getFullYear()}-${String(startedAt.getMonth() + 1).padStart(2, "0")}-${String(startedAt.getDate()).padStart(2, "0")}`;
    const taskData = {
      task_type: timer.taskType,
      title: timer.title,
      assignee: timer.assignee,
      start_time: startTime,
      duration: durationMinutes,
      notes: timer.notes || "",
      date: startDate,
      status: "completed",
    };
    return taskData;
  }, [timer, elapsed]);

  const cancelTimer = useCallback(() => {
    if (key && getActiveTimer(key)?.startedAt === timer?.startedAt)
      clearTimerStorage(key);
  }, [key, timer]);

  return {
    timer,
    elapsed,
    isRunning: !!timer,
    startTimer,
    stopTimer,
    cancelTimer,
  };
}
