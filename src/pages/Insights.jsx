import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { ChevronLeft, ChevronRight, Lightbulb, Calendar, Moon, Utensils, AlertCircle, ListTodo, Heart, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';

import TabBar from '@/components/tend/TabBar';
import { weekReport, calculateWeekNumber, formatAgeLabel } from '@/components/tend/weeklyInsights';
import { Skeleton } from '@/components/ui/skeleton';

export default function InsightsPage() {
  // Fetch household to get baby's birthdate
  const { data: households = [], isLoading } = useQuery({
    queryKey: ['households'],
    queryFn: () => base44.entities.Household.list()
  });
  const household = households[0];
  const babyBirthDate = household?.baby_birth_date || household?.babyBirthDate;

  // Calculate current week or default to week 1
  const currentWeekNumber = babyBirthDate 
    ? calculateWeekNumber(babyBirthDate)
    : 1;

  const [selectedWeek, setSelectedWeek] = useState(currentWeekNumber);
  
  // Update selectedWeek when currentWeekNumber changes
  React.useEffect(() => {
    setSelectedWeek(currentWeekNumber);
  }, [currentWeekNumber]);
  
  const {data:entries=[], isError:reportError}=useQuery({
    queryKey:["tasks","report",household?.id],
    queryFn:()=>base44.entities.Task.filter({household_id:household.id}),
    enabled:!!household?.id
  });
  const insight=weekReport(entries,babyBirthDate,selectedWeek);
  if(reportError) insight.activity="Could not load this week's activity. Try again when you are connected.";

  const handlePrevWeek = () => {
    if (selectedWeek > 1) setSelectedWeek(selectedWeek - 1);
  };

  const handleNextWeek = () => {
    if (selectedWeek < 52) setSelectedWeek(selectedWeek + 1);
  };

  const jumpToCurrentWeek = () => {
    setSelectedWeek(currentWeekNumber);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#FFF8F0] pb-20">
        <header className="sticky top-0 z-10 bg-[#FFF8F0]/95 backdrop-blur-sm border-b border-gray-100">
          <div className="max-w-lg mx-auto px-4 py-4">
            <Skeleton className="h-6 w-32" />
          </div>
        </header>
        <main className="max-w-lg mx-auto px-4 py-6 space-y-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-48 w-full" />
        </main>
        <TabBar />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFF8F0] pb-20">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-[#FFF8F0]/95 backdrop-blur-sm border-b border-gray-100">
        <div className="max-w-lg mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
              <Lightbulb className="w-5 h-5 text-[#8FAE8B]" />
              Insights
            </h1>
            {selectedWeek !== currentWeekNumber && (
              <button
                onClick={jumpToCurrentWeek}
                className="text-sm text-[#8FAE8B] font-medium hover:underline"
              >
                This Week
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-6 space-y-6">
        {/* Baby Profile & Week Navigation */}
        <div className="bg-white rounded-xl p-4 shadow-sm">
          <div className="flex items-center gap-4 mb-4 pb-4 border-b border-gray-100">
            <div className="w-16 h-16 rounded-full overflow-hidden bg-[#8FAE8B]/10 flex items-center justify-center flex-shrink-0">
              {(household?.baby_photo_url || household?.babyPhotoUrl) ? (
                <img 
                  src={household.baby_photo_url || household.babyPhotoUrl} 
                  alt={household?.baby_name || household?.babyName || 'Baby'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-2xl">👶</span>
              )}
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-semibold text-gray-900">
                {household?.baby_name || household?.babyName || 'Baby'}
              </h2>
              <p className="text-sm text-gray-500">
                {formatAgeLabel(babyBirthDate)}
              </p>
            </div>
          </div>
          
          <div className="flex items-center justify-between mb-3">
            <button
              onClick={handlePrevWeek}
              disabled={selectedWeek === 1}
              className="p-2 hover:bg-gray-100 rounded-full transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-5 h-5 text-gray-600" />
            </button>
            
            <div className="text-center flex-1">
              <h2 className="text-2xl font-bold text-gray-900">{insight.weekTitle}</h2>
              <p className="text-sm text-gray-500 mt-1">{insight.ageLabel}</p>
              {selectedWeek === currentWeekNumber && (
                <span className="inline-block mt-1 px-2 py-1 bg-[#8FAE8B]/10 text-[#8FAE8B] text-xs font-medium rounded-full">
                  Current Week
                </span>
              )}
            </div>

            <button
              onClick={handleNextWeek}
              disabled={selectedWeek === 52}
              className="p-2 hover:bg-gray-100 rounded-full transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-5 h-5 text-gray-600" />
            </button>
          </div>

          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Calendar className="w-4 h-4" />
            <span>Week {selectedWeek} of 52</span>
          </div>
        </div>

        {/* Insights Content */}
        <motion.div
          key={selectedWeek}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="space-y-4"
        >
          {/* Activity summary */}
          <div className="bg-white rounded-xl p-5 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-[#C9A0DC]/10 flex items-center justify-center flex-shrink-0">
                <span className="text-xl">👶</span>
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-gray-900 mb-2">Activity summary</h3>
                <p className="text-gray-700 text-sm leading-relaxed">{insight.activity}</p>
              </div>
            </div>
          </div>

          {/* Sleep log */}
          <div className="bg-white rounded-xl p-5 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-[#8EB8D4]/10 flex items-center justify-center flex-shrink-0">
                <Moon className="w-5 h-5 text-[#8EB8D4]" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-gray-900 mb-2">Sleep log</h3>
                <p className="text-gray-700 text-sm leading-relaxed">{insight.sleep}</p>
              </div>
            </div>
          </div>

          {/* Feeding log */}
          <div className="bg-white rounded-xl p-5 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-[#E8A598]/10 flex items-center justify-center flex-shrink-0">
                <Utensils className="w-5 h-5 text-[#E8A598]" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-gray-900 mb-2">Feeding log</h3>
                <p className="text-gray-700 text-sm leading-relaxed">{insight.feeding}</p>
              </div>
            </div>
          </div>

          {/* About the counts (optional) */}
          {insight.coverage && (
            <div className="bg-white rounded-xl p-5 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-[#E9B872]/10 flex items-center justify-center flex-shrink-0">
                  <AlertCircle className="w-5 h-5 text-[#E9B872]" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-gray-900 mb-2">About the counts</h3>
                  <p className="text-gray-700 text-sm leading-relaxed">{insight.coverage}</p>
                </div>
              </div>
            </div>
          )}

          {/* Shared workload (optional) */}
          {insight.coordination && (
            <div className="bg-white rounded-xl p-5 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-[#8FAE8B]/10 flex items-center justify-center flex-shrink-0">
                  <ListTodo className="w-5 h-5 text-[#8FAE8B]" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-gray-900 mb-2">Shared workload</h3>
                  <p className="text-gray-700 text-sm leading-relaxed">{insight.coordination}</p>
                </div>
              </div>
            </div>
          )}

          {/* This week’s question */}
          <div className="bg-gradient-to-br from-[#8FAE8B]/10 to-[#E8A598]/10 rounded-xl p-5 shadow-sm border-2 border-[#8FAE8B]/20">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center flex-shrink-0">
                <Heart className="w-5 h-5 text-[#E8A598]" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-gray-900 mb-2">This week’s question</h3>
                <p className="text-gray-700 text-sm leading-relaxed font-medium">{insight.reflection}</p>
              </div>
            </div>
          </div>

          {/* Looking ahead */}
          <div className="bg-white rounded-xl p-5 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-[#C9A0DC]/10 flex items-center justify-center flex-shrink-0">
                <ArrowRight className="w-5 h-5 text-[#C9A0DC]" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-gray-900 mb-2">Looking ahead</h3>
                <p className="text-gray-700 text-sm leading-relaxed">{insight.next}</p>
              </div>
            </div>
          </div>
        </motion.div>
      </main>

      <TabBar />
    </div>
  );
}