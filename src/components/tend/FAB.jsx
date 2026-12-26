import React from 'react';
import { Plus } from 'lucide-react';
import { motion } from 'framer-motion';

export default function FAB({ onClick }) {
  return (
    <motion.button aria-label="Add task"
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className="fixed bottom-24 right-5 lg:bottom-8 lg:right-8 w-14 h-14 rounded-full bg-[#8FAE8B] text-white shadow-lg flex items-center justify-center z-20"
    >
      <Plus className="w-6 h-6" />
    </motion.button>
  );
}