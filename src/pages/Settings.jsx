import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44, api } from '@/api/base44Client';
import { format, differenceInMonths } from 'date-fns';
import { ChevronRight, Baby, Users, Calendar, Moon, Bell, LogOut, UserPlus, Mail, Upload, Copy, Check, Trash2, Edit2 } from 'lucide-react';

import TabBar from '@/components/tend/TabBar';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { useTheme } from '@/contexts/ThemeContext';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const ROLE_OPTIONS = [
  { value: 'mom', label: 'Mom', color: '#E8A598' },
  { value: 'dad', label: 'Dad', color: '#8EB8D4' },
  { value: 'parent', label: 'Parent', color: '#8FAE8B' },
  { value: 'caregiver', label: 'Caregiver', color: '#9B8BB8' },
  { value: 'nanny', label: 'Nanny', color: '#F5B971' },
  { value: 'grandparent', label: 'Grandparent', color: '#C4A484' },
  { value: 'other', label: 'Other', color: '#9CA3AF' },
];

const STATUS_BADGES = {
  joined: { label: 'Active', color: '#22C55E' },
  pending: { label: 'Invited', color: '#F59E0B' },
  owner: { label: 'Owner', color: '#8FAE8B' },
};

const PERMISSION_OPTIONS = [
  { value: 'admin', label: 'Can manage' },
  { value: 'user', label: 'Can edit' },
  { value: 'guest', label: 'View only' },
];

const PERMISSION_LABELS = {
  admin: 'Can manage',
  user: 'Can edit',
  guest: 'View only',
};

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { darkMode, toggleDarkMode } = useTheme();
  const [editingBaby, setEditingBaby] = useState(false);
  const [editingHousehold, setEditingHousehold] = useState(false);
  const [babyName, setBabyName] = useState('');
  const [babyBirthDate, setBabyBirthDate] = useState('');
  const [parentAName, setParentAName] = useState('');
  const [parentBName, setParentBName] = useState('');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState('caregiver');
  const [invitePermission, setInvitePermission] = useState('user');
  const [isInviting, setIsInviting] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingProfilePic, setUploadingProfilePic] = useState(false);
  const [copiedFeed, setCopiedFeed] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [showInviteInfo, setShowInviteInfo] = useState(false);
  const [lastInvitedEmail, setLastInvitedEmail] = useState('');
  const [calendarToken, setCalendarToken] = useState('');
  const [isRegeneratingToken, setIsRegeneratingToken] = useState(false);

  // Fetch household
  const { data: households = [], isLoading } = useQuery({
    queryKey: ['households'],
    queryFn: () => base44.entities.Household.list()
  });
  const household = households[0];
  const canManage = ['owner','admin'].includes(household?.permission);

  // Fetch user
  const { data: user } = useQuery({
    queryKey: ['user'],
    queryFn: () => base44.auth.me()
  });

  // Fetch household members
  const { data: members = [] } = useQuery({
    queryKey: ['household-members', household?.id],
    enabled: !!household?.id,
    queryFn: () => base44.entities.HouseholdMember.list(household.id)
  });

  // Add member mutation
  const addMember = useMutation({
    mutationFn: /** @param {Record<string,any>} data */ (data) => base44.entities.HouseholdMember.create(data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['household-members'] });
      toast({
        title: 'Invitation sent!',
        description: `${variables.displayName} can now join using the link in their email.`,
        duration: 8000,
      });
      setAddMemberOpen(false);
      setShowInviteInfo(true);
      setLastInvitedEmail(variables.email);
      setInviteEmail('');
      setInviteName('');
      setInviteRole('caregiver');
    },
    onError: (error) => {
      toast({ title: 'Failed to add member', description: error.message, variant: 'destructive' });
    }
  });

  // Update member mutation
  const updateMember = useMutation({
    mutationFn: /** @param {{id:string} & Record<string,any>} params */ ({ id, ...data }) => base44.entities.HouseholdMember.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['household-members'] });
      toast({ title: 'Member updated!' });
      setEditingMember(null);
    }
  });

  // Delete member mutation
  const deleteMember = useMutation({
    mutationFn: /** @param {string} id */ (id) => base44.entities.HouseholdMember.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['household-members'] });
      toast({ title: 'Member removed' });
    }
  });

  // Update values when household loads
  useEffect(() => {
    if (household) {
      setBabyName(household.babyName || household.baby_name || '');
      setBabyBirthDate(household.babyBirthDate || household.baby_birth_date || '');
      setParentAName(household.parentAName || household.parent_a_name || 'Mom');
      setParentBName(household.parentBName || household.parent_b_name || 'Dad');
    }
  }, [household]);

  // Update notification preference when user loads
  useEffect(() => {
    if (user) {
      setNotificationsEnabled(user.receives_notifications !== false);
    }
  }, [user]);

  // Fetch calendar token on mount
  useEffect(() => {
    let active=true;
    setCalendarToken('');
    if(household?.id) api.calendar.getToken(household.id)
      .then(result => {if(active)setCalendarToken(result.token);})
      .catch(() => { if(active)setCalendarToken(''); });
    return ()=>{active=false;};
  }, [household?.id]);

  // Handle regenerate calendar token
  const handleRegenerateToken = async () => {
    setIsRegeneratingToken(true);
    try {
      const result = await api.calendar.regenerateToken(household.id);
      setCalendarToken(result.token);
      toast({ title: 'New calendar link generated!', description: 'Update the URL in Google Calendar with the new link.' });
    } catch (error) {
      toast({ title: 'Failed to generate new link', variant: 'destructive' });
    }
    setIsRegeneratingToken(false);
  };

  // Update household mutation
  const updateHousehold = useMutation({
    mutationFn: /** @param {Record<string,any>} data */ (data) => {
      if (!household?.id) {
        return Promise.reject(new Error('No household found'));
      }

      return base44.entities.Household.update(household.id, data);
    },
    onSuccess: (result) => {
      console.log('Household updated:', result);
      queryClient.invalidateQueries({ queryKey: ['households'] });
      toast({ title: 'Settings saved!' });
      setEditingBaby(false);
      setEditingHousehold(false);
    },
    onError: (error) => {
      console.error('Failed to update household:', error);
      toast({ title: 'Failed to save settings', description: error.message, variant: 'destructive' });
    }
  });

  // Create household if none exists
  const createHousehold = useMutation({
    mutationFn: /** @param {Record<string,any>} data */ (data) => base44.entities.Household.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['households'] });
      toast({ title: 'Household created!' });
      setEditingBaby(false);
    }
  });

  const handleSaveBaby = () => {
    if (household) {
      updateHousehold.mutate({ baby_name: babyName, baby_birth_date: babyBirthDate });
    } else {
      createHousehold.mutate({
        name: `${babyName}'s Family`,
        baby_name: babyName,
        baby_birth_date: babyBirthDate,
        parent_a_name: 'Mom',
        parent_b_name: 'Dad'
      });
    }
  };

  const handleSaveHousehold = () => {
    updateHousehold.mutate({ parent_a_name: parentAName, parent_b_name: parentBName });
  };

  const getBabyAge = () => {
    const birthDate = household?.babyBirthDate || household?.baby_birth_date;
    if (!birthDate) return null;
    const months = differenceInMonths(new Date(), new Date(birthDate+'T00:00:00'));
    if (months < 1) return 'Newborn';
    if (months === 1) return '1 month';
    return `${months} months`;
  };

  const handleToggleNotifications = async (checked) => {
    setNotificationsEnabled(checked);
    try {
      await base44.auth.updateMe({ receives_notifications: checked });
      queryClient.invalidateQueries({queryKey:['user']});
    } catch {
      setNotificationsEnabled(!checked);
      toast({title:'Could not save notification preferences',variant:'destructive'});
      return;
    }
    toast({ title: checked ? 'Notifications enabled' : 'Notifications disabled' });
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
      
      const uploadRes = await fetch(uploadURL, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': file.type || 'image/jpeg' },
      });
      if (!uploadRes.ok) throw new Error('Failed to upload file');
      
      await updateHousehold.mutateAsync({ baby_photo_url: objectPath });
      toast({ title: 'Photo uploaded!' });
    } catch (error) {
      console.error('Upload error:', error);
      toast({ title: 'Failed to upload photo', variant: 'destructive' });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleLogout = async () => {
    try {await base44.auth.logout();} catch {toast({title:'Could not log out. Try again.',variant:'destructive'});}
  };

  const handleCopyFeedUrl = async () => {
    if (!calendarToken) return;
    const feedUrl = `${window.location.origin}/api/calendar/feed/${calendarToken}`;
    try {
      await navigator.clipboard.writeText(feedUrl);
      setCopiedFeed(true);
      toast({ title: 'Calendar URL copied!' });
      setTimeout(() => setCopiedFeed(false), 2000);
    } catch (error) {
      toast({ title: 'Failed to copy', variant: 'destructive' });
    }
  };

  const handleProfilePicUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setUploadingProfilePic(true);
    try {
      const urlRes = await fetch('/api/uploads/request-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: file.name, purpose:'profile',
          size: file.size,
          contentType: file.type || 'image/jpeg',
        }),
      });
      if (!urlRes.ok) throw new Error('Failed to get upload URL');
      const { uploadURL, objectPath } = await urlRes.json();
      
      const uploadRes = await fetch(uploadURL, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': file.type || 'image/jpeg' },
      });
      if (!uploadRes.ok) throw new Error('Failed to upload file');
      
      const saved=await fetch('/api/auth/update-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile_picture_url: objectPath }),
      });
      if(!saved.ok)throw new Error('Profile photo could not be saved.');
      queryClient.invalidateQueries({ queryKey: ['user'] });
      toast({ title: 'Profile picture updated!' });
    } catch (error) {
      console.error('Upload error:', error);
      toast({ title: 'Failed to upload', variant: 'destructive' });
    } finally {
      setUploadingProfilePic(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF8F0] pb-20">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-[#FFF8F0]/95 backdrop-blur-sm border-b border-gray-100">
        <div className="max-w-lg mx-auto px-4 py-4">
          <h1 className="text-xl font-semibold text-gray-900">Settings</h1>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-4 space-y-6">
        {households.length > 1 && <label className="block font-semibold">Active household
          <select value={household?.id} className="w-full p-3 mt-2 bg-white rounded-xl" onChange={async e=>{
            try {await api.households.select(e.target.value);window.location.reload();}
            catch {toast({title:'Could not switch household',variant:'destructive'});}
          }}>
            {households.map(h=><option key={h.id} value={h.id}>{h.baby_name || h.name} ({h.permission})</option>)}
          </select>
        </label>}
        {/* Baby Section */}
        <section>
          <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-3">Baby</h2>
          <button
            disabled={!!household && !canManage} onClick={() => setEditingBaby(true)}
            className="w-full bg-white rounded-xl p-4 shadow-sm flex items-center gap-4 hover:shadow-md transition-all"
          >
            {(household?.babyPhotoUrl || household?.baby_photo_url) ? (
              <img
                src={household.babyPhotoUrl || household.baby_photo_url}
                alt={household.babyName || household.baby_name}
                className="w-12 h-12 rounded-full object-cover"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-[#F5CEC7] flex items-center justify-center">
                <Baby className="w-6 h-6 text-[#8B5A4A]" />
              </div>
            )}
            <div className="flex-1 text-left">
              <h3 className="font-medium text-gray-900">
                {household?.babyName || household?.baby_name || 'Add baby'}
              </h3>
              {(household?.babyBirthDate || household?.baby_birth_date) && (
                <p className="text-sm text-gray-500">
                  Born {format(new Date((household.babyBirthDate || household.baby_birth_date)+'T00:00:00'), 'MMM d, yyyy')} ({getBabyAge()})
                </p>
              )}
            </div>
            <ChevronRight className="w-5 h-5 text-gray-400" />
          </button>
        </section>

        {/* Calendar Section */}
        <section>
          <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-3">Calendar</h2>
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center">
                <Calendar className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div className="flex-1">
                <h3 className="font-medium text-gray-900 dark:text-gray-100">Subscribe to Calendar</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">Auto-syncs with Google Calendar or any calendar app</p>
              </div>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
              Add this URL to Google Calendar: Settings → Add calendar → From URL
            </p>
            <div className="flex gap-2">
              <Input
                value={calendarToken ? `${window.location.origin}/api/calendar/feed/${calendarToken}` : 'Loading...'}
                readOnly
                className="text-xs font-mono"
              />
              <Button
                variant="outline"
                size="icon"
                onClick={handleCopyFeedUrl}
                className="flex-shrink-0"
                disabled={!calendarToken}
              >
                {copiedFeed ? (
                  <Check className="w-4 h-4 text-green-600" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </Button>
            </div>
            <div className="flex items-center justify-between mt-3">
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Google refreshes this feed every 6-24 hours automatically.
              </p>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleRegenerateToken}
                disabled={isRegeneratingToken}
                className="text-xs"
              >
                {isRegeneratingToken ? 'Regenerating...' : 'New Link'}
              </Button>
            </div>
          </div>
        </section>

        {/* Profile Section */}
        <section>
          <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-3">Your Profile</h2>
          <div className="bg-white rounded-xl shadow-sm p-4">
            <div className="flex items-center gap-4">
              {user?.profile_picture_url ? (
                <img
                  src={user.profile_picture_url}
                  alt="Profile"
                  className="w-16 h-16 rounded-full object-cover"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-[#8FAE8B] flex items-center justify-center text-white font-semibold text-xl">
                  {user?.full_name?.[0] || user?.email?.[0]?.toUpperCase() || 'U'}
                </div>
              )}
              <div className="flex-1">
                <h3 className="font-medium text-gray-900">{user?.full_name || 'User'}</h3>
                <p className="text-sm text-gray-500">{user?.email}</p>
              </div>
              <label className="cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleProfilePicUpload}
                  className="hidden"
                  disabled={uploadingProfilePic}
                />
                <div className="px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors">
                  <Upload className="w-4 h-4" />
                  {uploadingProfilePic ? 'Uploading...' : 'Upload'}
                </div>
              </label>
            </div>
          </div>
        </section>

        {/* Family Members Section (merged) */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Family Members</h2>
            <Button
              size="sm"
              variant="outline"
              disabled={!!household && !canManage} onClick={() => setAddMemberOpen(true)}
              className="text-xs"
            >
              <UserPlus className="w-3 h-3 mr-1" />
              Add Member
            </Button>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm overflow-hidden">
            {/* Current user (owner) */}
            <div className="p-4 flex items-center gap-3 bg-[#8FAE8B]/5">
              <div className="w-10 h-10 rounded-full bg-[#8FAE8B] flex items-center justify-center text-white font-semibold">
                {user?.full_name?.[0] || user?.email?.[0]?.toUpperCase() || 'U'}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-medium text-gray-900 dark:text-gray-100 truncate">
                    {user?.full_name || 'You'}
                  </h3>
                  <span className="px-1.5 py-0.5 text-[10px] rounded-full text-white" style={{ backgroundColor: STATUS_BADGES.owner.color }}>
                    Owner
                  </span>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Can manage {user?.email && `· ${user.email}`}
                </p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                className="text-xs"
                disabled={!!household && !canManage} onClick={() => setEditingHousehold(true)}
              >
                <Edit2 className="w-3 h-3 mr-1" />
                Edit Names
              </Button>
            </div>
            
            {/* Invited members */}
            {members.map((member) => {
              const roleInfo = ROLE_OPTIONS.find(r => r.value === member.role) || ROLE_OPTIONS[6];
              const status = member.status || (member.userId || member.user_id ? 'joined' : 'pending');
              const statusInfo = STATUS_BADGES[status] || STATUS_BADGES.pending;
              const permission = member.permission || 'user';
              const isPending = status === 'pending';
              
              return (
                <div key={member.id}>
                  <div className="border-t border-gray-100 dark:border-gray-700" />
                  <div className="p-4 flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold"
                      style={{ backgroundColor: roleInfo.color }}
                    >
                      {(member.display_name || member.displayName || 'U')[0].toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-medium text-gray-900 dark:text-gray-100 truncate">
                          {member.display_name || member.displayName}
                        </h3>
                        <span
                          className="px-1.5 py-0.5 text-[10px] rounded-full text-white"
                          style={{ backgroundColor: roleInfo.color }}
                        >
                          {roleInfo.label}
                        </span>
                        {isPending && (
                          <span
                            className="px-1.5 py-0.5 text-[10px] rounded-full text-white"
                            style={{ backgroundColor: statusInfo.color }}
                          >
                            {statusInfo.label}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {PERMISSION_LABELS[permission] || 'Can edit'} {member.email && `· ${member.email}`}
                      </p>
                    </div>
                    {canManage && !member.id.startsWith("owner-") && member.user_id!==user?.id && (permission!=="admin" || household.permission==="owner") && <div className="flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        onClick={() => setEditingMember(member)}
                      >
                        <Edit2 className="w-4 h-4 text-gray-400" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        onClick={() => {
                          if (confirm('Remove this member?')) {
                            deleteMember.mutate(member.id);
                          }
                        }}
                      >
                        <Trash2 className="w-4 h-4 text-red-400" />
                      </Button>
                    </div>}
                  </div>
                </div>
              );
            })}
            
            {members.length === 0 && (
              <div className="border-t border-gray-100 dark:border-gray-700">
                <div className="p-6 text-center">
                  <Users className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-500">No other members yet</p>
                  <p className="text-xs text-gray-400 mt-1">Add family or caregivers to share tasks</p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Preferences */}
        <section>
          <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-3">Preferences</h2>
          <div className="bg-white rounded-xl shadow-sm overflow-hidden">
            <div className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Moon className="w-5 h-5 text-gray-400" />
                <Label htmlFor="dark-mode">Dark Mode</Label>
              </div>
              <Switch id="dark-mode" checked={darkMode} onCheckedChange={toggleDarkMode} />
            </div>
            
            <div className="border-t border-gray-100" />
            
            <div className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Bell className="w-5 h-5 text-gray-400" />
                <Label htmlFor="notifications">Notifications</Label>
              </div>
              <Switch
                id="notifications"
                checked={notificationsEnabled}
                onCheckedChange={handleToggleNotifications}
              />
            </div>
          </div>
        </section>

        <section className="rounded-xl bg-white shadow-sm p-4 space-y-4">
          <h2 className="font-medium">Privacy and account</h2>
          <a href="/api/account/export" download className="block underline">Download my records (JSON)</a>
          <a className="block underline" href="/legal?section=privacy">Data use and retention</a>
          {household && household.permission !== 'owner' && <button className="block text-red-700 underline" onClick={async()=>{
            if(!window.confirm('Leave this household? Shared activities stay with the household. You will lose access to its calendar and records.'))return;
            try {await api.households.leave(household.id);window.location.replace('/today');}
            catch(error){toast({title:error.message,variant:'destructive'});}
          }}>Leave household</button>}
          <a className="block text-red-700 underline" href="/delete-account">Delete account</a>
        </section>
        {/* Logout */}
        <section>
          <button
            onClick={handleLogout}
            className="w-full bg-white rounded-xl p-4 shadow-sm flex items-center gap-3 text-red-500 hover:bg-red-50 transition-colors"
          >
            <LogOut className="w-5 h-5" />
            <span className="font-medium">Log Out</span>
          </button>
        </section>

        {/* Version */}
        <p className="text-center text-sm text-gray-400">
          Tend v1.0.0
        </p>
      </main>

      {/* Baby Edit Dialog */}
      <Dialog open={editingBaby} onOpenChange={setEditingBaby}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Baby Information</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="baby-photo">Photo</Label>
              <div className="mt-2 flex items-center gap-4">
                {(household?.babyPhotoUrl || household?.baby_photo_url) ? (
                  <img
                    src={household.babyPhotoUrl || household.baby_photo_url}
                    alt="Baby"
                    className="w-16 h-16 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-[#F5CEC7] flex items-center justify-center">
                    <Baby className="w-8 h-8 text-[#8B5A4A]" />
                  </div>
                )}
                <label className="cursor-pointer">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                    disabled={uploadingPhoto}
                  />
                  <div className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors">
                    <Upload className="w-4 h-4" />
                    {uploadingPhoto ? 'Uploading...' : 'Upload Photo'}
                  </div>
                </label>
              </div>
            </div>
            <div>
              <Label htmlFor="baby-name">Name</Label>
              <Input
                id="baby-name"
                value={babyName}
                onChange={(e) => setBabyName(e.target.value)}
                placeholder="Baby's name"
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="birth-date">Birth Date</Label>
              <Input
                id="birth-date"
                type="date"
                value={babyBirthDate}
                onChange={(e) => setBabyBirthDate(e.target.value)}
                className="mt-1"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingBaby(false)}>Cancel</Button>
            <Button
              onClick={handleSaveBaby}
              className="bg-[#8FAE8B] hover:bg-[#7A9A76]"
              disabled={updateHousehold.isPending || createHousehold.isPending}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Household Edit Dialog */}
      <Dialog open={editingHousehold} onOpenChange={setEditingHousehold}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Parent Names</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="parent-a">Parent A (Coral)</Label>
              <Input
                id="parent-a"
                value={parentAName}
                onChange={(e) => setParentAName(e.target.value)}
                placeholder="e.g., Mom, Sarah"
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="parent-b">Parent B (Blue)</Label>
              <Input
                id="parent-b"
                value={parentBName}
                onChange={(e) => setParentBName(e.target.value)}
                placeholder="e.g., Dad, Mike"
                className="mt-1"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingHousehold(false)}>Cancel</Button>
            <Button
              onClick={handleSaveHousehold}
              className="bg-[#8FAE8B] hover:bg-[#7A9A76]"
              disabled={updateHousehold.isPending}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Member Dialog */}
      <Dialog open={addMemberOpen} onOpenChange={setAddMemberOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Household Member</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="member-name">Name</Label>
              <Input
                id="member-name"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="e.g., Grandma, Nanny Sarah"
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="member-email">Email</Label>
              <Input
                id="member-email"
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="email@example.com"
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="member-role">Relationship</Label>
              <Select value={inviteRole} onValueChange={setInviteRole}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLE_OPTIONS.map(role => (
                    <SelectItem key={role.value} value={role.value}>
                      <div className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: role.color }}
                        />
                        {role.label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="member-permission">Access Level</Label>
              <Select value={invitePermission} onValueChange={setInvitePermission}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">
                    <div className="flex flex-col">
                      <span>Can manage</span>
                      <span className="text-xs text-gray-500">Full access to members and settings</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="user">
                    <div className="flex flex-col">
                      <span>Can edit</span>
                      <span className="text-xs text-gray-500">Create, edit, and complete tasks</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="guest">
                    <div className="flex flex-col">
                      <span>View only</span>
                      <span className="text-xs text-gray-500">Can see tasks but not make changes</span>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddMemberOpen(false)}>Cancel</Button>
            <Button
              onClick={() => addMember.mutate({
                householdId:household.id,
                displayName: inviteName,
                email: inviteEmail,
                role: inviteRole,
                permission: invitePermission
              })}
              className="bg-[#8FAE8B] hover:bg-[#7A9A76]"
              disabled={addMember.isPending || !inviteName || !inviteEmail}
            >
              Add Member
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Member Dialog */}
      <Dialog open={!!editingMember} onOpenChange={(open) => !open && setEditingMember(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Member</DialogTitle>
          </DialogHeader>
          {editingMember && (
            <div className="space-y-4 py-4">
              <div>
                <Label htmlFor="edit-member-name">Name</Label>
                <Input
                  id="edit-member-name"
                  value={editingMember.display_name || editingMember.displayName || ''}
                  onChange={(e) => setEditingMember({ ...editingMember, displayName: e.target.value, display_name: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="edit-member-role">Relationship</Label>
                <Select
                  value={editingMember.role}
                  onValueChange={(val) => setEditingMember({ ...editingMember, role: val })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLE_OPTIONS.map(role => (
                      <SelectItem key={role.value} value={role.value}>
                        <div className="flex items-center gap-2">
                          <div
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: role.color }}
                          />
                          {role.label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="edit-member-permission">Access Level</Label>
                <Select
                  value={editingMember.permission || 'user'}
                  onValueChange={(val) => setEditingMember({ ...editingMember, permission: val })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">
                      <div className="flex flex-col">
                        <span>Can manage</span>
                        <span className="text-xs text-gray-500">Full access to members and settings</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="user">
                      <div className="flex flex-col">
                        <span>Can edit</span>
                        <span className="text-xs text-gray-500">Create, edit, and complete tasks</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="guest">
                      <div className="flex flex-col">
                        <span>View only</span>
                        <span className="text-xs text-gray-500">Can see tasks but not make changes</span>
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingMember(null)}>Cancel</Button>
            <Button
              onClick={() => updateMember.mutate({
                id: editingMember.id,
                displayName: editingMember.display_name || editingMember.displayName,
                role: editingMember.role,
                permission: editingMember.permission || 'user'
              })}
              className="bg-[#8FAE8B] hover:bg-[#7A9A76]"
              disabled={updateMember.isPending}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Invite Info Dialog */}
      <Dialog open={showInviteInfo} onOpenChange={setShowInviteInfo}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invitation Email Sent!</DialogTitle>
            <DialogDescription>
              We've sent an invitation email to {lastInvitedEmail}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg flex items-start gap-3">
              <Mail className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-green-800 dark:text-green-300">
                  Email sent successfully
                </p>
                <p className="text-sm text-green-700 dark:text-green-400 mt-1">
                  The email contains a link to join your household.
                </p>
              </div>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              When <strong>{lastInvitedEmail}</strong> opens the link and creates their account, they'll automatically be added to your household.
            </p>
          </div>
          <DialogFooter>
            <Button onClick={() => setShowInviteInfo(false)} className="bg-[#8FAE8B] hover:bg-[#7A9A76]">
              Got it!
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <TabBar />
    </div>
  );
}