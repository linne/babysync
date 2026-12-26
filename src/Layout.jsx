import React from 'react';
import { useTheme } from '@/contexts/ThemeContext';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import TimerBar from '@/components/tend/TimerBar';
import useTimer from '@/hooks/useTimer';

export default function Layout({ children }) {
  const { darkMode } = useTheme();
  const queryClient = useQueryClient();
  const { timer, elapsed, isRunning, stopTimer, cancelTimer } = useTimer();

  const createTimerTask = useMutation({
    mutationFn: /** @param {Record<string,any>} data */ async (data) => {
      const households = queryClient.getQueryData(['households']) || [];
      const household = households[0];
      if(!household || household.id!==timer?.householdId) throw new Error('Return to the household where you started this timer.');
      return base44.entities.Task.create({ ...data, household_id: household?.id });
    },
    onSuccess: () => {
      cancelTimer();
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    }
  });

  const handleStop = () => {
    const taskData = stopTimer();
    if (taskData && !createTimerTask.isPending) {
      createTimerTask.mutate(taskData);
    }
  };
  
  return (
    <div className={`min-h-screen lg:pl-64 transition-colors duration-300 ${darkMode ? 'bg-gray-900' : 'bg-[#FFF8F0]'}`}>
      {isRunning && (
        <TimerBar
          timer={timer}
          elapsed={elapsed}
          onStop={handleStop}
          onCancel={cancelTimer}
        />
      )}
      <style>{`
        :root {
          --sage-green: #8FAE8B;
          --sage-green-light: #A8C4A4;
          --sage-green-dark: #6B8B67;
          --cream: #FFF8F0;
          --cream-dark: #F5EDE3;
          --parent-a: #E8A598;
          --parent-a-light: #F5CEC7;
          --parent-b: #8EB8D4;
          --parent-b-light: #B8D4E8;
          --text-primary: #2D3436;
          --text-secondary: #9BA4A8;
        }
        
        .dark {
          --cream: #1a1a2e;
          --cream-dark: #16213e;
          --text-primary: #f5f5f5;
          --text-secondary: #9ca3af;
        }
        
        html {
          font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Rounded', 'Segoe UI', Roboto, sans-serif;
          -webkit-font-smoothing: antialiased;
        }
        
        .pb-safe {
          padding-bottom: env(safe-area-inset-bottom);
        }
        
        /* Hide scrollbar for Chrome, Safari and Opera */
        .hide-scrollbar::-webkit-scrollbar {
          display: none;
        }
        
        /* Hide scrollbar for IE, Edge and Firefox */
        .hide-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
        
        /* Dark mode overrides */
        .dark .bg-white {
          background-color: #1f2937 !important;
        }
        
        .dark .bg-\\[\\#FFF8F0\\] {
          background-color: #111827 !important;
        }
        
        .dark .text-gray-900,
        .dark .text-gray-800,
        .dark .text-gray-700 {
          color: #f3f4f6 !important;
        }
        
        .dark .text-gray-600,
        .dark .text-gray-500 {
          color: #9ca3af !important;
        }
        
        .dark .border-gray-100,
        .dark .border-gray-200 {
          border-color: #374151 !important;
        }
        
        .dark .shadow-sm {
          box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.3) !important;
        }
      `}</style>
      {children}
    </div>
  );
}