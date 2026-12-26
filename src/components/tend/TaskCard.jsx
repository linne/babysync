import React from 'react';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { getTaskInfo, formatTime, formatDuration } from './TaskTypes';
import Avatar from './Avatar';
import { cn } from '@/lib/utils';

const PRIORITY_STYLES = {
  top: { color: '#DC2626', label: 'Must Do' },
  default: { color: '#B45309', label: 'Daily' },
  flex: { color: '#059669', label: 'Flexible' },
};

const ROLE_COLORS = {
  'mom': '#E8A598',
  'dad': '#8EB8D4',
  'parent': '#8FAE8B',
  'caregiver': '#9B8BB8',
  'nanny': '#F5B971',
  'grandparent': '#C4A484',
  'other': '#9CA3AF',
  'parent-a': '#E8A598',
  'parent-b': '#8EB8D4',
};

export default function TaskCard({ 
  task, 
  isActive = false, 
  parentAName = 'M',
  parentBName = 'D',
  members = [],
  onClick,
  onToggleComplete 
}) {
  const taskInfo = getTaskInfo(task.task_type);
  const isCompleted = task.status === 'completed';
  const isSkipped = task.status === 'skipped';
  
  const getAssigneeInfo = () => {
    if (task.assignee === 'parent-a') return { name: parentAName, role: 'mom', imageUrl: null };
    if (task.assignee === 'parent-b') return { name: parentBName, role: 'dad', imageUrl: null };
    const member = members.find(m => m.id === task.assignee);
    if (member) return { 
      name: member.display_name || member.displayName, 
      role: member.role,
      imageUrl: member.profile_picture_url || member.profilePictureUrl 
    };
    return { name: task.assignee, role: 'other', imageUrl: null };
  };
  
  const assigneeInfo = getAssigneeInfo();
  const borderColor = ROLE_COLORS[assigneeInfo.role] || ROLE_COLORS['other'];
  const priority = task.priority || 'default';
  const priorityStyle = PRIORITY_STYLES[priority] || PRIORITY_STYLES.default;

  const photoUrls = (() => {
    const urls = [];
    const toUrl = (path) => {
      if (path.startsWith('http')) return path;
      const cleanPath = path.startsWith('/') ? path : '/' + path;
      return `/objects${cleanPath}`;
    };
    const rawPhotos = task.photos;
    if (rawPhotos) {
      try {
        const parsed = typeof rawPhotos === 'string' ? JSON.parse(rawPhotos) : rawPhotos;
        if (Array.isArray(parsed)) {
          parsed.forEach(p => {
            if (typeof p === 'string') urls.push(toUrl(p));
            else if (p?.objectPath) urls.push(toUrl(p.objectPath));
          });
        }
      } catch {}
    }
    if (urls.length === 0) {
      const singleUrl = task.photo_url || task.photoUrl;
      if (singleUrl) urls.push(toUrl(singleUrl));
    }
    return urls;
  })();
  
  return (
    <motion.div
      onClick={onClick}
      whileTap={{ scale: 0.98 }}
      className={cn(
        "relative flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-all duration-200",
        "border-l-4 bg-white dark:bg-gray-800",
        isActive && 'bg-[#8FAE8B]/10 dark:bg-[#8FAE8B]/20 shadow-sm',
        !isActive && 'hover:bg-gray-50 dark:hover:bg-gray-700/50',
        (isCompleted || isSkipped) && 'opacity-50'
      )}
      style={{ borderLeftColor: borderColor }}
    >
      {onToggleComplete && (
        <button
          aria-label={'Complete '+(task.title || taskInfo.label)}
          onClick={onToggleComplete}
          className={cn(
            "flex-shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center transition-all",
            isCompleted 
              ? "bg-green-500 border-green-500" 
              : "border-gray-300 dark:border-gray-600 hover:border-[#8FAE8B]"
          )}
        >
          {isCompleted && <Check className="w-3 h-3 text-white" />}
        </button>
      )}
      
      <div className="text-lg flex-shrink-0">{taskInfo.icon}</div>
      
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <h3 className={cn(
            "font-medium text-gray-900 dark:text-gray-100 truncate text-sm",
            (isCompleted || isSkipped) && "line-through text-gray-400 dark:text-gray-500"
          )}>
            {task.title || taskInfo.label}
          </h3>
          {isActive && (
            <span className="flex-shrink-0 px-1.5 py-0.5 bg-[#8FAE8B] text-white text-[10px] font-semibold rounded uppercase">
              Now
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
          {priority !== 'default' && (
            <>
              <span 
                className="inline-block w-2 h-2 rounded-full flex-shrink-0" 
                style={{ backgroundColor: priorityStyle.color }}
                title={priorityStyle.label}
              />
            </>
          )}
          <span>{formatTime(task.start_time || task.startTime)}</span>
          <span className="text-gray-300 dark:text-gray-600">•</span>
          <span>{formatDuration(task.duration || 30)}</span>
          {task.notes && (
            <>
              <span className="text-gray-300 dark:text-gray-600">•</span>
              <span className="truncate text-gray-400">{task.notes}</span>
            </>
          )}
        </div>
      </div>
      
      {photoUrls.length > 0 && (
        <div className="flex items-center flex-shrink-0 -space-x-2">
          {photoUrls.slice(0, 2).map((url, idx) => (
            <img
              key={idx}
              src={url}
              alt=""
              className="w-8 h-8 rounded-lg object-cover ring-2 ring-white dark:ring-gray-800"
              style={{ zIndex: photoUrls.length - idx }}
            />
          ))}
          {photoUrls.length > 2 && (
            <div 
              className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-gray-700 ring-2 ring-white dark:ring-gray-800 flex items-center justify-center"
              style={{ zIndex: 0 }}
            >
              <span className="text-[10px] font-bold text-gray-500 dark:text-gray-400">+{photoUrls.length - 2}</span>
            </div>
          )}
        </div>
      )}

      <Avatar 
        assignee={task.assignee}
        name={assigneeInfo.name}
        role={assigneeInfo.role}
        size="sm"
        imageUrl={assigneeInfo.imageUrl}
      />
    </motion.div>
  );
}