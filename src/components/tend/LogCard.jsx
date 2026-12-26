import React from 'react';
import { motion } from 'framer-motion';
import { Clock, Star, Trash2 } from 'lucide-react';
import { getTaskInfo, formatTime, formatDuration } from './TaskTypes';
import Avatar from './Avatar';
import { format, isToday, isYesterday } from 'date-fns';
import { cn } from '@/lib/utils';

export default function LogCard({ 
  log, 
  parentAName = 'M',
  parentBName = 'D',
  members = [],
  readOnly=false,
  onEdit,
  onToggleStar,
  onDelete
}) {
  const taskInfo = getTaskInfo(log.task_type);
  
  const getAssigneeInfo = () => {
    if (log.assignee === 'parent-a') return { name: parentAName, role: 'mom', imageUrl: null };
    if (log.assignee === 'parent-b') return { name: parentBName, role: 'dad', imageUrl: null };
    const member = members.find(m => m.id === log.assignee);
    if (member) return { 
      name: member.display_name || member.displayName, 
      role: member.role,
      imageUrl: member.profile_picture_url || member.profilePictureUrl 
    };
    return { name: log.assignee, role: 'other', imageUrl: null };
  };
  
  const assigneeInfo = getAssigneeInfo();
  
  const getDateLabel = (dateStr) => {
    const date = new Date(dateStr);
    if (isToday(date)) return 'Today';
    if (isYesterday(date)) return 'Yesterday';
    return format(date, 'MMM d');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      onClick={readOnly ? undefined : () => onEdit(log)}
      className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm cursor-pointer hover:shadow-md transition-shadow"
    >
      <div className="flex items-start gap-3">
        <div className="text-2xl flex-shrink-0">{taskInfo.icon}</div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1">
              <h3 className="font-medium text-gray-900 dark:text-gray-100">
                {log.title || taskInfo.label}
              </h3>
              <div className="flex items-center gap-2 mt-1 text-sm text-gray-500 dark:text-gray-400">
                <Clock className="w-3.5 h-3.5" />
                <span>{formatTime(log.start_time)}</span>
                {log.duration && (
                  <>
                    <span className="text-gray-300">•</span>
                    <span>{formatDuration(log.duration)}</span>
                  </>
                )}
                <span className="text-gray-300">•</span>
                <span>{getDateLabel(log.date)}</span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                disabled={readOnly} onClick={(e) => { e.stopPropagation(); onToggleStar(log); }}
                className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              >
                <Star 
                  className={cn(
                    "w-4 h-4",
                    log.starred ? "fill-yellow-400 text-yellow-400" : "text-gray-400"
                  )} 
                />
              </button>
              {!readOnly && onDelete && (
                <button
                  onClick={(e) => { e.stopPropagation(); onDelete(log); }}
                  className="p-1.5 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors"
                >
                  <Trash2 className="w-4 h-4 text-red-400 hover:text-red-600" />
                </button>
              )}
              <Avatar 
                assignee={log.assignee}
                name={assigneeInfo.name}
                role={assigneeInfo.role}
                size="sm"
                imageUrl={assigneeInfo.imageUrl}
              />
            </div>
          </div>
          {log.notes && (
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">{log.notes}</p>
          )}
        </div>
      </div>
    </motion.div>
  );
}