import React, { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44, api } from '@/api/base44Client';
import { format, addDays, subDays, isToday } from 'date-fns';
import { ChevronLeft, ChevronRight, BookmarkPlus, CalendarCheck, List, Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

import TabBar from '@/components/tend/TabBar';
import FAB from '@/components/tend/FAB';
import TaskCard from '@/components/tend/TaskCard';
import BalanceBar from '@/components/tend/BalanceBar';
import QuickAddSheet from '@/components/tend/QuickAddSheet';
import TaskDetailSheet from '@/components/tend/TaskDetailSheet';
import BulkEditSheet from '@/components/tend/BulkEditSheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { TASK_CATEGORIES } from '@/components/tend/TaskTypes';
import Timeline from '@/components/tend/Timeline';
import { useToast } from '@/components/ui/use-toast';
import {
  ALL_STAGE_TEMPLATES,
  SPECIAL_TEMPLATES,
  PRIORITY_CONFIG, convertTemplateToTasks,
  getTemplateForAge,
  formatBabyAge
} from '@/components/tend/StageTemplates';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from '@/lib/utils';



export default function TodayPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedDate, setSelectedDate] = useState(() => {
    const day = new URLSearchParams(window.location.search).get('date');
    const value = new Date(day + 'T12:00:00');
    return day && Number.isFinite(value.getTime()) && format(value,'yyyy-MM-dd')===day ? value : new Date();
  });
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [showTemplateDialog, setShowTemplateDialog] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [selectedTask, setSelectedTask] = useState(null);
  const [showBulkEdit, setShowBulkEdit] = useState(false);
  const [showSaveTemplateDialog, setShowSaveTemplateDialog] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [viewMode, setViewMode] = useState('list'); // 'list' or 'timeline'

  const dateStr = format(selectedDate, 'yyyy-MM-dd');

  // Fetch household
  const { data: households = [], isSuccess: householdsLoaded } = useQuery({
    queryKey: ['households'],
    queryFn: () => base44.entities.Household.list()
  });
  const household = households[0];
  const readOnly = !household || household.permission === 'guest';

  // Auto-create household if none exists
  const createHousehold = useMutation({
    mutationFn: /** @param {Record<string,any>} data */ (data) => base44.entities.Household.create(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['households'] })
  });

  useEffect(() => {
    if (householdsLoaded && households.length === 0 && createHousehold.isIdle) {
      createHousehold.mutate({
        name: 'My Family',
        parent_a_name: 'Mom',
        parent_b_name: 'Dad',
      });
    }
  }, [householdsLoaded, households.length, createHousehold.isIdle]);

  // Fetch custom templates
  const { data: customTemplates = [] } = useQuery({
    queryKey: ['templates', household?.id],
    enabled: !!household?.id,
    queryFn: () => base44.entities.Template.filter({ is_system: false, household_id: household.id })
  });

  // Fetch household members for role display
  const { data: members = [] } = useQuery({
    queryKey: ['household-members', household?.id],
    enabled: !!household?.id,
    queryFn: () => base44.entities.HouseholdMember.list(household.id)
  });

  // Fetch tasks for selected date (auto-refresh every 15s for cross-device sync)
  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['tasks', dateStr, household?.id],
    enabled: !!household?.id,
    queryFn: () => base44.entities.Task.filter({ household_id: household.id, date: dateStr }),
    refetchInterval: 15000
  });

  // Fetch all tasks to calculate frequency
  const { data: allTasks = [] } = useQuery({
    queryKey: ['allTasks', household?.id],
    enabled: !!household?.id,
    queryFn: () => base44.entities.Task.filter({household_id: household.id}),
    staleTime: 5 * 60 * 1000
  });

  // Calculate task frequencies
  const taskFrequencies = useMemo(() => {
    const frequencies = {};
    allTasks.forEach(task => {
      if (task.task_type) {
        frequencies[task.task_type] = (frequencies[task.task_type] || 0) + 1;
      }
    });
    return frequencies;
  }, [allTasks]);

  // Sort tasks by time
  const sortedTasks = useMemo(() => {
    return [...tasks].sort((a, b) => {
      const timeA = a.start_time || '00:00';
      const timeB = b.start_time || '00:00';
      return timeA.localeCompare(timeB);
    });
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    let filtered = sortedTasks.filter(t => t.status !== 'completed' && t.status !== 'skipped');
    
    // Filter by category
    if (selectedCategory !== 'all') {
      const categoryTasks = TASK_CATEGORIES[selectedCategory] || [];
      filtered = filtered.filter(task => categoryTasks.includes(task.task_type));
    }
    
    return filtered;
  }, [sortedTasks, selectedCategory]);

  // Calculate balance
  const balance = useMemo(() => {
    const total = tasks.filter(t => ['parent-a','parent-b'].includes(t.assignee)).length;
    if (total === 0) return { parentA: 50, parentB: 50, hasMultipleAssignees: false };
    const parentACount = tasks.filter(t => t.assignee === 'parent-a').length;
    const parentBCount = tasks.filter(t => t.assignee === 'parent-b').length;
    const hasMultipleAssignees = parentACount > 0 && parentBCount > 0;
    return {
      parentA: Math.round((parentACount / total) * 100),
      parentB: Math.round(((total - parentACount) / total) * 100),
      hasMultipleAssignees
    };
  }, [tasks]);

  // Find current/active task
  const activeTask = useMemo(() => {
    const now = new Date();
    const currentTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    
    if (!isToday(selectedDate)) return null;
    
    return filteredTasks.find(task => {
      if (task.status === 'completed' || task.status === 'skipped') return false;
      const startTime = task.start_time || '00:00';
      const duration = task.duration || 30;
      const [hours, mins] = startTime.split(':').map(Number);
      const endTime = new Date();
      endTime.setHours(hours, mins + duration, 0);
      const endTimeStr = `${String(endTime.getHours()).padStart(2, '0')}:${String(endTime.getMinutes()).padStart(2, '0')}`;
      
      return startTime <= currentTimeStr && currentTimeStr <= endTimeStr;
    });
  }, [filteredTasks, selectedDate]);

  // Group tasks by time of day for cleaner display
  const timeGroups = useMemo(() => {
    const groups = {
      morning: { label: 'Morning', icon: '🌅', tasks: [] },
      afternoon: { label: 'Afternoon', icon: '☀️', tasks: [] },
      evening: { label: 'Evening', icon: '🌙', tasks: [] },
    };
    filteredTasks.forEach(task => {
      const hour = parseInt((task.start_time || '12:00').split(':')[0], 10);
      if (hour < 12) groups.morning.tasks.push(task);
      else if (hour < 17) groups.afternoon.tasks.push(task);
      else groups.evening.tasks.push(task);
    });
    return groups;
  }, [filteredTasks]);

  // Mutations
  const createTask = useMutation({
    mutationFn: /** @param {Record<string,any>} data */ (data) => base44.entities.Task.create({ ...data, household_id: household?.id }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tasks', dateStr] })
  });

  const updateTask = useMutation({
    mutationFn: /** @param {{id:string,data:Record<string,any>}} params */ ({ id, data }) => base44.entities.Task.update(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tasks', dateStr] })
  });

  const deleteTask = useMutation({
    mutationFn: /** @param {string} id */ (id) => base44.entities.Task.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tasks', dateStr] })
  });

  // Apply template mutation
  const applyTemplate = useMutation({
    mutationFn: /** @param {{template:{tasks:any[]}}} params */ async ({ template }) => {
      if (!household?.id) {
        throw new Error('No household found');
      }

      const rows = convertTemplateToTasks(template, dateStr, household.id);
      return api.tasks.applyTemplate(rows);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', dateStr] });
      toast({ title: 'Template applied successfully!' });
      setShowTemplateDialog(false);
      setSelectedTemplate(null);
    },
    onError: (error) => {
      console.error('Template application error:', error);
      toast({ title: 'Failed to apply template', description: error.message, variant: 'destructive' });
    }
  });

  // Bulk edit mutations
  const bulkReassign = useMutation({
    mutationFn: /** @param {{taskIds:string[],assignee:string}} params */ async ({ taskIds, assignee }) => api.tasks.batch('update', {ids:taskIds,data:{assignee}}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', dateStr] });
      toast({ title: 'Tasks reassigned!' });
    }
  });

  const bulkDelete = useMutation({
    mutationFn: /** @param {string[]} taskIds */ async (taskIds) => api.tasks.batch('delete',{ids:taskIds}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', dateStr] });
      toast({ title: 'Tasks deleted!' });
    }
  });

  const bulkDuplicate = useMutation({
    mutationFn: /** @param {{taskIds:string[],targetDate:string}} params */ async ({ taskIds, targetDate }) => api.tasks.batch('duplicate',{ids:taskIds,target_date:targetDate}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      toast({ title: 'Tasks duplicated!' });
    }
  });

  const bulkMove = useMutation({
    mutationFn: /** @param {{taskIds:string[],newDate:string}} params */ async ({ taskIds, newDate }) => api.tasks.batch('update',{ids:taskIds,data:{date:newDate}}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      toast({ title: 'Tasks moved!' });
    }
  });

  const saveAsTemplate = useMutation({
    mutationFn: /** @param {{name:string,tasks:Array<Record<string,any>>}} params */ async ({ name, tasks }) => {
      const templateTasks = tasks.map(task => ({
        task_type: task.task_type,
        title: task.title,
        start_time: task.start_time,
        duration: task.duration,
        default_assignee: task.assignee
      }));

      return base44.entities.Template.create({
        household_id: household?.id,
        name,
        description: `Created from ${format(selectedDate, 'MMMM d, yyyy')}`,
        category: 'custom',
        is_system: false,
        tasks: templateTasks
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['templates'] });
      toast({ title: 'Template saved!' });
      setShowSaveTemplateDialog(false);
      setTemplateName('');
    }
  });

  const handleSaveAsTemplate = () => {
    if (sortedTasks.length === 0) {
      toast({ title: 'No tasks to save', variant: 'destructive' });
      return;
    }
    setShowSaveTemplateDialog(true);
  };

  const handleConfirmSaveTemplate = () => {
    if (!templateName.trim()) {
      toast({ title: 'Please enter a template name', variant: 'destructive' });
      return;
    }
    saveAsTemplate.mutate({ name: templateName, tasks: sortedTasks });
  };

  const handleReassign = async (taskId, data, rebalance) => {
    await updateTask.mutateAsync({ id: taskId, data: { ...data, rebalance } });
  };

  const handleToggleComplete = (taskId, currentStatus) => {
    const newStatus = currentStatus === 'completed' ? 'upcoming' : 'completed';
    const updateData = {
      expected_updated_at: tasks.find(t=>t.id===taskId)?.updated_at,
      status: newStatus,
      completed_at: newStatus === 'completed' ? new Date().toISOString() : null
    };
    updateTask.mutate({ id: taskId, data: updateData });
  };

  const navigateDate = (direction) => {
    setSelectedDate(prev => direction === 'next' ? addDays(prev, 1) : subDays(prev, 1));
  };

  const parentAName = household?.parent_a_name || 'Mom';
  const parentBName = household?.parent_b_name || 'Dad';

  return (
    <div className="min-h-screen bg-[#FFF8F0] pb-20 lg:pb-8">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-[#FFF8F0]/95 backdrop-blur-sm border-b border-gray-100">
        <div className="max-w-5xl mx-auto px-4 lg:px-8 py-4">
          {/* Date Navigation */}
          <div className="flex flex-wrap items-center gap-y-3 justify-between mb-3">
            <div className="flex items-center w-full pr-10 lg:pr-0 lg:w-auto lg:gap-5">
              <button
                aria-label="Previous day" onClick={() => navigateDate('prev')}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <ChevronLeft className="w-5 h-5 text-gray-600" />
              </button>
              <div className="text-center flex-1">
                <h1 className="text-lg font-semibold text-gray-900">
                  {isToday(selectedDate) ? 'Today' : format(selectedDate, 'EEEE')}
                </h1>
                <p className="text-sm text-gray-500">
                  {format(selectedDate, 'MMMM d, yyyy')}
                </p>
              </div>
              <button
                aria-label="Next day" onClick={() => navigateDate('next')}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <ChevronRight className="w-5 h-5 text-gray-600" />
              </button>
            </div>
            <div className="flex gap-2 items-center w-full lg:w-auto">
              <span className="text-sm text-gray-500 mr-auto hidden min-[370px]:block lg:hidden">{filteredTasks.length} remaining</span>
              {/* View Toggle */}
              <div className="flex bg-gray-100 dark:bg-gray-800 rounded-lg p-0.5">
                <button
                  onClick={() => setViewMode('list')}
                  className={cn(
                    "p-1.5 rounded-md transition-colors",
                    viewMode === 'list'
                      ? "bg-white dark:bg-gray-700 shadow-sm"
                      : "text-gray-500 hover:text-gray-700"
                  )}
                  title="List view"
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('timeline')}
                  className={cn(
                    "p-1.5 rounded-md transition-colors",
                    viewMode === 'timeline'
                      ? "bg-white dark:bg-gray-700 shadow-sm"
                      : "text-gray-500 hover:text-gray-700"
                  )}
                  title="Timeline view"
                >
                  <Clock className="w-4 h-4" />
                </button>
              </div>
              {!readOnly && sortedTasks.length > 0 && (
                <>
                  <button
                    onClick={() => setShowBulkEdit(true)}
                    className="px-3 py-1.5 text-sm bg-[#8FAE8B] text-white rounded-lg hover:bg-[#7A9A76] transition-colors"
                  >
                    Edit
                  </button>
                  <button
                    onClick={handleSaveAsTemplate}
                    className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                    title="Save as template"
                  >
                    <BookmarkPlus className="w-5 h-5 text-[#8FAE8B]" />
                  </button>
                </>
              )}
              <button
                onClick={() => setShowTemplateDialog(true)}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                disabled={readOnly} title="Apply template"
              >
                <CalendarCheck className="w-5 h-5 text-[#8FAE8B]" />
              </button>
            </div>
          </div>

          {/* Category Filter */}
          <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-2">
            {[
              { id: 'all', label: 'All', icon: '📋' },
              { id: 'feeding', label: 'Feeding', icon: '🍼' },
              { id: 'sleep', label: 'Sleep', icon: '😴' },
              { id: 'hygiene', label: 'Hygiene', icon: '🛁' },
              { id: 'development', label: 'Play', icon: '🎮' },
              { id: 'practical', label: 'Chores', icon: '🧺' },
            ].map(cat => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(selectedCategory === cat.id ? 'all' : cat.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all flex-shrink-0 ${
                  selectedCategory === cat.id
                    ? 'bg-[#8FAE8B] text-white'
                    : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700'
                }`}
              >
                <span className="text-base">{cat.icon}</span>
                <span>{cat.label}</span>
              </button>
            ))}
          </div>

          {/* Balance Bar - only show when multiple assignees have tasks */}
          {balance.hasMultipleAssignees && (
            <div className="mt-4">
              <BalanceBar
                parentAPercent={balance.parentA}
                parentAName={parentAName}
                parentBName={parentBName}
              />
            </div>
          )}
        </div>
      </header>

      {/* Task List / Timeline */}
      <main className="max-w-5xl mx-auto px-4 lg:px-8 py-4 lg:py-8">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map(i => (
              <Skeleton key={i} className="h-24 rounded-xl" />
            ))}
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="text-center py-16">
            <div className="text-6xl mb-4">📅</div>
            <h3 className="text-lg font-medium text-gray-700 mb-2">No tasks scheduled</h3>
            <p className="text-gray-500 text-sm mb-6">
              Tap the + button to add your first task
            </p>
          </div>
        ) : viewMode === 'timeline' ? (
          <Timeline
            tasks={filteredTasks}
            onTaskClick={(task) => setSelectedTask(task)}
            parentAName={parentAName}
            parentBName={parentBName}
            members={members}
          />
        ) : (
          <div className="space-y-6">
            {Object.entries(timeGroups).map(([key, group]) => (
              group.tasks.length > 0 && (
                <div key={key}>
                  <div className="flex items-center gap-2 mb-3 sticky top-56 lg:top-44 bg-[#FFF8F0]/95 dark:bg-gray-900/95 backdrop-blur-sm py-2 z-10">
                    <span className="text-lg">{group.icon}</span>
                    <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                      {group.label}
                    </h3>
                    <div className="flex-1 h-px bg-gray-200 dark:bg-gray-700" />
                  </div>
                  <div className="space-y-2">
                    <AnimatePresence>
                      {group.tasks.map((task) => (
                        <motion.div
                          key={task.id}
                          layout
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                        >
                          <TaskCard
                            task={task}
                            isActive={activeTask?.id === task.id}
                            parentAName={parentAName}
                            parentBName={parentBName}
                            members={members}
                            onClick={() => setSelectedTask(task)}
                            onToggleComplete={readOnly ? undefined : (e) => {
                              e.stopPropagation();
                              handleToggleComplete(task.id, task.status);
                            }}
                          />
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </div>
              )
            ))}
          </div>
        )}
      </main>

      {/* FAB */}
      {!readOnly && <FAB onClick={() => setShowAddSheet(true)} />}

      {/* Tab Bar */}
      <TabBar />

      {/* Quick Add Sheet */}
      <QuickAddSheet
        isOpen={showAddSheet}
        onClose={() => setShowAddSheet(false)}
        onAdd={(taskData) => createTask.mutateAsync(taskData)}
        parentAName={parentAName}
        parentBName={parentBName}
        defaultDate={dateStr}
        taskFrequencies={taskFrequencies}
        members={members}
      />

      {/* Task Detail Sheet */}
      <TaskDetailSheet
        task={selectedTask}
        isOpen={!!selectedTask}
        onClose={() => setSelectedTask(null)}
        readOnly={readOnly}
        onUpdate={(id, data) => updateTask.mutateAsync({ id, data })}
        onDelete={(id) => deleteTask.mutate(id)}
        onReassign={handleReassign}
        parentAName={parentAName}
        members={members}
        parentBName={parentBName}
      />

      {/* Bulk Edit Sheet */}
      <BulkEditSheet
        tasks={sortedTasks}
        isOpen={showBulkEdit}
        onClose={() => setShowBulkEdit(false)}
        onReassign={(ids, assignee) => bulkReassign.mutate({ taskIds: ids, assignee })}
        onDelete={(ids) => bulkDelete.mutate(ids)}
        onDuplicate={(ids, targetDate) => bulkDuplicate.mutate({ taskIds: ids, targetDate })}
        onMove={(ids, newDate) => bulkMove.mutate({ taskIds: ids, newDate })}
        parentAName={parentAName}
        parentBName={parentBName}
      />

      {/* Template Selection Dialog */}
      <Dialog open={showTemplateDialog} onOpenChange={setShowTemplateDialog}>
        <DialogContent className="max-w-md max-h-[85vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>Apply Template</DialogTitle>
            <DialogDescription>
              Add missing tasks for {format(selectedDate, 'EEEE, MMMM d')}. Existing tasks and logs stay in place.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Recommended Template Based on Baby Age */}
            {household?.baby_birth_date && getTemplateForAge(household.baby_birth_date) && (
              <div className="mb-4 p-4 bg-[#8FAE8B]/10 rounded-lg border border-[#8FAE8B]/20">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xl">💡</span>
                  <h4 className="text-sm font-semibold text-[#8FAE8B]">Recommended for Your Baby</h4>
                </div>
                <p className="text-xs text-gray-600 mb-2">
                  {household?.baby_name} is {formatBabyAge(household.baby_birth_date)}
                </p>
                {(() => {
                  const recommended = getTemplateForAge(household.baby_birth_date);
                  return (
                    <button
                      onClick={() => setSelectedTemplate(recommended)}
                      className={cn(
                        "w-full flex items-center gap-3 p-3 rounded-lg border-2 transition-all text-left",
                        selectedTemplate?.id === recommended.id
                          ? "border-[#8FAE8B] bg-white"
                          : "border-[#8FAE8B]/20 hover:border-[#8FAE8B]/40 bg-white"
                      )}
                    >
                      <span className="text-2xl">{recommended.icon}</span>
                      <div className="flex-1">
                        <h5 className="font-medium text-gray-900">{recommended.name}</h5>
                        <p className="text-xs text-gray-500">{recommended.tasks.length} tasks • {recommended.description}</p>
                        <div className="flex gap-1.5 mt-1.5">
                          {Object.entries(PRIORITY_CONFIG).map(([key, config]) => {
                            const count = recommended.tasks.filter(t => (t.priority || 'default') === key).length;
                            if (count === 0) return null;
                            return (
                              <span key={key} className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded" style={{ backgroundColor: config.bgColor, color: config.color }}>
                                {config.icon} {count}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </button>
                  );
                })()}
              </div>
            )}
            
            <div>
              <h4 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-2">Stage-Based Templates</h4>
              <div className="space-y-2">
                {ALL_STAGE_TEMPLATES.map((template) => (
                  <button
                    key={template.id}
                    onClick={() => setSelectedTemplate(template)}
                    className={cn(
                      "w-full flex items-center gap-3 p-3 rounded-lg border-2 transition-all text-left",
                      selectedTemplate?.id === template.id
                        ? "border-[#8FAE8B] bg-[#8FAE8B]/10"
                        : "border-gray-100 hover:border-gray-200"
                    )}
                  >
                    <span className="text-2xl">{template.icon}</span>
                    <div className="flex-1">
                      <h5 className="font-medium text-gray-900 dark:text-gray-100">{template.name}</h5>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{template.tasks.length} tasks • {template.ageRange.minWeeks}-{template.ageRange.maxWeeks} weeks</p>
                      <div className="flex gap-1.5 mt-1.5">
                        {Object.entries(PRIORITY_CONFIG).map(([key, config]) => {
                          const count = template.tasks.filter(t => (t.priority || 'default') === key).length;
                          if (count === 0) return null;
                          return (
                            <span key={key} className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded" style={{ backgroundColor: config.bgColor, color: config.color }}>
                              {config.icon} {count}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
            
            <div>
              <h4 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-2">Special Situations</h4>
              <div className="space-y-2">
                {SPECIAL_TEMPLATES.map((template) => (
                  <button
                    key={template.id}
                    onClick={() => setSelectedTemplate(template)}
                    className={cn(
                      "w-full flex items-center gap-3 p-3 rounded-lg border-2 transition-all text-left",
                      selectedTemplate?.id === template.id
                        ? "border-[#8FAE8B] bg-[#8FAE8B]/10"
                        : "border-gray-100 hover:border-gray-200"
                    )}
                  >
                    <span className="text-2xl">{template.icon}</span>
                    <div className="flex-1">
                      <h5 className="font-medium text-gray-900 dark:text-gray-100">{template.name}</h5>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{template.description}</p>
                      <div className="flex gap-1.5 mt-1.5">
                        {Object.entries(PRIORITY_CONFIG).map(([key, config]) => {
                          const count = template.tasks.filter(t => (t.priority || 'default') === key).length;
                          if (count === 0) return null;
                          return (
                            <span key={key} className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded" style={{ backgroundColor: config.bgColor, color: config.color }}>
                              {config.icon} {count}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {customTemplates.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-2">My Templates</h4>
                <div className="space-y-2">
                  {customTemplates.map((template) => (
                    <button
                      key={template.id}
                      onClick={() => setSelectedTemplate(template)}
                      className={cn(
                        "w-full flex items-center gap-3 p-3 rounded-lg border-2 transition-all text-left",
                        selectedTemplate?.id === template.id
                          ? "border-[#8FAE8B] bg-[#8FAE8B]/10"
                          : "border-gray-100 hover:border-gray-200"
                      )}
                    >
                      <span className="text-2xl">📋</span>
                      <div className="flex-1">
                        <h5 className="font-medium text-gray-900">{template.name}</h5>
                        <p className="text-xs text-gray-500">{template.tasks?.length || 0} tasks</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTemplateDialog(false)}>Cancel</Button>
            <Button
              onClick={() => applyTemplate.mutate({ template: selectedTemplate })}
              className="bg-[#8FAE8B] hover:bg-[#7A9A76]"
              disabled={!selectedTemplate || applyTemplate.isPending}
            >
              {applyTemplate.isPending ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Applying...
                </div>
              ) : 'Apply Template'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Save Template Dialog */}
      <Dialog open={showSaveTemplateDialog} onOpenChange={setShowSaveTemplateDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Save as Template</DialogTitle>
            <DialogDescription>
              Save {sortedTasks.length} tasks from {format(selectedDate, 'MMMM d')} as a reusable template
            </DialogDescription>
          </DialogHeader>

          <div className="py-4">
            <Input
              placeholder="Template name (e.g., 'Busy Monday', 'Weekend Schedule')"
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleConfirmSaveTemplate()}
              autoFocus
            />
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSaveTemplateDialog(false)}>Cancel</Button>
            <Button
              onClick={handleConfirmSaveTemplate}
              className="bg-[#8FAE8B] hover:bg-[#7A9A76]"
              disabled={!templateName.trim() || saveAsTemplate.isPending}
            >
              {saveAsTemplate.isPending ? 'Saving...' : 'Save Template'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>
      );
      }