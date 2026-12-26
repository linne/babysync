import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import TimeWheelPicker from './TimeWheelPicker';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TASK_TYPES } from './TaskTypes';

const TASK_TYPE_OPTIONS = Object.entries(TASK_TYPES).filter(([key]) => key !== 'custom');

export default function CreateTemplateDialog({ isOpen, onClose, onSave }) {
  const [templateName, setTemplateName] = useState('');
  const [description, setDescription] = useState('');
  const [tasks, setTasks] = useState([]);

  const addTask = () => {
    setTasks([...tasks, {
      task_type: 'breastfeed',
      title: '',
      start_time: '09:00',
      duration: 30,
      default_assignee: 'alternate'
    }]);
  };

  const updateTask = (index, field, value) => {
    const updated = [...tasks];
    updated[index] = { ...updated[index], [field]: value };
    setTasks(updated);
  };

  const removeTask = (index) => {
    setTasks(tasks.filter((_, i) => i !== index));
  };

  const handleSave = () => {
    if (!templateName || tasks.length === 0) return;
    
    onSave({
      name: templateName,
      description,
      category: 'custom',
      is_system: false,
      tasks
    });

    // Reset
    setTemplateName('');
    setDescription('');
    setTasks([]);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-auto">
        <DialogHeader>
          <DialogTitle>Create Custom Template</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div>
            <Label htmlFor="template-name">Template Name</Label>
            <Input
              id="template-name"
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              placeholder="e.g., Weekend Schedule"
              className="mt-1"
            />
          </div>

          <div>
            <Label htmlFor="description">Description</Label>
            <Input
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief description..."
              className="mt-1"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <Label>Tasks</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addTask}
                className="h-8"
              >
                <Plus className="w-4 h-4 mr-1" />
                Add Task
              </Button>
            </div>

            <div className="space-y-3 max-h-64 overflow-auto">
              {tasks.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-8">
                  No tasks yet. Click "Add Task" to begin.
                </p>
              ) : (
                tasks.map((task, index) => (
                  <div key={index} className="p-3 border border-gray-200 rounded-lg space-y-2">
                    <div className="flex gap-2">
                      <Select
                        value={task.task_type}
                        onValueChange={(value) => {
                          updateTask(index, 'task_type', value);
                          if (!task.title) {
                            updateTask(index, 'title', TASK_TYPES[value].label);
                          }
                        }}
                      >
                        <SelectTrigger className="flex-1">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TASK_TYPE_OPTIONS.map(([key, info]) => (
                            <SelectItem key={key} value={key}>
                              {info.icon} {info.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeTask(index)}
                        className="flex-shrink-0"
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    </div>

                    <Input
                      value={task.title}
                      onChange={(e) => updateTask(index, 'title', e.target.value)}
                      placeholder="Task title"
                      className="text-sm"
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label className="text-xs">Time</Label>
                        <TimeWheelPicker
                          value={task.start_time || '08:00'}
                          onChange={(val) => updateTask(index, 'start_time', val)}
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Duration</Label>
                        <Select
                          value={String(task.duration)}
                          onValueChange={(value) => updateTask(index, 'duration', parseInt(value))}
                        >
                          <SelectTrigger className="h-9">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="5">5 min</SelectItem>
                            <SelectItem value="15">15 min</SelectItem>
                            <SelectItem value="30">30 min</SelectItem>
                            <SelectItem value="45">45 min</SelectItem>
                            <SelectItem value="60">1 hour</SelectItem>
                            <SelectItem value="90">1.5 hours</SelectItem>
                            <SelectItem value="120">2 hours</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            onClick={handleSave}
            className="bg-[#8FAE8B] hover:bg-[#7A9A76]"
            disabled={!templateName || tasks.length === 0}
          >
            Create Template
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}