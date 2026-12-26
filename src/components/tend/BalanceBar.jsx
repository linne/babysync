import React from 'react';
import { motion } from 'framer-motion';

export default function BalanceBar({ 
  parentAPercent = 50, 
  parentAName = 'Mom', 
  parentBName = 'Dad',
  compact = false 
}) {
  const parentBPercent = 100 - parentAPercent;

  return (
    <div className={cn("w-full", compact ? "space-y-1" : "space-y-2")}>
      <div className="relative h-2 bg-gray-100 rounded-full overflow-hidden">
        <motion.div
          className="absolute left-0 top-0 h-full bg-[#E8A598] rounded-l-full"
          initial={false}
          animate={{ width: `${parentAPercent}%` }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        />
        <motion.div
          className="absolute right-0 top-0 h-full bg-[#8EB8D4] rounded-r-full"
          initial={false}
          animate={{ width: `${parentBPercent}%` }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        />
      </div>
      <div className="flex justify-between text-xs text-gray-600">
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#E8A598]" />
          {parentAName} {parentAPercent}%
        </span>
        <span className="flex items-center gap-1.5">
          {parentBName} {parentBPercent}%
          <span className="w-2 h-2 rounded-full bg-[#8EB8D4]" />
        </span>
      </div>
    </div>
  );
}

function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}