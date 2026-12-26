import React, { useState, useRef, useEffect, useCallback } from 'react';

function WheelColumn({ items, selectedIndex, onSelect, itemHeight = 40, visibleItems = 5 }) {
  const containerRef = useRef(null);
  const scrollingRef = useRef(false);
  const timeoutRef = useRef(null);

  const totalHeight = itemHeight * visibleItems;
  const paddingItems = Math.floor(visibleItems / 2);

  useEffect(() => {
    if (containerRef.current && !scrollingRef.current) {
      containerRef.current.scrollTop = selectedIndex * itemHeight;
    }
  }, [selectedIndex, itemHeight]);

  const handleScroll = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    scrollingRef.current = true;

    timeoutRef.current = setTimeout(() => {
      if (containerRef.current) {
        const scrollTop = containerRef.current.scrollTop;
        const index = Math.round(scrollTop / itemHeight);
        const clampedIndex = Math.max(0, Math.min(index, items.length - 1));
        containerRef.current.scrollTo({ top: clampedIndex * itemHeight, behavior: 'smooth' });
        onSelect(clampedIndex);
        setTimeout(() => { scrollingRef.current = false; }, 100);
      }
    }, 80);
  }, [items.length, itemHeight, onSelect]);

  return (
    <div className="relative" style={{ height: totalHeight }}>
      <div
        className="absolute left-0 right-0 pointer-events-none z-10 border-y border-gray-300 dark:border-gray-500"
        style={{
          top: paddingItems * itemHeight,
          height: itemHeight,
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none z-10"
        style={{
          background: 'linear-gradient(to bottom, rgba(255,248,240,0.9) 0%, transparent 35%, transparent 65%, rgba(255,248,240,0.9) 100%)',
        }}
      />
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="overflow-y-scroll scrollbar-hide"
        style={{
          height: totalHeight,
          scrollSnapType: 'y mandatory',
          WebkitOverflowScrolling: 'touch',
        }}
      >
        <div style={{ height: paddingItems * itemHeight }} />
        {items.map((item, i) => (
          <div
            key={i}
            onClick={() => {
              onSelect(i);
              containerRef.current?.scrollTo({ top: i * itemHeight, behavior: 'smooth' });
            }}
            className="flex items-center justify-center cursor-pointer select-none transition-all"
            style={{
              height: itemHeight,
              scrollSnapAlign: 'start',
              fontSize: i === selectedIndex ? 20 : 16,
              fontWeight: i === selectedIndex ? '600' : '400',
              color: i === selectedIndex ? '#1a1a1a' : '#9ca3af',
              opacity: Math.abs(i - selectedIndex) > 2 ? 0.3 : 1,
            }}
          >
            {item}
          </div>
        ))}
        <div style={{ height: paddingItems * itemHeight }} />
      </div>
    </div>
  );
}

export default function TimeWheelPicker({ value, onChange, className = '' }) {
  const [isOpen, setIsOpen] = useState(false);
  const pickerRef = useRef(null);

  const [hours, minutes] = (value || '08:00').split(':').map(Number);
  const isPM = hours >= 12;
  const display12Hour = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;

  const hourItems = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
  const minuteItems = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));
  const periodItems = ['AM', 'PM'];

  const hourIndex = display12Hour - 1;
  const minuteIndex = Math.min(Math.round(minutes / 5), 11);
  const periodIndex = isPM ? 1 : 0;

  useEffect(() => {
    function handleClickOutside(event) {
      if (pickerRef.current && !pickerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    if (isOpen) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleChange = (newHourIndex, newMinuteIndex, newPeriodIndex) => {
    let h = (newHourIndex + 1);
    if (newPeriodIndex === 1 && h !== 12) h += 12;
    if (newPeriodIndex === 0 && h === 12) h = 0;
    const m = newMinuteIndex * 5;
    const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    onChange(timeStr);
  };

  const formatDisplay = () => {
    const h = display12Hour;
    const m = String(minutes).padStart(2, '0');
    const period = isPM ? 'PM' : 'AM';
    return `${h}:${m} ${period}`;
  };

  return (
    <div className={`relative ${className}`} ref={pickerRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full h-10 px-3 rounded-md border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 text-left text-sm font-medium text-gray-900 dark:text-white flex items-center justify-between hover:border-gray-300 transition-colors"
      >
        <span>{formatDisplay()}</span>
        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute z-50 mt-1 bg-white dark:bg-gray-800 rounded-xl shadow-xl border border-gray-200 dark:border-gray-600 p-3 w-[240px]"
          style={{ left: '50%', transform: 'translateX(-50%)' }}
        >
          <div className="flex items-center gap-1">
            <div className="flex-1">
              <WheelColumn
                items={hourItems}
                selectedIndex={hourIndex}
                onSelect={(i) => handleChange(i, minuteIndex, periodIndex)}
              />
            </div>
            <div className="text-xl font-bold text-gray-400 self-center">:</div>
            <div className="flex-1">
              <WheelColumn
                items={minuteItems}
                selectedIndex={minuteIndex}
                onSelect={(i) => handleChange(hourIndex, i, periodIndex)}
              />
            </div>
            <div className="flex-1">
              <WheelColumn
                items={periodItems}
                selectedIndex={periodIndex}
                onSelect={(i) => handleChange(hourIndex, minuteIndex, i)}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="w-full mt-2 py-1.5 text-sm font-medium text-white bg-[#7C9A6B] rounded-lg hover:bg-[#6B8A5A] transition-colors"
          >
            Done
          </button>
        </div>
      )}
    </div>
  );
}
