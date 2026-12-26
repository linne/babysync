import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Trash2, Camera, Loader2, Send, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { TASK_TYPES } from './TaskTypes';
import Avatar from './Avatar';
import TimeWheelPicker from './TimeWheelPicker';
import { useAuth } from '@/lib/AuthContext';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const ROLE_COLORS = {
  'mom': '#E8A598',
  'dad': '#8EB8D4',
  'parent': '#8FAE8B',
  'caregiver': '#9B8BB8',
  'nanny': '#F5B971',
  'grandparent': '#C4A484',
  'other': '#9CA3AF',
};

export default function TaskDetailSheet({ 
  task, 
  isOpen, 
  onClose, 
  onUpdate,
  onDelete,
  onReassign,
  readOnly = false,
  parentAName = 'Mom',
  parentBName = 'Dad',
  members = []
}) {
  const { user } = useAuth();
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const [editedTask, setEditedTask] = useState(task);
  const [showReassignOptions, setShowReassignOptions] = useState(false);
  const [reassignOption, setReassignOption] = useState('just-this');
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const fileInputRef = useRef(null);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [sendingComment, setSendingComment] = useState(false);
  const [loadingComments, setLoadingComments] = useState(false);

  const loadComments = async (taskId) => {
    setLoadingComments(true);
    try {
      const res = await fetch(`/api/tasks/${taskId}/comments`);
      if (res.ok) {
        const data = await res.json();
        setComments(data || []);
      }
    } catch {
      setComments([]);
    } finally {
      setLoadingComments(false);
    }
  };

  const handleSendComment = async () => {
    if (!newComment.trim() || !task?.id) return;
    setSendingComment(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: newComment.trim() }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message);
      }
      setNewComment('');
      loadComments(task.id);
    } catch (e) {
      console.error('Failed to send comment:', e);
    } finally {
      setSendingComment(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      await fetch(`/api/comments/${commentId}`, { method: 'DELETE' });
      loadComments(task.id);
    } catch (e) {
      console.error('Failed to delete comment:', e);
    }
  };

  const formatCommentTime = (dateStr) => {
    try {
      const d = new Date(dateStr);
      const now = new Date();
      const diffMs = now.getTime() - d.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      if (diffMins < 1) return 'just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      const diffHrs = Math.floor(diffMins / 60);
      if (diffHrs < 24) return `${diffHrs}h ago`;
      const diffDays = Math.floor(diffHrs / 24);
      if (diffDays < 7) return `${diffDays}d ago`;
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  };

  useEffect(() => {
    if (task) {
      setSaveError('');
      setReassignOption('just-this');
      setEditedTask(task);
      setShowReassignOptions(false);
    }
  }, [task]);

  useEffect(() => {
    if (isOpen && task?.id) {
      loadComments(task.id);
      setNewComment('');
    }
  }, [isOpen, task?.id]);

  useEffect(() => {
    const preview = editedTask?.photoPreview;
    return () => { if (preview) URL.revokeObjectURL(preview); };
  }, [editedTask?.photoPreview]);

  if (!task || !editedTask) return null;

  const taskInfo = TASK_TYPES[task.task_type] || TASK_TYPES['custom'];

  const handleAssigneeChange = (newAssignee) => {
    if (newAssignee !== editedTask.assignee) {
      setEditedTask({ ...editedTask, assignee: newAssignee });
      setShowReassignOptions(newAssignee !== task.assignee);
    }
  };

  const handleStatusChange = (status) => {
    const updates = { 
      status,
      completed_at: status === 'completed' ? new Date().toISOString() : null
    };
    setEditedTask(previous => ({ ...previous, ...updates }));
  };

  const handleSave = async () => {
    if (saving || readOnly) return;
    setSaving(true);
    setSaveError('');
    const changes = Object.fromEntries(
      ['start_time', 'duration', 'assignee', 'notes', 'status', 'completed_at', 'photo_url']
        .filter(key => editedTask[key] !== task[key])
        .map(key => [key, editedTask[key]])
    );
    try {
      if (showReassignOptions && changes.assignee) {
        await onReassign(task.id, { ...changes, expected_updated_at: task.updated_at }, reassignOption === 'rebalance');
      } else if (Object.keys(changes).length) {
        await onUpdate(task.id, { ...changes, expected_updated_at: task.updated_at });
      }
      onClose();
    } catch (error) {
      setSaveError(error.message || 'Unable to save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const urlRes = await fetch('/api/uploads/request-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: file.name,
          size: file.size,
          contentType: file.type || 'image/jpeg',
        }),
      });
      if (!urlRes.ok) throw new Error('Failed to get upload URL');
      const { uploadURL, objectPath } = await urlRes.json();
      const uploaded = await fetch(uploadURL, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': file.type || 'image/jpeg' },
      });
      if(!uploaded.ok)throw new Error('Photo upload failed.');
      setEditedTask(previous => ({ ...previous, photo_url: objectPath, photoPreview: URL.createObjectURL(file) }));
      setSaveError('');
    } catch (error) {
      setSaveError(error.message || 'Unable to upload a photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = () => {
    setEditedTask({ ...editedTask, photo_url: null, photoPreview: null });
  };

  const photoUrl = editedTask.photoPreview || editedTask.photo_url;

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/30 z-40"
              onClick={onClose}
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-800 rounded-t-3xl z-50 max-h-[90vh] overflow-auto"
            >
              <div className="p-4 pb-8">
                {/* Handle */}
                <div className="w-12 h-1 bg-gray-200 rounded-full mx-auto mb-4" />
                
                {/* Header */}
                <div className="text-center mb-6">
                  <span className="text-4xl mb-2 block">{taskInfo.icon}</span>
                  <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                    {editedTask.title || taskInfo.label}
                  </h2>
                </div>

                {readOnly && <p className="text-center mb-3">Guest access · view only</p>}
                <fieldset disabled={readOnly || saving} className={readOnly ? 'pointer-events-none' : ''}>
                {/* Time & Duration */}
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div>
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Time</label>
                    <TimeWheelPicker
                      value={editedTask.start_time || '08:00'}
                      onChange={(val) => setEditedTask({ ...editedTask, start_time: val })}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Duration</label>
                    <select
                      value={editedTask.duration || 30}
                      onChange={(e) => setEditedTask({ ...editedTask, duration: parseInt(e.target.value) })}
                      className="w-full h-10 px-3 rounded-md border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 dark:text-white"
                    >
                      <option value={5}>5 min</option>
                      <option value={15}>15 min</option>
                      <option value={30}>30 min</option>
                      <option value={45}>45 min</option>
                      <option value={60}>1 hour</option>
                      <option value={90}>1.5 hours</option>
                      <option value={120}>2 hours</option>
                    </select>
                  </div>
                </div>

                {/* Assignee */}
                <div className="mb-6">
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3 block">Assigned to</label>
                  <div className="flex justify-center gap-4 flex-wrap">
                    <div className="flex flex-col items-center gap-2">
                      <Avatar 
                        assignee="parent-a"
                        name={parentAName}
                        role="mom"
                        size="lg"
                        selected={editedTask.assignee === 'parent-a'}
                        onClick={() => handleAssigneeChange('parent-a')}
                      />
                      <span className="text-xs text-gray-600 dark:text-gray-400">{parentAName}</span>
                    </div>
                    <div className="flex flex-col items-center gap-2">
                      <Avatar 
                        assignee="parent-b"
                        name={parentBName}
                        role="dad"
                        size="lg"
                        selected={editedTask.assignee === 'parent-b'}
                        onClick={() => handleAssigneeChange('parent-b')}
                      />
                      <span className="text-xs text-gray-600 dark:text-gray-400">{parentBName}</span>
                    </div>
                    {members.filter(m => m.status === 'joined').map(member => (
                      <div key={member.id} className="flex flex-col items-center gap-2">
                        <Avatar 
                          assignee={member.id}
                          name={member.display_name || member.displayName}
                          role={member.role}
                          size="lg"
                          selected={editedTask.assignee === member.id}
                          onClick={() => handleAssigneeChange(member.id)}
                        />
                        <span className="text-xs text-gray-600 dark:text-gray-400">{member.display_name || member.displayName}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Reassign Options */}
                <AnimatePresence>
                  {showReassignOptions && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mb-6 p-4 bg-gray-50 dark:bg-gray-700 rounded-xl"
                    >
                      <RadioGroup value={reassignOption} onValueChange={setReassignOption}>
                        <div className="flex items-center space-x-2 mb-2">
                          <RadioGroupItem value="just-this" id="just-this" />
                          <Label htmlFor="just-this">Just this task</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="rebalance" id="rebalance" />
                          <Label htmlFor="rebalance">Rebalance rest of day</Label>
                        </div>
                      </RadioGroup>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Notes */}
                <div className="mb-6">
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Notes</label>
                  <Textarea
                    value={editedTask.notes || ''}
                    onChange={(e) => setEditedTask({ ...editedTask, notes: e.target.value })}
                    placeholder="Add notes..."
                    rows={2}
                  />
                </div>

                {/* Photo */}
                <div className="mb-6">
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 block">Photo</label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={handlePhotoUpload}
                  />
                  {photoUrl ? (
                    <div className="relative rounded-xl overflow-hidden">
                      <img
                        src={photoUrl.startsWith("http") ? photoUrl : `/objects${photoUrl}`}
                        alt="Task photo"
                        className="w-full h-48 object-cover rounded-xl"
                      />
                      <div className="absolute top-2 right-2 flex gap-1">
                        <button
                          onClick={() => fileInputRef.current?.click()}
                          className="p-1.5 bg-black/50 rounded-full text-white hover:bg-black/70"
                        >
                          <Camera className="w-4 h-4" />
                        </button>
                        <button
                          onClick={handleRemovePhoto}
                          className="p-1.5 bg-black/50 rounded-full text-white hover:bg-black/70"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingPhoto}
                      className="w-full flex items-center justify-center gap-2 py-4 border-2 border-dashed border-gray-200 dark:border-gray-600 rounded-xl text-gray-400 dark:text-gray-500 hover:border-[#8FAE8B] hover:text-[#8FAE8B] transition-colors"
                    >
                      {uploadingPhoto ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <Camera className="w-5 h-5" />
                      )}
                      <span className="text-sm font-medium">
                        {uploadingPhoto ? 'Uploading...' : 'Add photo'}
                      </span>
                    </button>
                  )}
                </div>

                {/* Comments */}
                <div className="mb-6">
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2">
                    <MessageCircle className="w-4 h-4" />
                    Comments {comments.length > 0 && <span className="text-xs bg-gray-100 dark:bg-gray-700 px-1.5 py-0.5 rounded-full">{comments.length}</span>}
                  </label>
                  
                  {loadingComments ? (
                    <div className="flex justify-center py-3">
                      <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
                    </div>
                  ) : comments.length > 0 ? (
                    <div className="space-y-2 mb-3">
                      {comments.map(c => {
                        const isOwn = c.author_id === user?.id || c.authorId === user?.id;
                        return (
                          <div
                            key={c.id}
                            className={`bg-gray-50 dark:bg-gray-700 rounded-xl p-3 border-l-[3px] ${isOwn ? 'border-l-[#8FAE8B]' : 'border-l-gray-300 dark:border-l-gray-500'}`}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                                  {c.author_name || c.authorName}
                                </span>
                                <span className="text-[10px] text-gray-400">
                                  {formatCommentTime(c.created_at || c.createdAt)}
                                </span>
                              </div>
                              {isOwn && (
                                <button
                                  onClick={() => handleDeleteComment(c.id)}
                                  className="text-gray-400 hover:text-red-400 transition-colors"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                            <p className="text-sm text-gray-800 dark:text-gray-200 leading-relaxed">{c.content}</p>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-gray-400 dark:text-gray-500 mb-2">No comments yet</p>
                  )}
                  
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSendComment();
                        }
                      }}
                      placeholder="Add a comment..."
                      className="flex-1 text-sm px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 dark:text-white focus:outline-none focus:border-[#8FAE8B]"
                    />
                    <button
                      onClick={handleSendComment}
                      disabled={sendingComment || !newComment.trim()}
                      className={`w-9 h-9 flex items-center justify-center rounded-full transition-colors ${
                        newComment.trim() ? 'bg-[#8FAE8B] text-white hover:bg-[#7A9A76]' : 'bg-gray-100 dark:bg-gray-600 text-gray-400'
                      }`}
                    >
                      {sendingComment ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Status Buttons */}
                <div className="mb-6">
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3 block">Status</label>
                  <div className="flex gap-2">
                    <Button
                      variant={editedTask.status === 'completed' ? 'default' : 'outline'}
                      className={editedTask.status === 'completed' ? 'bg-green-500 hover:bg-green-600' : ''}
                      onClick={() => handleStatusChange('completed')}
                    >
                      Done
                    </Button>
                    <Button
                      variant={editedTask.status === 'skipped' ? 'default' : 'outline'}
                      className={editedTask.status === 'skipped' ? 'bg-gray-500 hover:bg-gray-600' : ''}
                      onClick={() => handleStatusChange('skipped')}
                    >
                      Skip
                    </Button>
                    <Button
                      variant={editedTask.status === 'in-progress' ? 'default' : 'outline'}
                      className={editedTask.status === 'in-progress' ? 'bg-[#8FAE8B] hover:bg-[#7A9A76]' : ''}
                      onClick={() => handleStatusChange('in-progress')}
                    >
                      In Progress
                    </Button>
                  </div>
                </div>

                {saveError && <p role="alert" className="text-red-600 mb-3">{saveError}</p>}
                {!readOnly && <>
                {/* Save Button */}
                <Button 
                  disabled={saving || uploadingPhoto}
                  onClick={handleSave}
                  className="w-full bg-[#8FAE8B] hover:bg-[#7A9A76] text-white py-6 text-base font-medium rounded-xl mb-4"
                >
                  Save Changes
                </Button>

                {/* Delete */}
                <button
                  onClick={() => setShowDeleteDialog(true)}
                  className="w-full text-center text-red-500 hover:text-red-600 text-sm font-medium"
                >
                  Delete task
                </button>
                </>}
                </fieldset>
                {readOnly && <Button className="w-full" onClick={onClose}>Close</Button>}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Task</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this task? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-500 hover:bg-red-600"
              onClick={() => {
                onDelete(task.id);
                setShowDeleteDialog(false);
                onClose();
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}