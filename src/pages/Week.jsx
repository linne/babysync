import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { format, startOfWeek, endOfWeek, eachDayOfInterval, addWeeks, subWeeks, isToday } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

import TabBar from '@/components/tend/TabBar';
import BalanceBar from '@/components/tend/BalanceBar';
import { getTaskInfo } from '@/components/tend/TaskTypes';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export default function WeekPage() {
  const [currentWeekStart, setCurrentWeekStart] = useState(() => 
    startOfWeek(new Date(), { weekStartsOn: 1 })
  );

  const weekEnd = endOfWeek(currentWeekStart, { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: currentWeekStart, end: weekEnd });

  const { data: households = [] } = useQuery({
    queryKey: ['households'],
    queryFn: () => base44.entities.Household.list()
  });
  const household = households[0];
  const parentAName = household?.parent_a_name || household?.parentAName || 'Mom';
  const parentBName = household?.parent_b_name || household?.parentBName || 'Dad';

  const { data: members = [] } = useQuery({
    queryKey: ['household-members', household?.id],
    enabled: !!household?.id,
    queryFn: () => base44.entities.HouseholdMember.list(household.id)
  });

  const ROLE_COLORS = {
    'mom': { bg: 'bg-pink-50 dark:bg-pink-900/30', border: 'border-pink-400' },
    'dad': { bg: 'bg-blue-50 dark:bg-blue-900/30', border: 'border-blue-400' },
    'parent': { bg: 'bg-green-50 dark:bg-green-900/30', border: 'border-green-400' },
    'caregiver': { bg: 'bg-purple-50 dark:bg-purple-900/30', border: 'border-purple-400' },
    'nanny': { bg: 'bg-orange-50 dark:bg-orange-900/30', border: 'border-orange-400' },
    'grandparent': { bg: 'bg-amber-50 dark:bg-amber-900/30', border: 'border-amber-500' },
    'other': { bg: 'bg-gray-50 dark:bg-gray-800/30', border: 'border-gray-400' },
    'parent-a': { bg: 'bg-pink-50 dark:bg-pink-900/30', border: 'border-pink-400' },
    'parent-b': { bg: 'bg-blue-50 dark:bg-blue-900/30', border: 'border-blue-400' },
  };

  const getAssigneeRole = (assignee) => {
    if (assignee === 'parent-a') return 'mom';
    if (assignee === 'parent-b') return 'dad';
    const member = members.find(m => m.id === assignee);
    return member?.role || 'other';
  };

  const { data: allTasks = [], isLoading } = useQuery({
    queryKey: ['tasks-week', household?.id, format(currentWeekStart, 'yyyy-MM-dd')],
    enabled: !!household?.id,
    queryFn: async () => {
      const startStr = format(currentWeekStart, 'yyyy-MM-dd');
      const endStr = format(weekEnd, 'yyyy-MM-dd');
      const tasks = await base44.entities.Task.filter({ 
        household_id: household.id,
        date_gte: startStr, 
        date_lte: endStr 
      });
      return tasks;
    },
    refetchInterval: 15000
  });

  const tasksByDay = useMemo(() => {
    const grouped = {};
    days.forEach(day => {
      const dateStr = format(day, 'yyyy-MM-dd');
      grouped[dateStr] = allTasks
        .filter(t => t.date === dateStr)
        .sort((a, b) => (a.start_time || a.startTime || '').localeCompare(b.start_time || b.startTime || ''));
    });
    return grouped;
  }, [allTasks, days]);

  const weeklyBalance = useMemo(() => {
    const total = allTasks.length;
    if (total === 0) return { parentA: 50, parentB: 50 };
    const parentACount = allTasks.filter(t => t.assignee === 'parent-a').length;
    return {
      parentA: Math.round((parentACount / total) * 100),
      parentB: Math.round(((total - parentACount) / total) * 100)
    };
  }, [allTasks]);

  const navigateWeek = (direction) => {
    const newWeekStart = direction === 'next' ? addWeeks(currentWeekStart, 1) : subWeeks(currentWeekStart, 1);
    setCurrentWeekStart(newWeekStart);
  };

  const goToToday = () => {
    setCurrentWeekStart(startOfWeek(new Date(), { weekStartsOn: 1 }));
  };

  const formatTime = (timeStr) => {
    if (!timeStr) return '';
    const [hours, minutes] = timeStr.split(':');
    const hour = parseInt(hours);
    return `${String(hour).padStart(2, '0')}:${minutes}`;
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 pb-24">
      <header className="bg-white dark:bg-gray-800 shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between mb-3">
            <button 
              onClick={() => navigateWeek('prev')}
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors"
            >
              <ChevronLeft className="w-5 h-5 text-gray-600 dark:text-gray-300" />
            </button>
            <div className="text-center">
              <h1 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                {format(currentWeekStart, 'MMM d')} - {format(weekEnd, 'MMM d, yyyy')}
              </h1>
              <button 
                onClick={goToToday}
                className="text-sm text-[#8FAE8B] hover:underline"
              >
                Today
              </button>
            </div>
            <button 
              onClick={() => navigateWeek('next')}
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors"
            >
              <ChevronRight className="w-5 h-5 text-gray-600 dark:text-gray-300" />
            </button>
          </div>
          
          <BalanceBar 
            parentAPercent={weeklyBalance.parentA}
            parentAName={parentAName}
            parentBName={parentBName}
          />
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-2 py-4">
        {isLoading ? (
          <div className="grid grid-cols-7 gap-2">
            {[1, 2, 3, 4, 5, 6, 7].map(i => (
              <Skeleton key={i} className="h-64 rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-1 md:gap-2">
            {days.map((day, index) => {
              const dateStr = format(day, 'yyyy-MM-dd');
              const dayTasks = tasksByDay[dateStr] || [];
              const isCurrentDay = isToday(day);
              
              return (
                <motion.div
                  key={dateStr}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.03 }}
                  className={cn(
                    "bg-white dark:bg-gray-800 rounded-xl shadow-sm overflow-hidden min-h-[300px] flex flex-col",
                    isCurrentDay && "ring-2 ring-[#8FAE8B]"
                  )}
                >
                  <Link 
                    to={`/today?date=${dateStr}`}
                    className={cn(
                      "text-center py-2 border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors",
                      isCurrentDay ? "bg-[#8FAE8B] text-white" : "bg-gray-50 dark:bg-gray-700"
                    )}
                  >
                    <div className={cn(
                      "text-xs font-medium",
                      isCurrentDay ? "text-white" : "text-gray-500 dark:text-gray-400"
                    )}>
                      {format(day, 'EEE')}
                    </div>
                    <div className={cn(
                      "text-lg font-semibold",
                      isCurrentDay ? "text-white" : "text-gray-900 dark:text-gray-100"
                    )}>
                      {format(day, 'd')}
                    </div>
                  </Link>
                  
                  <div className="flex-1 overflow-y-auto p-1 space-y-1">
                    {dayTasks.length === 0 ? (
                      <div className="h-full flex items-center justify-center">
                        <p className="text-xs text-gray-400 dark:text-gray-500">No tasks</p>
                      </div>
                    ) : (
                      dayTasks.map(task => {
                        const taskInfo = getTaskInfo(task.task_type || task.taskType);
                        const time = task.start_time || task.startTime;
                        const role = getAssigneeRole(task.assignee);
                        const roleColors = ROLE_COLORS[role] || ROLE_COLORS['other'];
                        
                        return (
                          <Link
                            key={task.id}
                            to={`/today?date=${dateStr}`}
                            className={cn(
                              "block p-1.5 rounded-lg text-xs transition-all hover:scale-[1.02] border-l-2",
                              task.status === 'completed' ? "opacity-60" : "",
                              roleColors.bg,
                              roleColors.border
                            )}
                          >
                            <div className="flex items-center gap-1">
                              <span className="text-sm">{taskInfo.icon}</span>
                              <span className="truncate font-medium text-gray-800 dark:text-gray-200">
                                {task.title || taskInfo.label}
                              </span>
                            </div>
                            {time && (
                              <div className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5">
                                {formatTime(time)}
                              </div>
                            )}
                          </Link>
                        );
                      })
                    )}
                  </div>
                  
                  <div className="px-2 py-1 bg-gray-50 dark:bg-gray-700 border-t border-gray-100 dark:border-gray-600">
                    <div className="text-[10px] text-center text-gray-500 dark:text-gray-400">
                      {dayTasks.length} task{dayTasks.length !== 1 ? 's' : ''}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
        
        <div className="mt-6 bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm">
          <h2 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Week Summary</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            <div>
              <div className="text-2xl font-bold text-gray-900 dark:text-gray-100">{allTasks.length}</div>
              <div className="text-xs text-gray-500 dark:text-gray-400">Total Tasks</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-green-600">{allTasks.filter(t => t.status === 'completed').length}</div>
              <div className="text-xs text-gray-500 dark:text-gray-400">Completed</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-pink-500">{allTasks.filter(t => t.assignee === 'parent-a').length}</div>
              <div className="text-xs text-gray-500 dark:text-gray-400">{parentAName}</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-blue-500">{allTasks.filter(t => t.assignee === 'parent-b').length}</div>
              <div className="text-xs text-gray-500 dark:text-gray-400">{parentBName}</div>
            </div>
          </div>
        </div>
      </main>

      <TabBar />
    </div>
  );
}
