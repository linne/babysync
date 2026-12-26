import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { format, subDays } from 'date-fns';
import { motion } from 'framer-motion';

import TabBar from '@/components/tend/TabBar';
import LogCard from '@/components/tend/LogCard';
import { TASK_TYPES, TASK_CATEGORIES } from '@/components/tend/TaskTypes';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/use-toast';
import { Input } from '@/components/ui/input';
import TimeWheelPicker from '@/components/tend/TimeWheelPicker';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import Avatar from '@/components/tend/Avatar';
import { BarChart3, Trash2 } from 'lucide-react';

const DEFAULT_QUICK_LOG_TASKS = ['breastfeed', 'bottle-formula', 'diaper-pee', 'nap', 'solids', 'snack'];

export default function LogPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedType, setSelectedType] = useState(null);
  const [notes, setNotes] = useState('');
  const [assignee, setAssignee] = useState('parent-a');
  const [editingLog, setEditingLog] = useState(null);
  const [editDuration, setEditDuration] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [showReport, setShowReport] = useState(false);

  // Fetch household
  const { data: households = [] } = useQuery({
    queryKey: ['households'],
    queryFn: () => base44.entities.Household.list()
  });
  const household = households[0];
  const readOnly = !household || household.permission === 'guest';
  
  // Fetch household members
  const { data: members = [] } = useQuery({
    queryKey: ['household-members', household?.id],
    enabled: !!household?.id,
    queryFn: () => base44.entities.HouseholdMember.list(household.id)
  });

  // Fetch recent logs (last 7 days) - includes all completed/skipped tasks
  const sevenDaysAgo = format(subDays(new Date(), 6), 'yyyy-MM-dd');
  const { data: allLogs = [], isLoading } = useQuery({
    queryKey: ['logs', household?.id,sevenDaysAgo],
    enabled: !!household?.id,
    queryFn: async () => {
      const logs = await base44.entities.Task.filter({household_id:household.id,date_gte:sevenDaysAgo,date_lte:format(new Date(),'yyyy-MM-dd'),status:'completed,skipped'});
      return logs.filter(log => 
        (log.status === 'completed' || log.status === 'skipped') && 
        log.date >= sevenDaysAgo
      );
    },
    refetchInterval: 15000
  });

  // Group logs by date
  const logsByDate = useMemo(() => {
    const grouped = {};
    allLogs.forEach(log => {
      if (!grouped[log.date]) {
        grouped[log.date] = [];
      }
      grouped[log.date].push(log);
    });
    // Sort each day's logs by time
    Object.keys(grouped).forEach(date => {
      grouped[date].sort((a, b) => (b.start_time || '').localeCompare(a.start_time || ''));
    });
    return grouped;
  }, [allLogs]);

  const sortedDates = Object.keys(logsByDate).sort((a, b) => b.localeCompare(a));

  // Filter logs by category
  const filteredLogs = useMemo(() => {
    if (selectedCategory === 'all') return allLogs;
    const categoryTasks = TASK_CATEGORIES[selectedCategory] || [];
    return allLogs.filter(log => categoryTasks.includes(log.task_type));
  }, [allLogs, selectedCategory]);

  // Recalculate logs by date after filtering
  const filteredLogsByDate = useMemo(() => {
    const grouped = {};
    filteredLogs.forEach(log => {
      if (!grouped[log.date]) {
        grouped[log.date] = [];
      }
      grouped[log.date].push(log);
    });
    Object.keys(grouped).forEach(date => {
      // Sort by starred first, then by time
      grouped[date].sort((a, b) => {
        if (a.starred && !b.starred) return -1;
        if (!a.starred && b.starred) return 1;
        return (b.start_time || '').localeCompare(a.start_time || '');
      });
    });
    return grouped;
  }, [filteredLogs]);

  const filteredSortedDates = Object.keys(filteredLogsByDate).sort((a, b) => b.localeCompare(a));

  // Calculate task frequencies from all logs
  const taskFrequencies = useMemo(() => {
    const frequencies = {};
    allLogs.forEach(log => {
      if (log.task_type) {
        frequencies[log.task_type] = (frequencies[log.task_type] || 0) + 1;
      }
    });
    return frequencies;
  }, [allLogs]);

  // Quick log tasks sorted by frequency
  const hasMostUsed = Object.keys(taskFrequencies).length >= 4;
  const quickLogTasks = useMemo(() => {
    const frequentTasks = Object.entries(taskFrequencies)
      .filter(([type]) => TASK_TYPES[type])
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([type]) => type);
    
    if (frequentTasks.length >= 4) {
      return frequentTasks;
    }
    return DEFAULT_QUICK_LOG_TASKS;
  }, [taskFrequencies]);

  // Calculate sleep stats
  const sleepStats = useMemo(() => {
    const sleepTasks = allLogs.filter(log => 
      log.task_type === 'nap' || log.task_type === 'bedtime' || log.task_type === 'night-waking'
    );
    
    const totalMinutes = sleepTasks.reduce((sum, task) => sum + (task.duration || 0), 0);
    const napCount = sleepTasks.filter(t => t.task_type === 'nap').length;
    const totalNapMinutes = sleepTasks
      .filter(t => t.task_type === 'nap')
      .reduce((sum, task) => sum + (task.duration || 0), 0);
    
    return {
      totalHours: Math.floor(totalMinutes / 60),
      totalMinutes: totalMinutes % 60,
      napCount,
      napHours: Math.floor(totalNapMinutes / 60),
      napMinutes: totalNapMinutes % 60,
      nightSleep: Math.floor((totalMinutes - totalNapMinutes) / 60)
    };
  }, [allLogs]);

  // Log activity mutation
  const logActivity = useMutation({
    mutationFn: /** @param {Record<string,any>} data */ (data) => {
      const now = new Date();
      const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const taskInfo = TASK_TYPES[data.task_type];
      
      return base44.entities.Task.create({
        household_id: household?.id,
        task_type: data.task_type,
        title: taskInfo?.label || 'Activity',
        assignee: data.assignee,
        start_time: currentTime,
        duration: taskInfo?.defaultDuration ?? 30,
        date: format(new Date(), 'yyyy-MM-dd'),
        status: 'completed',
        completed_at: new Date().toISOString(),
        notes: data.notes
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['logs'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      toast({ title: 'Activity logged!', duration: 2000 });
      setSelectedType(null);
      setNotes('');
    }
  });

  // Update log mutation
  const updateLog = useMutation({
    mutationFn: /** @param {{id:string,data:Record<string,any>}} params */ ({ id, data }) => base44.entities.Task.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['logs'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      toast({ title: 'Activity updated!', duration: 2000 });
      setEditingLog(null);
    }
  });

  // Toggle star mutation
  const toggleStar = useMutation({
    mutationFn: /** @param {Record<string,any>} log */ (log) => base44.entities.Task.update(log.id, { starred: !log.starred }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['logs'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    }
  });

  // Delete log mutation
  const deleteLog = useMutation({
    mutationFn: /** @param {string} logId */ (logId) => base44.entities.Task.delete(logId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['logs'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      toast({ title: 'Activity deleted', duration: 2000 });
      setEditingLog(null);
    }
  });

  const handleQuickLog = (taskType) => {
    logActivity.mutate({ task_type: taskType, assignee, notes: '' });
  };

  const handleLogWithNotes = () => {
    if (selectedType) {
      logActivity.mutate({ task_type: selectedType, assignee, notes });
    }
  };

  const handleEditLog = (log) => {
    setEditingLog(log);
    setEditDuration(log.duration || '');
    setEditNotes(log.notes || '');
    setEditDate(log.date || '');
    setEditTime(log.start_time || '');
  };

  const handleSaveEdit = () => {
    if (editingLog) {
      updateLog.mutate({
        id: editingLog.id,
        data: {
          duration: parseInt(editDuration) || null,
          notes: editNotes,
          date: editDate,
          start_time: editTime
        }
      });
    }
  };

  const handleDeleteLog = () => {
    if (editingLog && confirm('Delete this activity?')) {
      deleteLog.mutate(editingLog.id);
    }
  };

  const parentAName = household?.parent_a_name || 'Mom';
  const parentBName = household?.parent_b_name || 'Dad';

  const activeMembers = useMemo(() => {
    const active = [];
    const joinedMembers = members.filter(m => m.status === 'active' || m.status === 'joined' || m.joined_at);
    const hasMom = joinedMembers.some(m => m.role === 'mom' || m.role === 'parent');
    const hasDad = joinedMembers.some(m => m.role === 'dad');
    if (hasMom || joinedMembers.length === 0) active.push({ id: 'parent-a', name: parentAName, role: 'mom' });
    if (hasDad) active.push({ id: 'parent-b', name: parentBName, role: 'dad' });
    joinedMembers.forEach(m => {
      if (m.role !== 'mom' && m.role !== 'dad' && m.role !== 'parent') {
        active.push({ id: m.id, name: m.display_name || m.name, role: m.role });
      }
    });
    return active;
  }, [members, parentAName, parentBName]);

  return (
    <div className="min-h-screen bg-[#FFF8F0] pb-20">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-[#FFF8F0]/95 backdrop-blur-sm border-b border-gray-100">
        <div className="max-w-lg mx-auto px-4 py-4">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-xl font-semibold text-gray-900">Log Activity</h1>
            <button
              onClick={() => setShowReport(true)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              title="View report"
            >
              <BarChart3 className="w-5 h-5 text-[#8FAE8B]" />
            </button>
          </div>
          
          {!readOnly && <>
          {hasMostUsed && (
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Most Used</h3>
          )}
          <div className="grid grid-cols-3 gap-2 mb-4">
            {quickLogTasks.map(type => {
              const info = TASK_TYPES[type];
              return (
                <button
                  key={type}
                  onClick={() => handleQuickLog(type)}
                  disabled={logActivity.isPending}
                  className="flex flex-col items-center justify-center p-3 bg-white rounded-xl shadow-sm hover:shadow-md transition-all active:scale-95 disabled:opacity-50"
                >
                  <span className="text-2xl mb-1">{info.icon}</span>
                  <span className="text-xs text-gray-600 text-center">{info.label}</span>
                </button>
              );
            })}
          </div>

          {/* Assignee Selection - only show active/joined members */}
          <div className="flex items-center justify-center gap-4 mb-3">
            <span className="text-sm text-gray-500">Logged by:</span>
            <div className="flex gap-3">
              {activeMembers.map(member => (
                <button key={member.id} onClick={() => setAssignee(member.id)}>
                  <Avatar 
                    assignee={member.id}
                    name={member.name}
                    size="md"
                    selected={assignee === member.id}
                  />
                </button>
              ))}
            </div>
          </div>

          {/* More Options */}
          <button
            onClick={() => setSelectedType(selectedType ? null : 'breastfeed')}
            className="w-full text-sm text-[#8FAE8B] font-medium"
          >
            {selectedType ? 'Hide options' : 'More options + add notes'}
          </button>

          {/* Expanded Form */}
          {selectedType && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-4 space-y-3"
            >
              {/* All Task Types by Category */}
              {Object.entries(TASK_CATEGORIES).map(([category, types]) => (
                <div key={category} className="mb-3">
                  <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{category}</h3>
                  <div className="grid grid-cols-4 gap-2">
                    {types.filter(t => t !== 'custom').map(type => {
                      const info = TASK_TYPES[type];
                      return (
                        <button
                          key={type}
                          onClick={() => setSelectedType(type)}
                          className={`flex flex-col items-center p-2 rounded-lg border-2 transition-all ${
                            selectedType === type 
                              ? 'border-[#8FAE8B] bg-[#8FAE8B]/10' 
                              : 'border-gray-100'
                          }`}
                        >
                          <span className="text-xl">{info.icon}</span>
                          <span className="text-xs text-gray-600 text-center mt-1 line-clamp-1">{info.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add notes (optional)..."
                rows={2}
              />

              <Button
                onClick={handleLogWithNotes}
                disabled={logActivity.isPending}
                className="w-full bg-[#8FAE8B] hover:bg-[#7A9A76]"
              >
                {logActivity.isPending ? 'Logging...' : 'Log Activity'}
              </Button>
            </motion.div>
          )}
          </>}
        </div>
      </header>

      {/* Recent Logs */}
      <main className="max-w-lg mx-auto px-4 py-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Recent Activity</h2>
        </div>

        {/* Category Filter */}
        <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-3 mb-4">
          {[
            { id: 'all', label: 'All', icon: '📋' },
            { id: 'feeding', label: 'Feeding', icon: '🍼' },
            { id: 'sleep', label: 'Sleep', icon: '😴' },
            { id: 'hygiene', label: 'Hygiene', icon: '🛁' },
            { id: 'health', label: 'Health', icon: '💊' },
            { id: 'development', label: 'Play', icon: '🎮' },
            { id: 'practical', label: 'Chores', icon: '🧺' },
          ].map(cat => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all flex-shrink-0 ${
                selectedCategory === cat.id
                  ? 'bg-[#8FAE8B] text-white'
                  : 'bg-white text-gray-600 border border-gray-200'
              }`}
            >
              <span className="text-base">{cat.icon}</span>
              <span>{cat.label}</span>
            </button>
          ))}
        </div>
        
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <Skeleton key={i} className="h-20 rounded-xl" />
            ))}
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="text-center py-16">
            <div className="text-6xl mb-4">📝</div>
            <h3 className="text-lg font-medium text-gray-700 mb-2">No logs yet</h3>
            <p className="text-gray-500 text-sm">
              {selectedCategory === 'all' 
                ? 'Tap the buttons above to start logging activities'
                : 'No logs in this category'}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {filteredSortedDates.map(date => (
              <div key={date}>
                <h3 className="text-sm font-medium text-gray-400 mb-2 sticky top-32 bg-[#FFF8F0] py-1">
                  {format(new Date(date), 'EEEE, MMMM d')}
                </h3>
                <div className="space-y-2">
                  {filteredLogsByDate[date].map(log => (
                    <LogCard
                      readOnly={readOnly}
                      key={log.id}
                      log={log}
                      parentAName={parentAName}
                      parentBName={parentBName}
                      members={members}
                      onEdit={handleEditLog}
                      onToggleStar={toggleStar.mutate}
                      onDelete={(log) => {
                        if (confirm('Delete this activity?')) {
                          deleteLog.mutate(log.id);
                        }
                      }}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Edit Log Dialog */}
      <Dialog open={!!editingLog} onOpenChange={() => setEditingLog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Activity</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-sm font-medium text-gray-700 mb-2 block">
                  Date
                </Label>
                <Input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                />
              </div>
              <div>
                <Label className="text-sm font-medium text-gray-700 mb-2 block">
                  Time
                </Label>
                <TimeWheelPicker
                  value={editTime || '08:00'}
                  onChange={(val) => setEditTime(val)}
                />
              </div>
            </div>
            <div>
              <Label className="text-sm font-medium text-gray-700 mb-2 block">
                Duration (minutes)
              </Label>
              <Input
                type="number"
                value={editDuration}
                onChange={(e) => setEditDuration(e.target.value)}
                placeholder="e.g., 30"
              />
            </div>
            <div>
              <Label className="text-sm font-medium text-gray-700 mb-2 block">
                Notes
              </Label>
              <Textarea
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Add notes..."
                rows={3}
              />
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button 
              variant="destructive"
              onClick={handleDeleteLog}
              disabled={deleteLog.isPending}
              className="w-full sm:w-auto sm:mr-auto"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              {deleteLog.isPending ? 'Deleting...' : 'Delete'}
            </Button>
            <div className="flex gap-2 w-full sm:w-auto">
              <Button variant="outline" onClick={() => setEditingLog(null)} className="flex-1 sm:flex-initial">
                Cancel
              </Button>
              <Button 
                onClick={handleSaveEdit}
                disabled={updateLog.isPending}
                className="bg-[#8FAE8B] hover:bg-[#7A9A76] flex-1 sm:flex-initial"
              >
                {updateLog.isPending ? 'Saving...' : 'Save'}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Report Dialog */}
      <Dialog open={showReport} onOpenChange={setShowReport}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Sleep Report</DialogTitle>
            <DialogDescription>Last 7 days summary</DialogDescription>
          </DialogHeader>
          
          <div className="py-4 space-y-4">
            <div className="bg-[#8EB8D4]/10 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-2xl">😴</span>
                <h3 className="font-semibold text-gray-900">Total Sleep</h3>
              </div>
              <p className="text-3xl font-bold text-[#8EB8D4]">
                {sleepStats.totalHours}h {sleepStats.totalMinutes}m
              </p>
              <p className="text-sm text-gray-600 mt-1">
                Avg {Math.round(sleepStats.totalHours / 7)}h per day
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white border border-gray-200 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xl">🌙</span>
                  <h4 className="font-medium text-gray-700 text-sm">Naps</h4>
                </div>
                <p className="text-2xl font-bold text-gray-900">{sleepStats.napCount}</p>
                <p className="text-xs text-gray-500 mt-1">
                  {sleepStats.napHours}h {sleepStats.napMinutes}m total
                </p>
              </div>

              <div className="bg-white border border-gray-200 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xl">🌟</span>
                  <h4 className="font-medium text-gray-700 text-sm">Night Sleep</h4>
                </div>
                <p className="text-2xl font-bold text-gray-900">{sleepStats.nightSleep}h</p>
                <p className="text-xs text-gray-500 mt-1">Avg per night</p>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button 
              onClick={() => setShowReport(false)}
              className="w-full bg-[#8FAE8B] hover:bg-[#7A9A76]"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <TabBar />
    </div>
  );
}