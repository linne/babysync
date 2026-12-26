import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Square, X, Timer } from 'lucide-react';
import { TASK_TYPES } from './TaskTypes';

function formatElapsed(seconds) {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function TimerBar({ timer, elapsed, onStop, onCancel }) {
  const taskInfo = timer ? TASK_TYPES[timer.taskType] || TASK_TYPES['custom'] : null;

  return (
    <AnimatePresence>
      {timer && (
        <motion.div
          initial={{ y: -80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -80, opacity: 0 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="fixed top-0 left-0 right-0 z-50 lg:left-64"
        >
          <div className="bg-gradient-to-r from-[#8FAE8B] to-[#7A9A76] text-white shadow-lg">
            <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{taskInfo?.icon || '⏱️'}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">
                      {timer.title || taskInfo?.label || 'Timer'}
                    </p>
                    <p className="text-xs text-white/80">In progress</p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 bg-white/20 rounded-full px-4 py-1.5">
                  <Timer className="w-4 h-4" />
                  <span className="text-lg font-mono font-bold tabular-nums">
                    {formatElapsed(elapsed)}
                  </span>
                </div>

                <button
                  onClick={onStop}
                  className="flex items-center gap-1.5 bg-white text-[#8FAE8B] rounded-full px-4 py-1.5 text-sm font-semibold hover:bg-white/90 transition-colors"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Done
                </button>

                <button
                  onClick={onCancel}
                  className="p-1.5 hover:bg-white/20 rounded-full transition-colors"
                  title="Cancel timer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
