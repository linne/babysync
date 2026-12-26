export const TASK_TYPES = {
  // Feeding
  'breastfeed': { icon: '🤱', label: 'Breastfeed', color: '#E8A598', defaultDuration: 30 },
  'bottle-breastmilk': { icon: '🍼', label: 'Bottle (BM)', color: '#E8A598', defaultDuration: 20 },
  'bottle-formula': { icon: '🍼', label: 'Bottle (Formula)', color: '#E8A598', defaultDuration: 20 },
  'solids': { icon: '🥣', label: 'Solids', color: '#E9B872', defaultDuration: 30 },
  'snack': { icon: '🍌', label: 'Snack', color: '#E9B872', defaultDuration: 15 },
  'milk-popsicle': { icon: '🧊', label: 'Milk Popsicle', color: '#E8A598', defaultDuration: 15 },
  
  // Sleep
  'nap': { icon: '🌙', label: 'Nap', color: '#8EB8D4', defaultDuration: 90 },
  'bedtime': { icon: '🌟', label: 'Bedtime', color: '#8EB8D4', defaultDuration: 30 },
  'night-waking': { icon: '🌜', label: 'Night Waking', color: '#8EB8D4', defaultDuration: 30 },
  
  // Hygiene
  'diaper-pee': { icon: '💧', label: 'Diaper (Pee)', color: '#7CB587', defaultDuration: 5 },
  'diaper-poo': { icon: '💩', label: 'Diaper (Poo)', color: '#7CB587', defaultDuration: 10 },
  'diaper-both': { icon: '🧷', label: 'Diaper (Both)', color: '#7CB587', defaultDuration: 10 },
  'bath': { icon: '🛁', label: 'Bath', color: '#7CB587', defaultDuration: 20 },
  'skincare': { icon: '🧴', label: 'Skincare', color: '#7CB587', defaultDuration: 10 },
  
  // Health
  'medicine': { icon: '💊', label: 'Medicine', color: '#D98282', defaultDuration: 5 },
  'vitamin': { icon: '💧', label: 'Vitamin', color: '#D98282', defaultDuration: 5 },
  'doctor': { icon: '👨‍⚕️', label: 'Doctor', color: '#D98282', defaultDuration: 60 },
  
  // Development
  'tummy-time': { icon: '👶', label: 'Tummy Time', color: '#C9A0DC', defaultDuration: 15 },
  'sitting-time': { icon: '🪑', label: 'Sitting Time', color: '#C9A0DC', defaultDuration: 15 },
  'bottle-exercises': { icon: '🍼', label: 'Bottle Exercises', color: '#C9A0DC', defaultDuration: 10 },
  'play': { icon: '🎮', label: 'Play', color: '#C9A0DC', defaultDuration: 30 },
  'reading': { icon: '📚', label: 'Reading', color: '#C9A0DC', defaultDuration: 15 },
  'outdoor': { icon: '🌳', label: 'Outdoor', color: '#C9A0DC', defaultDuration: 45 },
  'music': { icon: '🎵', label: 'Music', color: '#C9A0DC', defaultDuration: 15 },
  
  // Practical
  'pump': { icon: '🥛', label: 'Pump', color: '#9BA4A8', defaultDuration: 20 },
  'prepare-pump': { icon: '🧴', label: 'Prepare Breast Pump', color: '#9BA4A8', defaultDuration: 5 },
  'bottle-wash': { icon: '🧼', label: 'Bottle Wash', color: '#9BA4A8', defaultDuration: 15 },
  'prepare-bottle': { icon: '🍼', label: 'Preparing Bottle', color: '#9BA4A8', defaultDuration: 10 },
  'baby-food-prep': { icon: '🥕', label: 'Baby Food Prep', color: '#9BA4A8', defaultDuration: 30 },
  'laundry': { icon: '👕', label: 'Laundry', color: '#9BA4A8', defaultDuration: 30 },
  'meal-prep': { icon: '🍳', label: 'Meal Prep', color: '#9BA4A8', defaultDuration: 30 },
  
  // Family
  'family-breakfast': { icon: '🍳', label: 'Family Breakfast', color: '#E9B872', defaultDuration: 30 },
  'family-lunch': { icon: '🥗', label: 'Family Lunch', color: '#E9B872', defaultDuration: 45 },
  'family-dinner': { icon: '🍽️', label: 'Family Dinner', color: '#E9B872', defaultDuration: 45 },
  'family-dinner-prep': { icon: '👨‍🍳', label: 'Dinner Prep', color: '#E9B872', defaultDuration: 45 },
  'family-dinner-cleanup': { icon: '🧹', label: 'Dinner Cleanup', color: '#E9B872', defaultDuration: 20 },
  'groceries': { icon: '🛒', label: 'Groceries', color: '#E9B872', defaultDuration: 60 },
  
  // Memory
  'photo': { icon: '📸', label: 'Photo', color: '#E8A87C', defaultDuration: 0 },

  // Other
  'custom': { icon: '📝', label: 'Custom', color: '#9BA4A8', defaultDuration: 30 },
};

export const TASK_CATEGORIES = {
  feeding: ['breastfeed', 'bottle-breastmilk', 'bottle-formula', 'solids', 'snack', 'milk-popsicle'],
  sleep: ['nap', 'bedtime', 'night-waking'],
  hygiene: ['diaper-pee', 'diaper-poo', 'diaper-both', 'bath', 'skincare'],
  health: ['medicine', 'vitamin', 'doctor'],
  development: ['tummy-time', 'sitting-time', 'bottle-exercises', 'play', 'reading', 'outdoor', 'music'],
  practical: ['pump', 'prepare-pump', 'bottle-wash', 'prepare-bottle', 'baby-food-prep', 'laundry', 'meal-prep'],
  family: ['family-breakfast', 'family-lunch', 'family-dinner', 'family-dinner-prep', 'family-dinner-cleanup', 'groceries'],
  memory: ['photo'],
  other: ['custom']
};

export const getTaskInfo = (taskType) => {
  return TASK_TYPES[taskType] || TASK_TYPES['custom'];
};

export const formatTime = (timeStr) => {
  if (!timeStr) return '';
  const [hours, minutes] = timeStr.split(':');
  const hour = parseInt(hours);
  return `${String(hour).padStart(2, '0')}:${minutes}`;
};

export const formatDuration = (minutes) => {
  if (minutes < 60) return `${minutes}m`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
};
