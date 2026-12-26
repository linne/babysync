import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Trash2, Copy, MoveRight, Check } from 'lucide-react';
import Avatar from './Avatar';
import { Button } from '@/components/ui/button';
import { formatTime } from './TaskTypes';

export default function BulkEditSheet({ 
  tasks, 
  isOpen, 
  onClose, 
  onReassign, 
  onDelete, 
  onDuplicate,
  onMove,
  parentAName, 
  parentBName 
}) {
  const [selectedTasks, setSelectedTasks] = useState([]);
  const [moveDate, setMoveDate] = useState('');
  const [duplicateDate, setDuplicateDate] = useState('');
  const [showDuplicateOptions, setShowDuplicateOptions] = useState(false);

  const toggleTask = (taskId) => {
    setSelectedTasks(prev => 
      prev.includes(taskId) 
        ? prev.filter(id => id !== taskId)
        : [...prev, taskId]
    );
  };

  const toggleAll = () => {
    if (selectedTasks.length === tasks.length) {
      setSelectedTasks([]);
    } else {
      setSelectedTasks(tasks.map(t => t.id));
    }
  };

  const handleReassign = (assignee) => {
    onReassign(selectedTasks, assignee);
    setSelectedTasks([]);
  };

  const handleDelete = () => {
    if (confirm(`Delete ${selectedTasks.length} tasks?`)) {
      onDelete(selectedTasks);
      setSelectedTasks([]);
    }
  };

  const handleDuplicate = (targetDate) => {
    onDuplicate(selectedTasks, targetDate);
    setSelectedTasks([]);
    setDuplicateDate('');
    setShowDuplicateOptions(false);
  };

  const handleMove = () => {
    if (!moveDate) {
      alert('Please select a date');
      return;
    }
    onMove(selectedTasks, moveDate);
    setSelectedTasks([]);
    setMoveDate('');
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/50 z-50"
        onClick={onClose}
      >
        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 30, stiffness: 300 }}
          className="absolute bottom-0 left-0 right-0 bg-white rounded-t-3xl shadow-xl max-h-[90vh] flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Bulk Edit</h2>
              <p className="text-sm text-gray-500">
                {selectedTasks.length} of {tasks.length} selected
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-full transition-colors"
            >
              <X className="w-5 h-5 text-gray-600" />
            </button>
          </div>

          {/* Task List */}
          <div className="flex-1 overflow-y-auto p-4">
            <div className="mb-4">
              <button
                onClick={toggleAll}
                className="text-sm text-[#8FAE8B] font-medium hover:underline"
              >
                {selectedTasks.length === tasks.length ? 'Deselect All' : 'Select All'}
              </button>
            </div>
            
            <div className="space-y-2">
              {tasks.map((task) => {
                const isSelected = selectedTasks.includes(task.id);
                return (
                  <button
                    key={task.id}
                    onClick={() => toggleTask(task.id)}
                    className={`w-full flex items-center gap-3 p-3 rounded-lg border-2 transition-all text-left ${
                      isSelected 
                        ? 'border-[#8FAE8B] bg-[#8FAE8B]/10' 
                        : 'border-gray-100 hover:border-gray-200'
                    }`}
                  >
                    <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                      isSelected ? 'bg-[#8FAE8B] border-[#8FAE8B]' : 'border-gray-300'
                    }`}>
                      {isSelected && <Check className="w-3 h-3 text-white" />}
                    </div>
                    <div className="flex-1">
                      <div className="font-medium text-gray-900">{task.title}</div>
                      <div className="text-sm text-gray-500">
                        {formatTime(task.start_time)}
                      </div>
                    </div>
                    <Avatar
                      assignee={task.assignee}
                      name={task.assignee === 'parent-a' ? parentAName : parentBName}
                      size="sm"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Actions */}
          {selectedTasks.length > 0 && (
            <div className="p-4 border-t bg-gray-50 space-y-3">
              {/* Reassign */}
              <div>
                <div className="text-xs text-gray-500 mb-2 font-medium">Assign to:</div>
                <div className="flex gap-2">
                  <Button
                    onClick={() => handleReassign('parent-a')}
                    variant="outline"
                    className="flex-1 gap-2"
                  >
                    <Avatar assignee="parent-a" name={parentAName} size="sm" />
                    {parentAName}
                  </Button>
                  <Button
                    onClick={() => handleReassign('parent-b')}
                    variant="outline"
                    className="flex-1 gap-2"
                  >
                    <Avatar assignee="parent-b" name={parentBName} size="sm" />
                    {parentBName}
                  </Button>
                </div>
              </div>

              {/* Duplicate */}
              <div>
                <div className="text-xs text-gray-500 mb-2 font-medium">Duplicate to date:</div>
                <div className="flex gap-2">
                  <input
                    type="date"
                    value={duplicateDate}
                    onChange={(e) => setDuplicateDate(e.target.value)}
                    className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm"
                  />
                  <Button
                    onClick={() => handleDuplicate(duplicateDate)}
                    variant="outline"
                    className="gap-2"
                    disabled={!duplicateDate}
                  >
                    <Copy className="w-4 h-4" />
                    Copy
                  </Button>
                </div>
              </div>

              {/* Move */}
              <div>
                <div className="text-xs text-gray-500 mb-2 font-medium">Move to date:</div>
                <div className="flex gap-2">
                  <input
                    type="date"
                    value={moveDate}
                    onChange={(e) => setMoveDate(e.target.value)}
                    className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm"
                  />
                  <Button
                    onClick={handleMove}
                    variant="outline"
                    className="gap-2"
                    disabled={!moveDate}
                  >
                    <MoveRight className="w-4 h-4" />
                    Move
                  </Button>
                </div>
              </div>

              {/* Delete */}
              <div className="flex gap-2">
                <Button
                  onClick={handleDelete}
                  variant="outline"
                  className="w-full gap-2 text-red-600 hover:text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete
                </Button>
              </div>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}