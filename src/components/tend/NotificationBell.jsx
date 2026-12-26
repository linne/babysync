import React, { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { api } from '@/api/client';
import { useTheme } from '@/contexts/ThemeContext';
import { cn } from '@/lib/utils';

const TASK_EMOJIS = {
  breastfeed: "🤱",
  "bottle-breastmilk": "🍼",
  "bottle-formula": "🍼",
  solids: "🥣",
  snack: "🍌",
  "milk-popsicle": "🧊",
  nap: "🌙",
  bedtime: "🌟",
  "night-waking": "🌜",
  "diaper-pee": "💧",
  "diaper-poo": "💩",
  "diaper-both": "🧷",
  diaper: "💧",
  bath: "🛁",
  skincare: "🧴",
  medicine: "💊",
  vitamin: "💧",
  doctor: "👨‍⚕️",
  "tummy-time": "👶",
  play: "🎮",
  reading: "📚",
  outdoor: "🌳",
  pump: "🍼",
  laundry: "👕",
};

function timeAgo(dateStr) {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

export default function NotificationBell() {
  const { darkMode } = useTheme();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);

  const { data: unreadData } = useQuery({
    queryKey: ['notifications-unread'],
    queryFn: () => api.notifications.unreadCount(),
    refetchInterval: 30000,
  });

  const { data: notificationsList = [] } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.notifications.list(),
    enabled: open,
  });

  const markRead = useMutation({
    mutationFn: /** @param {string} id */ (id) => api.notifications.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
    },
  });

  const markAllRead = useMutation({
    mutationFn: () => api.notifications.markAllRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
    },
  });

  const unreadCount = unreadData?.count || 0;

  useEffect(() => {
    function handleClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setOpen(!open)}
        className={cn(
          "relative p-2 rounded-lg transition-colors",
          darkMode ? "hover:bg-gray-700 text-gray-300" : "hover:bg-gray-100 text-gray-500"
        )}
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[16px] h-4 flex items-center justify-center px-1">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className={cn(
          "absolute right-0 top-full mt-2 w-80 rounded-xl shadow-lg border z-50 overflow-hidden",
          darkMode ? "bg-gray-800 border-gray-700" : "bg-white border-gray-200"
        )}>
          <div className={cn(
            "flex items-center justify-between px-4 py-3 border-b",
            darkMode ? "border-gray-700" : "border-gray-100"
          )}>
            <span className={cn("font-semibold text-sm", darkMode ? "text-white" : "text-gray-900")}>
              Notifications
            </span>
            {unreadCount > 0 && (
              <button
                onClick={() => markAllRead.mutate()}
                className="text-xs font-medium text-[#8FAE8B] hover:underline"
              >
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto">
            {notificationsList.length === 0 ? (
              <div className="py-8 text-center">
                <Bell className={cn("w-8 h-8 mx-auto mb-2", darkMode ? "text-gray-600" : "text-gray-300")} />
                <p className={cn("text-sm", darkMode ? "text-gray-400" : "text-gray-500")}>
                  No notifications yet
                </p>
              </div>
            ) : (
              notificationsList.map((n) => {
                const isRead = n.isRead || n.is_read;
                const taskType = n.taskType || n.task_type;
                const emoji = TASK_EMOJIS[taskType] || "📋";
                const createdAt = n.createdAt || n.created_at;

                return (
                  <button
                    key={n.id}
                    onClick={() => { if (!isRead) markRead.mutate(n.id); }}
                    className={cn(
                      "w-full text-left px-4 py-3 flex items-start gap-3 border-b transition-colors",
                      darkMode ? "border-gray-700" : "border-gray-50",
                      !isRead && (darkMode ? "bg-gray-750" : "bg-[#FFF8F0]"),
                      darkMode ? "hover:bg-gray-700" : "hover:bg-gray-50"
                    )}
                  >
                    <span className="text-xl mt-0.5">{emoji}</span>
                    <div className="flex-1 min-w-0">
                      <p className={cn(
                        "text-sm leading-snug",
                        !isRead ? "font-medium" : "font-normal",
                        darkMode ? "text-gray-200" : "text-gray-800"
                      )}>
                        {n.message}
                      </p>
                      <p className={cn("text-xs mt-0.5", darkMode ? "text-gray-500" : "text-gray-400")}>
                        {createdAt ? timeAgo(createdAt) : ""}
                      </p>
                    </div>
                    {!isRead && (
                      <span className="w-2 h-2 rounded-full bg-[#F5A623] mt-2 flex-shrink-0" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
