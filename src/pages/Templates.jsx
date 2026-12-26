import { ALL_STAGE_TEMPLATES, convertTemplateToTasks } from '@/components/tend/StageTemplates';
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44, api } from '@/api/base44Client';
import { format, addDays } from 'date-fns';
import { Check, ChevronRight, Plus } from 'lucide-react';
import { motion } from 'framer-motion';

import TabBar from '@/components/tend/TabBar';
import { getTaskInfo } from '@/components/tend/TaskTypes';
import CreateTemplateDialog from '@/components/tend/CreateTemplateDialog';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

const SYSTEM_TEMPLATES = ALL_STAGE_TEMPLATES;

export default function TemplatesPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [showApplyDialog, setShowApplyDialog] = useState(false);
  const [showCreateDialog, setShowCreateDialog] = useState(false);

  // Fetch household
  const { data: households = [] } = useQuery({
    queryKey: ['households'],
    queryFn: () => base44.entities.Household.list()
  });
  const household = households[0];

  // Fetch custom templates
  const { data: customTemplates = [] } = useQuery({
    queryKey: ['templates', household?.id],
    enabled: !!household?.id,
    queryFn: () => base44.entities.Template.filter({ is_system: false, household_id: household.id })
  });

  // Create template mutation
  const createTemplate = useMutation({
    mutationFn: /** @param {Record<string,any>} data */ (data) => base44.entities.Template.create({
      ...data,
      household_id: household?.id
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['templates'] });
      toast({ title: 'Template created!' });
      setShowCreateDialog(false);
    }
  });

  // Apply template mutation
  const applyTemplate = useMutation({
    mutationFn: /** @param {{template:{tasks:any[]},date:Date}} params */ async ({ template, date }) => {
      const dateStr = format(date, 'yyyy-MM-dd');
      
      if(!household)throw new Error('No household available.');
      return api.tasks.applyTemplate(convertTemplateToTasks(template,dateStr,household.id));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      toast({
        title: "Template applied!",
        description: "Tasks have been added to your schedule."
      });
      setShowApplyDialog(false);
      setSelectedTemplate(null);
    }
  });

  const handleApply = (applyToday) => {
    if (selectedTemplate) {
      applyTemplate.mutate({ 
        template: selectedTemplate, 
        date: applyToday ? new Date() : addDays(new Date(), 1)
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF8F0] pb-20">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-[#FFF8F0]/95 backdrop-blur-sm border-b border-gray-100">
        <div className="max-w-lg mx-auto px-4 py-4">
          <h1 className="text-xl font-semibold text-gray-900">Templates</h1>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-4 space-y-6">
        {/* Active Template */}
        {household?.active_template_id && (
          <section>
            <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-3">Active Template</h2>
            <div className="bg-white rounded-xl p-4 shadow-sm border-2 border-[#8FAE8B]">
              <div className="flex items-center gap-3">
                <span className="text-3xl">📋</span>
                <div className="flex-1">
                  <h3 className="font-medium text-gray-900">3-4 Months</h3>
                  <p className="text-sm text-gray-500">12 tasks • Feed every 3hrs</p>
                </div>
                <Check className="w-5 h-5 text-[#8FAE8B]" />
              </div>
            </div>
          </section>
        )}

        {/* Age-Based Templates */}
        <section>
          <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-3">Age-Based</h2>
          <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4">
            {SYSTEM_TEMPLATES.filter(t => t.category === 'age-based').map((template, index) => (
              <motion.button
                key={template.id}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                onClick={() => {
                  setSelectedTemplate(template);
                  setShowApplyDialog(true);
                }}
                className="flex-shrink-0 w-32 bg-white rounded-xl p-4 shadow-sm text-center hover:shadow-md transition-all"
              >
                <span className="text-3xl block mb-2">{template.icon}</span>
                <h3 className="font-medium text-gray-900 text-sm">{template.name.split('(')[0]}</h3>
                <p className="text-xs text-gray-500 mt-1">{template.age_range}</p>
              </motion.button>
            ))}
          </div>
        </section>

        {/* Template Preview in Dialog */}
        {selectedTemplate && (
          <Dialog open={showApplyDialog} onOpenChange={setShowApplyDialog}>
            <DialogContent className="max-w-md max-h-[85vh] overflow-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <span className="text-2xl">{selectedTemplate.icon}</span>
                  {selectedTemplate.name}
                </DialogTitle>
                <DialogDescription>{selectedTemplate.description}</DialogDescription>
              </DialogHeader>

              <div className="py-4">
                <h4 className="font-medium text-sm text-gray-500 uppercase tracking-wide mb-3">Schedule Preview</h4>
                <div className="space-y-2 max-h-60 overflow-auto">
                  {selectedTemplate.tasks.map((task, i) => (
                    <div key={i} className="flex items-center gap-3 text-sm">
                      <span className="text-gray-400 w-16">{task.start_time}</span>
                      <span>{getTaskInfo(task.task_type).icon}</span>
                      <span className="text-gray-700">{task.title}</span>
                    </div>
                  ))}
                </div>
              </div>

              <DialogFooter className="flex-col gap-2 sm:flex-col">
                <Button 
                  onClick={() => handleApply(true)}
                  className="w-full bg-[#8FAE8B] hover:bg-[#7A9A76]"
                  disabled={applyTemplate.isPending}
                >
                  {applyTemplate.isPending ? 'Applying...' : 'Apply to Today'}
                </Button>
                <Button 
                  variant="outline"
                  onClick={() => handleApply(false)}
                  className="w-full"
                  disabled={applyTemplate.isPending}
                >
                  Apply to Tomorrow
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}

        {/* Custom Templates */}
        <section>
          <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-3">My Templates</h2>
          
          {customTemplates.map((template) => (
            <button
              key={template.id}
              onClick={() => {
                setSelectedTemplate(template);
                setShowApplyDialog(true);
              }}
              className="w-full bg-white rounded-xl p-4 shadow-sm flex items-center gap-3 hover:shadow-md transition-all mb-3"
            >
              <span className="text-2xl">📋</span>
              <div className="flex-1 text-left">
                <h3 className="font-medium text-gray-900">{template.name}</h3>
                <p className="text-sm text-gray-500">{template.tasks?.length || 0} tasks</p>
              </div>
              <ChevronRight className="w-5 h-5 text-gray-400" />
            </button>
          ))}

          <button 
            onClick={() => setShowCreateDialog(true)}
            className="w-full bg-white rounded-xl p-4 shadow-sm flex items-center gap-3 hover:shadow-md transition-all"
          >
            <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center">
              <Plus className="w-5 h-5 text-gray-400" />
            </div>
            <span className="text-gray-600 font-medium">Create New Template</span>
          </button>
        </section>
      </main>

      {/* Create Template Dialog */}
      <CreateTemplateDialog
        isOpen={showCreateDialog}
        onClose={() => setShowCreateDialog(false)}
        onSave={(data) => createTemplate.mutate(data)}
      />

      <TabBar />
    </div>
  );
}