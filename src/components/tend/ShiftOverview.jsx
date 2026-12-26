import React from 'react';
import { cn } from '@/lib/utils';

const SHIFTS = [
  { id: 'morning', label: 'Morn', startHour: 5, endHour: 12 },
  { id: 'afternoon', label: 'Aftn', startHour: 12, endHour: 17 },
  { id: 'evening', label: 'Eve', startHour: 17, endHour: 21 },
  { id: 'night', label: 'Night', startHour: 21, endHour: 5 }
];

export default function ShiftOverview({ tasks, onShiftClick }) {
  const getShiftOwner = (shift) => {
    const shiftTasks = tasks.filter(task => {
      const hour = parseInt(task.start_time?.split(':')[0] || '0');
      if (shift.id === 'night') {
        return hour >= shift.startHour || hour < shift.endHour;
      }
      return hour >= shift.startHour && hour < shift.endHour;
    });

    if (shiftTasks.length === 0) return null;

    const parentACounts = shiftTasks.filter(t => t.assignee === 'parent-a').length;
    const parentBCounts = shiftTasks.filter(t => t.assignee === 'parent-b').length;

    if (parentACounts === parentBCounts) return 'mixed';
    return parentACounts > parentBCounts ? 'parent-a' : 'parent-b';
  };

  return (
    <div className="flex gap-2">
      {SHIFTS.map(shift => {
        const owner = getShiftOwner(shift);
        return (
          <button
            key={shift.id}
            onClick={() => onShiftClick?.(shift)}
            className={cn(
              "flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-all",
              owner === 'parent-a' && 'bg-[#F5CEC7] text-[#8B5A4A]',
              owner === 'parent-b' && 'bg-[#B8D4E8] text-[#4A6B8B]',
              owner === 'mixed' && 'bg-gradient-to-r from-[#F5CEC7] to-[#B8D4E8] text-gray-700',
              !owner && 'bg-gray-100 text-gray-400'
            )}
          >
            {shift.label}
          </button>
        );
      })}
    </div>
  );
}