import React from 'react';
import { cn } from '@/lib/utils';

const sizeClasses = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
  xl: 'w-16 h-16 text-lg'
};

const ROLE_COLORS = {
  'mom': '#E8A598',
  'dad': '#8EB8D4',
  'parent': '#8FAE8B',
  'caregiver': '#9B8BB8',
  'nanny': '#F5B971',
  'grandparent': '#C4A484',
  'other': '#9CA3AF',
  'parent-a': '#E8A598',
  'parent-b': '#8EB8D4',
};

export default function Avatar({ name, assignee, role = undefined, size = 'md', selected = false, onClick = undefined, imageUrl = undefined }) {
  const initial = name ? name[0].toUpperCase() : assignee === 'parent-a' ? 'A' : assignee === 'parent-b' ? 'B' : 'N';
  
  const color = role ? ROLE_COLORS[role] : ROLE_COLORS[assignee] || '#9CA3AF';
  
  return (
    <button
      aria-label={onClick ? 'Assign to ' + (name || assignee) : undefined}
      aria-pressed={onClick ? selected : undefined}
      onClick={onClick}
      className={cn(
        'rounded-full font-semibold text-white flex items-center justify-center transition-all overflow-hidden',
        sizeClasses[size],
        selected && 'ring-4 ring-[#8FAE8B] ring-offset-2',
        onClick && 'hover:opacity-80 active:scale-95'
      )}
      style={{ backgroundColor: imageUrl ? 'transparent' : color }}
    >
      {imageUrl ? (
        <img 
          src={imageUrl} 
          alt={name || 'Avatar'} 
          className="w-full h-full object-cover"
        />
      ) : (
        initial
      )}
    </button>
  );
}