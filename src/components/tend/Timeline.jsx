import React from 'react';
import { cn } from '@/lib/utils';
import { getTaskInfo } from './TaskTypes';

const HOURS = Array.from({ length: 24 }, (_, i) => i);

const ROLE_COLORS = {
  'mom': { bg: 'bg-pink-100 dark:bg-pink-900/30', border: 'border-pink-400' },
  'dad': { bg: 'bg-blue-100 dark:bg-blue-900/30', border: 'border-blue-400' },
  'parent': { bg: 'bg-green-100 dark:bg-green-900/30', border: 'border-green-400' },
  'caregiver': { bg: 'bg-purple-100 dark:bg-purple-900/30', border: 'border-purple-400' },
  'nanny': { bg: 'bg-orange-100 dark:bg-orange-900/30', border: 'border-orange-400' },
  'grandparent': { bg: 'bg-amber-100 dark:bg-amber-900/30', border: 'border-amber-500' },
  'other': { bg: 'bg-gray-100 dark:bg-gray-800/30', border: 'border-gray-400' },
  'parent-a': { bg: 'bg-pink-100 dark:bg-pink-900/30', border: 'border-pink-400' },
  'parent-b': { bg: 'bg-blue-100 dark:bg-blue-900/30', border: 'border-blue-400' },
};

export default function Timeline({ tasks, onTaskClick, parentAName, parentBName, members = [] }) {
  const now = new Date();
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();

  const getAssigneeInfo = (assignee) => {
    if (assignee === 'parent-a') return { name: parentAName, role: 'mom' };
    if (assignee === 'parent-b') return { name: parentBName, role: 'dad' };
    const member = members.find(m => m.id === assignee);
    if (member) return { name: member.display_name || member.displayName || assignee, role: member.role };
    return { name: assignee, role: 'other' };
  };

  const groupedByHour = tasks.reduce((acc, task) => {
    const timeStr = task.start_time || task.startTime || '00:00';
    const [hour] = timeStr.split(':').map(Number);
    if (!acc[hour]) acc[hour] = [];
    acc[hour].push(task);
    return acc;
  }, {});

  return (
    <div className="relative bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
      <div className="flex">
        <div className="w-16 flex-shrink-0 bg-gray-50 dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700">
          {HOURS.map((hour) => (
            <div 
              key={hour} 
              className={cn(
                "h-16 flex items-start justify-end pr-2 pt-1 text-xs font-medium",
                hour === currentHour ? "text-[#8FAE8B]" : "text-gray-400"
              )}
            >
              {`${String(hour).padStart(2, '0')}:00`}
            </div>
          ))}
        </div>

        <div className="flex-1 relative">
          {HOURS.map((hour) => (
            <div 
              key={hour} 
              className={cn(
                "h-16 border-b border-gray-100 dark:border-gray-800 relative",
                hour === currentHour && "bg-[#8FAE8B]/5"
              )}
            >
              {groupedByHour[hour]?.map((task, idx) => {
                const taskInfo = getTaskInfo(task.task_type);
                const isCompleted = task.status === 'completed';
                const taskTime = task.start_time || task.startTime || '00:00';
                const [, mins] = taskTime.split(':').map(Number);
                const topOffset = (mins / 60) * 64;
                const height = Math.max((task.duration || 30) / 60 * 64, 28);
                const assigneeInfo = getAssigneeInfo(task.assignee);
                const roleColors = ROLE_COLORS[assigneeInfo.role] || ROLE_COLORS['other'];
                
                return (
                  <div
                    key={task.id}
                    onClick={() => onTaskClick(task)}
                    className={cn(
                      "absolute left-1 right-1 rounded-lg px-2 py-1 cursor-pointer transition-all hover:shadow-md overflow-hidden border-l-4",
                      isCompleted ? "opacity-60" : "",
                      roleColors.bg,
                      roleColors.border
                    )}
                    style={{
                      top: `${topOffset}px`,
                      height: `${height}px`,
                      zIndex: 10 + idx,
                    }}
                  >
                    <div className="flex items-center gap-1.5 h-full">
                      <span className="text-base flex-shrink-0">{taskInfo.icon}</span>
                      <div className="flex-1 min-w-0">
                        <p className={cn(
                          "text-xs font-medium truncate",
                          isCompleted && "line-through text-gray-500"
                        )}>
                          {task.title || taskInfo.title}
                        </p>
                        <p className="text-[10px] text-gray-500 truncate">
                          {task.start_time || task.startTime} · {assigneeInfo.name}
                        </p>
                      </div>
                      {isCompleted && (
                        <span className="text-green-500 text-xs">✓</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}

          <div 
            className="absolute left-0 right-0 h-0.5 bg-red-400 z-50 pointer-events-none"
            style={{ top: `${(currentHour * 64) + (currentMinute / 60 * 64)}px` }}
          >
            <div className="absolute -left-1 -top-1.5 w-3 h-3 rounded-full bg-red-400" />
          </div>
        </div>
      </div>
    </div>
  );
}
