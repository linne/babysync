import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Timer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { TASK_TYPES, TASK_CATEGORIES } from './TaskTypes';
import Avatar from './Avatar';
import TimeWheelPicker from './TimeWheelPicker';
import useTimer from '@/hooks/useTimer';

const DEFAULT_QUICK_TASKS = [
  'breastfeed', 'nap', 'diaper-pee', 'bath', 'play', 'tummy-time',
  'medicine', 'solids', 'bottle-formula', 'outdoor', 'bedtime',
];

export default function QuickAddSheet({ 
  isOpen, 
  onClose, 
  onAdd,
  parentAName = 'Mom',
  parentBName = 'Dad',

  defaultDate,
  taskFrequencies = {},
  members = []
}) {
  const hasMostUsed = Object.keys(taskFrequencies).length >= 4;
  const quickTasksDisplay = React.useMemo(() => {
    const frequentTasks = Object.entries(taskFrequencies)
      .filter(([type]) => TASK_TYPES[type])
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([type]) => type);
    
    if (frequentTasks.length >= 4) {
      return frequentTasks;
    }
    return DEFAULT_QUICK_TASKS.slice(0, 6);
  }, [taskFrequencies]);
  const [selectedType, setSelectedType] = useState(null);
  const [assignee, setAssignee] = useState('parent-a');
  const [startTime, setStartTime] = useState(() => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(Math.floor(now.getMinutes() / 15) * 15).padStart(2, '0')}`;
  });
  const [notes, setNotes] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [duration, setDuration] = useState('');
  const [showAllTaskTypes, setShowAllTaskTypes] = useState(false);
  const { isRunning, startTimer } = useTimer();

  const [saving,setSaving]=useState(false);
  const handleAdd = async () => {
    if (!selectedType) return;
    
    const taskInfo = TASK_TYPES[selectedType];
    if (saving) return;
    setSaving(true);
    try { await onAdd({
      task_type: selectedType,
      title: selectedType === 'custom' ? customTitle : taskInfo.label,
      assignee,
      start_time: startTime,
      duration: parseInt(duration) || taskInfo.defaultDuration || 30,
      notes,
      date: defaultDate,
      status: 'upcoming'
    });
    
    } catch { return; } finally {setSaving(false);}
    // Reset
    setNotes('');
    setCustomTitle('');
    setDuration('');
    setSelectedType(null);
    setShowAllTaskTypes(false);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/30 z-40"
            onClick={onClose}
          />
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-800 rounded-t-3xl z-50 max-h-[85vh] overflow-auto"
          >
            <div className="p-4">
              {/* Handle */}
              <div className="w-12 h-1 bg-gray-200 rounded-full mx-auto mb-4" />
              
              {/* Header */}
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">Add Task</h2>
                <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full">
                  <X className="w-5 h-5 text-gray-500" />
                </button>
              </div>

              {/* Task Type Grid */}
              <div className="mb-6">
                {hasMostUsed && (
                  <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">Most Used</h3>
                )}
                <div className="grid grid-cols-4 gap-3">
                  {quickTasksDisplay.map(type => {
                    const info = TASK_TYPES[type];
                    return (
                      <button
                        key={type}
                        onClick={() => {
                          setSelectedType(type);
                          setDuration(info.defaultDuration || '');
                        }}
                        className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all ${selectedType === type ? 'border-[#8FAE8B] bg-[#8FAE8B]/10' : 'border-gray-100 hover:border-gray-200 dark:border-gray-600'}`}
                      >
                        <span className="text-2xl mb-1">{info.icon}</span>
                        <span className="text-xs text-gray-600 dark:text-gray-300 text-center">{info.label}</span>
                      </button>
                    );
                  })}
                  <button
                    onClick={() => setShowAllTaskTypes(!showAllTaskTypes)}
                    className="flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all border-gray-100 hover:border-gray-200 dark:border-gray-600"
                  >
                    <span className="text-2xl mb-1">{showAllTaskTypes ? '⬆️' : '➕'}</span>
                    <span className="text-xs text-gray-600 dark:text-gray-300 text-center">{showAllTaskTypes ? 'Less' : 'More'}</span>
                  </button>
                </div>

                <AnimatePresence>
                  {showAllTaskTypes && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-4 overflow-hidden"
                    >
                      {Object.entries(TASK_CATEGORIES).map(([category, types]) => (
                        <div key={category} className="mb-4 last:mb-0">
                          <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2 mt-4">{category}</h3>
                          <div className="grid grid-cols-4 gap-3">
                            {types.map(type => {
                              if (quickTasksDisplay.includes(type) && type !== 'custom') return null;
                              const info = TASK_TYPES[type];
                              return (
                                <button
                                  key={type}
                                  onClick={() => {
                                    setSelectedType(type);
                                    setDuration(info.defaultDuration || '');
                                  }}
                                  className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all ${selectedType === type ? 'border-[#8FAE8B] bg-[#8FAE8B]/10' : 'border-gray-100 hover:border-gray-200'}`}
                                >
                                  <span className="text-2xl mb-1">{info.icon}</span>
                                  <span className="text-xs text-gray-600 text-center">{info.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                       <div className="mb-4 last:mb-0">
                          <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2 mt-4">Other</h3>
                          <div className="grid grid-cols-4 gap-3">
                                <button
                                  onClick={() => {
                                    setSelectedType('custom');
                                    setDuration('');
                                  }}
                                  className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all ${selectedType === 'custom' ? 'border-[#8FAE8B] bg-[#8FAE8B]/10' : 'border-gray-100 hover:border-gray-200'}`}
                                >
                                  <span className="text-2xl mb-1">✏️</span>
                                  <span className="text-xs text-gray-600 text-center">Custom</span>
                                </button>
                          </div>
                        </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Expanded Form */}
              <AnimatePresence>
                {selectedType && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="space-y-4 overflow-hidden"
                  >
                    {selectedType === 'custom' && (
                      <div>
                        <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Task Name</label>
                        <Input
                          value={customTitle}
                          onChange={(e) => setCustomTitle(e.target.value)}
                          placeholder="Enter task name..."
                        />
                      </div>
                    )}

                    <div className="flex gap-4">
                      <div className="flex-1">
                        <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Time</label>
                        <TimeWheelPicker
                          value={startTime}
                          onChange={(val) => setStartTime(val)}
                        />
                      </div>
                      <div className="flex-1">
                        <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Duration (min)</label>
                        <Input
                          type="number"
                          value={duration}
                          onChange={(e) => setDuration(e.target.value)}
                          placeholder="e.g., 30"
                        />
                      </div>
                    </div>

                    <div className="flex-1">
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Assigned to</label>
                      <div className="flex gap-3 mt-2 flex-wrap">
                        <div className="flex flex-col items-center gap-1">
                          <Avatar 
                            assignee="parent-a"
                            name={parentAName}
                            role="mom"
                            size="md"
                            selected={assignee === 'parent-a'}
                            onClick={() => setAssignee('parent-a')}
                          />
                          <span className="text-xs text-gray-500 dark:text-gray-400">{parentAName}</span>
                        </div>
                        <div className="flex flex-col items-center gap-1">
                          <Avatar 
                            assignee="parent-b"
                            name={parentBName}
                            role="dad"
                            size="md"
                            selected={assignee === 'parent-b'}
                            onClick={() => setAssignee('parent-b')}
                          />
                          <span className="text-xs text-gray-500 dark:text-gray-400">{parentBName}</span>
                        </div>
                        {members.filter(m => m.status === 'joined').map(member => (
                          <div key={member.id} className="flex flex-col items-center gap-1">
                            <Avatar 
                              assignee={member.id}
                              name={member.display_name || member.displayName}
                              role={member.role}
                              size="md"
                              selected={assignee === member.id}
                              onClick={() => setAssignee(member.id)}
                            />
                            <span className="text-xs text-gray-500 dark:text-gray-400">{member.display_name || member.displayName}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Notes (optional)</label>
                      <Textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Add notes..."
                        rows={2}
                      />
                    </div>

                    <div className="flex gap-3">
                      <Button 
                        onClick={() => {
                          if (!selectedType || isRunning) return;
                          const taskInfo = TASK_TYPES[selectedType];
                          startTimer({
                            taskType: selectedType,
                            title: selectedType === 'custom' ? customTitle : taskInfo.label,
                            assignee,
                            notes,
                            date: defaultDate,
                          });
                          setNotes('');
                          setCustomTitle('');
                          setDuration('');
                          setSelectedType(null);
                          setShowAllTaskTypes(false);
                          onClose();
                        }}
                        variant="outline"
                        className="flex-1 border-[#8FAE8B] text-[#8FAE8B] hover:bg-[#8FAE8B]/10 py-6 text-base font-medium rounded-xl"
                        disabled={(selectedType === 'custom' && !customTitle) || isRunning}
                      >
                        <Timer className="w-5 h-5 mr-2" />
                        Start Timer
                      </Button>
                      <Button 
                        onClick={handleAdd}
                        className="flex-1 bg-[#8FAE8B] hover:bg-[#7A9A76] text-white py-6 text-base font-medium rounded-xl"
                        disabled={saving || (selectedType === 'custom' && !customTitle.trim())}
                      >
                        Add Task
                      </Button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}