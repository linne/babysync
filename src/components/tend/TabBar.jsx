import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Calendar, ClipboardList, Settings, Lightbulb } from 'lucide-react';
import { createPageUrl } from '@/utils';
import { cn } from '@/lib/utils';
import NotificationBell from './NotificationBell';

const tabs = [
  { id: 'today', label: 'Today', icon: Home, page: 'Today' },
  { id: 'log', label: 'Log', icon: ClipboardList, page: 'Log' },
  { id: 'week', label: 'Week', icon: Calendar, page: 'Week' },
  { id: 'insights', label: 'Insights', icon: Lightbulb, page: 'Insights' },
  { id: 'settings', label: 'Settings', icon: Settings, page: 'Settings' },
];

export default function TabBar() {
  const location = useLocation();
  
  const isActive = (page) => {
    const path = location.pathname.toLowerCase();
    if (page === 'Today' && (path === '/' || path === '/today')) return true;
    return path.includes(page.toLowerCase());
  };

  return (
    <>
      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 z-30 pb-safe lg:hidden">
        <div className="flex items-center justify-around h-16 max-w-lg mx-auto overflow-x-auto">
          {tabs.map(tab => {
            const Icon = tab.icon;
            const active = isActive(tab.page);
            return (
              <Link
                key={tab.id}
                to={createPageUrl(tab.page)}
                className={cn(
                  "flex flex-col items-center justify-center flex-1 h-full transition-colors",
                  active ? "text-[#8FAE8B]" : "text-gray-400"
                )}
              >
                <Icon className={cn("w-5 h-5 mb-1", active && "stroke-[2.5]")} />
                <span className="text-xs font-medium">{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Desktop Sidebar Navigation */}
      <nav className="hidden lg:flex fixed left-0 top-0 bottom-0 w-64 bg-white border-r border-gray-100 z-30 flex-col p-4">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-2xl font-bold text-[#8FAE8B]">Tend</h1>
          <NotificationBell />
        </div>
        <div className="flex-1 space-y-2">
          {tabs.map(tab => {
            const Icon = tab.icon;
            const active = isActive(tab.page);
            return (
              <Link
                key={tab.id}
                to={createPageUrl(tab.page)}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-lg transition-all",
                  active 
                    ? "bg-[#8FAE8B] text-white" 
                    : "text-gray-600 hover:bg-gray-50"
                )}
              >
                <Icon className={cn("w-5 h-5", active && "stroke-[2.5]")} />
                <span className="font-medium">{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Mobile Top Notification Bell */}
      <div className="fixed top-2 right-3 z-40 lg:hidden">
        <NotificationBell />
      </div>
    </>
  );
}
