'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, RefreshCw, Wifi, WifiOff, Users, Clock, VolumeX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useCountdownStore, countdownApi, syncApi, Countdown } from '@/lib/countdown-store';
import { CountdownCard } from '@/components/countdown/CountdownCard';
import { AddCountdownModal } from '@/components/countdown/AddCountdownModal';
import { SyncModal } from '@/components/countdown/SyncModal';
import { useToast } from '@/hooks/use-toast';
import { soundApi, audioManager, initializeDefaultSounds } from '@/lib/sound-store';

export default function HomePage() {
  const { toast } = useToast();
  const {
    countdowns,
    syncGroup,
    isLoading,
    isOnline,
    setCountdowns,
    addCountdown,
    updateCountdown: updateStoreCountdown,
    removeCountdown,
    setSyncGroup,
    setLoading,
    setOnline,
  } = useCountdownStore();

  const [showAddModal, setShowAddModal] = useState(false);
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [editingCountdown, setEditingCountdown] = useState<Countdown | null>(null);
  const [pendingActions, setPendingActions] = useState<Array<{
    type: 'create' | 'update' | 'delete';
    data: any;
    id?: string;
  }>>([]);

  // Track triggered countdowns to avoid duplicate alerts
  const triggeredCountdowns = useRef<Set<string>>(new Set());

  // Initialize sounds on first load
  useEffect(() => {
    initializeDefaultSounds();
  }, []);

  // Check online status
  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
      // Sync pending actions when back online
      if (pendingActions.length > 0) {
        syncPendingActions();
      }
    };
    const handleOffline = () => setOnline(false);

    // Check initial online status
    setOnline(navigator.onLine);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [setOnline, pendingActions]);

  // Background countdown checker - plays sounds and shows notifications
  useEffect(() => {
    const checkCountdowns = () => {
      const now = new Date();

      countdowns.forEach(async (countdown) => {
        const targetDate = new Date(countdown.targetDate);
        const isPast = now >= targetDate;

        // If countdown just completed and hasn't been triggered yet
        if (isPast && !triggeredCountdowns.current.has(countdown.id) && !countdown.completed) {
          triggeredCountdowns.current.add(countdown.id);

          // Play sound if configured
          if (countdown.soundId) {
            try {
              const sound = await soundApi.get(countdown.soundId);
              if (sound) {
                audioManager.setVolume(countdown.volume ?? 1.0);
                await audioManager.play(sound.data, countdown.loopSound);
              }
            } catch (error) {
              console.error('Failed to play sound:', error);
            }
          }

          // Show notification
          if (countdown.notify && 'Notification' in window && Notification.permission === 'granted') {
            new Notification(`⏰ ${countdown.title}`, {
              body: 'Your countdown has ended!',
              icon: '/icon-192.png',
              tag: countdown.id,
            });
          }

          // Mark as completed
          updateStoreCountdown(countdown.id, { completed: true });
        }
      });
    };

    // Check every second
    const interval = setInterval(checkCountdowns, 1000);
    checkCountdowns(); // Also check immediately

    return () => clearInterval(interval);
  }, [countdowns, updateStoreCountdown]);

  // Sync pending actions when back online
  const syncPendingActions = useCallback(async () => {
    if (pendingActions.length === 0) return;

    toast({
      title: 'Syncing...',
      description: `Syncing ${pendingActions.length} pending change(s)`,
    });

    for (const action of pendingActions) {
      try {
        if (action.type === 'create') {
          const newCountdown = await countdownApi.create(action.data);
          // Update local ID with server ID
          const oldId = action.data.tempId;
          if (oldId) {
            removeCountdown(oldId);
            addCountdown(newCountdown);
          }
        } else if (action.type === 'update' && action.id) {
          await countdownApi.update(action.id, action.data);
        } else if (action.type === 'delete' && action.id) {
          await countdownApi.delete(action.id);
        }
      } catch (error) {
        console.error('Failed to sync action:', action, error);
      }
    }

    setPendingActions([]);
    toast({
      title: 'Sync complete',
      description: 'All changes have been synced',
    });
  }, [pendingActions, addCountdown, removeCountdown, toast]);

  // Request notification permission
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  // Load countdowns - prioritize local data
  const loadCountdowns = useCallback(async () => {
    // If offline, just show local data (already loaded by zustand persist)
    if (!navigator.onLine) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const data = await countdownApi.fetchAll(syncGroup?.id);
      setCountdowns(data);
    } catch (error) {
      console.error('Failed to load countdowns:', error);
      // Keep using cached data from zustand persist
    } finally {
      setLoading(false);
    }
  }, [syncGroup?.id, setCountdowns, setLoading]);

  // Initial load - use local data immediately, then sync if online
  useEffect(() => {
    // Local data is already loaded by zustand persist
    // Only fetch from server if online
    if (isOnline) {
      loadCountdowns();
    }
  }, [isOnline]); // Only depend on isOnline

  // Generate a temporary ID for offline creation
  const generateTempId = () => `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  // Handle create/edit countdown
  const handleSaveCountdown = async (data: {
    title: string;
    targetDate: string;
    description?: string;
    color: string;
    icon?: string;
    notify: boolean;
    soundId?: string | null;
    loopSound: boolean;
    volume: number;
  }) => {
    // If editing existing countdown
    if (editingCountdown) {
      // Update locally immediately
      updateStoreCountdown(editingCountdown.id, {
        ...data,
        updatedAt: new Date().toISOString(),
      });

      // Try to sync with server
      if (isOnline) {
        try {
          const updated = await countdownApi.update(editingCountdown.id, data);
          updateStoreCountdown(editingCountdown.id, updated);
          toast({
            title: 'Countdown updated',
            description: `"${data.title}" has been updated`,
          });
        } catch (error) {
          console.error('Failed to update on server:', error);
          // Queue for later sync
          setPendingActions(prev => [...prev, { type: 'update', id: editingCountdown.id, data }]);
          toast({
            title: 'Saved offline',
            description: 'Changes will sync when online',
          });
        }
      } else {
        // Queue for later sync
        setPendingActions(prev => [...prev, { type: 'update', id: editingCountdown.id, data }]);
        toast({
          title: 'Saved offline',
          description: 'Changes will sync when online',
        });
      }

      setEditingCountdown(null);
      return;
    }

    // Creating new countdown
    const tempId = generateTempId();
    const newCountdown: Countdown = {
      id: tempId,
      ...data,
      syncGroupId: syncGroup?.id || null,
      completed: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Add locally immediately
    addCountdown(newCountdown);

    // Try to sync with server
    if (isOnline) {
      try {
        const countdownData = {
          ...data,
          syncGroupId: syncGroup?.id,
        };
        const created = await countdownApi.create(countdownData);
        // Replace temp with real
        removeCountdown(tempId);
        addCountdown(created);

        toast({
          title: 'Countdown created',
          description: `"${data.title}" has been added`,
        });
      } catch (error) {
        console.error('Failed to create on server:', error);
        // Queue for later sync
        setPendingActions(prev => [...prev, { type: 'create', data: { ...data, tempId, syncGroupId: syncGroup?.id } }]);
        toast({
          title: 'Saved offline',
          description: 'Will sync when online',
        });
      }
    } else {
      // Queue for later sync
      setPendingActions(prev => [...prev, { type: 'create', data: { ...data, tempId, syncGroupId: syncGroup?.id } }]);
      toast({
        title: 'Saved offline',
        description: 'Will sync when online',
      });
    }
  };

  // Handle delete countdown
  const handleDeleteCountdown = async (id: string) => {
    // Stop any playing sound
    audioManager.stop();

    // Remove locally immediately
    removeCountdown(id);

    // Try to sync with server
    if (isOnline) {
      try {
        await countdownApi.delete(id);
        toast({
          title: 'Countdown deleted',
          description: 'The countdown has been removed',
        });
      } catch (error) {
        console.error('Failed to delete from server:', error);
        // Queue for later sync
        setPendingActions(prev => [...prev, { type: 'delete', id }]);
        toast({
          title: 'Deleted offline',
          description: 'Will sync when online',
        });
      }
    } else {
      // Queue for later sync
      setPendingActions(prev => [...prev, { type: 'delete', id }]);
      toast({
        title: 'Deleted offline',
        description: 'Will sync when online',
      });
    }
  };

  // Handle toggle notification
  const handleToggleNotify = async (id: string, notify: boolean) => {
    updateStoreCountdown(id, { notify });

    if (isOnline) {
      try {
        await countdownApi.update(id, { notify });
      } catch (error) {
        console.error('Failed to update notification:', error);
      }
    } else {
      setPendingActions(prev => [...prev, { type: 'update', id, data: { notify } }]);
    }
  };

  // Handle stop sound
  const handleStopSound = () => {
    audioManager.stop();
    toast({
      title: 'Sound stopped',
      description: 'The alarm sound has been stopped',
    });
  };

  // Handle create sync group
  const handleCreateSyncGroup = async () => {
    if (!isOnline) {
      toast({
        title: 'Cannot create sync group',
        description: 'Please connect to the internet first',
        variant: 'destructive',
      });
      return;
    }

    try {
      const newGroup = await syncApi.create();
      setSyncGroup(newGroup);
      toast({
        title: 'Sync group created',
        description: `Your code is: ${newGroup.code}`,
      });
    } catch (error) {
      console.error('Failed to create sync group:', error);
      toast({
        title: 'Error',
        description: 'Failed to create sync group',
        variant: 'destructive',
      });
    }
  };

  // Handle join sync group
  const handleJoinSyncGroup = async (code: string) => {
    if (!isOnline) {
      toast({
        title: 'Cannot join sync group',
        description: 'Please connect to the internet first',
        variant: 'destructive',
      });
      return;
    }

    try {
      const group = await syncApi.join(code);
      setSyncGroup(group);
      const data = await syncApi.getCountdowns(code);
      setCountdowns(data.countdowns);
      toast({
        title: 'Joined sync group',
        description: `Connected to group: ${code}`,
      });
    } catch (error) {
      console.error('Failed to join sync group:', error);
      toast({
        title: 'Error',
        description: 'Invalid sync code',
        variant: 'destructive',
      });
    }
  };

  // Handle leave sync group
  const handleLeaveSyncGroup = () => {
    setSyncGroup(null);
    toast({
      title: 'Left sync group',
      description: 'You are no longer syncing',
    });
    if (isOnline) {
      loadCountdowns();
    }
  };

  const sortedCountdowns = [...countdowns].sort((a, b) => {
    // Completed/past countdowns go to the end
    const aPast = new Date(a.targetDate) <= new Date();
    const bPast = new Date(b.targetDate) <= new Date();
    if (aPast && !bPast) return 1;
    if (!aPast && bPast) return -1;
    return new Date(a.targetDate).getTime() - new Date(b.targetDate).getTime();
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-lg">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <motion.div
                initial={{ rotate: -10 }}
                animate={{ rotate: 0 }}
                className="p-2 rounded-xl bg-gradient-to-br from-pink-500 via-purple-500 to-cyan-500 shadow-lg"
              >
                <Clock className="w-6 h-6 text-white" />
              </motion.div>
              <h1 className="text-2xl sm:text-3xl font-bold">
                <span className="bg-gradient-to-r from-pink-500 via-purple-500 to-cyan-500 bg-clip-text text-transparent">
                  Countdown
                </span>
              </h1>
            </div>

            <div className="flex items-center gap-2">
              {/* Stop sound button (only show when sound is playing) */}
              {audioManager.getIsPlaying() && (
                <Button
                  variant="destructive"
                  size="icon"
                  onClick={handleStopSound}
                  className="animate-pulse"
                >
                  <VolumeX className="w-4 h-4" />
                </Button>
              )}

              {/* Online/Offline indicator */}
              <Badge
                variant="outline"
                className={`gap-1 ${
                  isOnline
                    ? 'bg-green-500/10 text-green-600 border-green-500/20'
                    : 'bg-orange-500/10 text-orange-600 border-orange-500/20'
                }`}
              >
                {isOnline ? (
                  <>
                    <Wifi className="w-3 h-3" />
                    Online
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3 h-3" />
                    Offline
                  </>
                )}
              </Badge>

              {/* Pending sync indicator */}
              {pendingActions.length > 0 && (
                <Badge variant="outline" className="gap-1 bg-yellow-500/10 text-yellow-600 border-yellow-500/20">
                  <RefreshCw className="w-3 h-3" />
                  {pendingActions.length} pending
                </Badge>
              )}

              {/* Sync button */}
              <Button
                variant="outline"
                size="icon"
                onClick={() => setShowSyncModal(true)}
                className={syncGroup ? 'text-primary border-primary/20' : ''}
              >
                <Users className="w-4 h-4" />
              </Button>

              {/* Refresh button */}
              {isOnline && (
                <Button
                  variant="outline"
                  size="icon"
                  onClick={loadCountdowns}
                  disabled={isLoading}
                >
                  <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                </Button>
              )}

              {/* Add button */}
              <Button onClick={() => setShowAddModal(true)} className="gap-1">
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">Add</span>
              </Button>
            </div>
          </div>

          {/* Sync group info */}
          {syncGroup && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="mt-3 flex items-center gap-2"
            >
              <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20">
                <Users className="w-3 h-3 mr-1" />
                Synced: {syncGroup.code}
              </Badge>
            </motion.div>
          )}
        </div>
      </header>

      {/* Main content */}
      <main className="container mx-auto px-4 py-6">
        {countdowns.length === 0 ? (
          /* Empty state */
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center py-20 text-center"
          >
            <div className="p-6 rounded-full bg-gradient-to-br from-pink-500/10 via-purple-500/10 to-cyan-500/10 mb-6">
              <Clock className="w-16 h-16 text-muted-foreground/50" />
            </div>
            <h2 className="text-2xl font-bold mb-2">No countdowns yet</h2>
            <p className="text-muted-foreground mb-6 max-w-sm">
              Create your first countdown to start tracking important moments
            </p>
            <Button
              onClick={() => setShowAddModal(true)}
              size="lg"
              className="gap-2 bg-gradient-to-r from-pink-500 via-purple-500 to-cyan-500 hover:opacity-90"
            >
              <Plus className="w-5 h-5" />
              Create Your First Countdown
            </Button>
          </motion.div>
        ) : (
          /* Countdowns grid */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            <AnimatePresence mode="popLayout">
              {sortedCountdowns.map((countdown) => (
                <CountdownCard
                  key={countdown.id}
                  countdown={countdown}
                  onEdit={(c) => {
                    setEditingCountdown(c);
                    setShowAddModal(true);
                  }}
                  onDelete={handleDeleteCountdown}
                  onToggleNotify={handleToggleNotify}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </main>

      {/* Add/Edit Modal */}
      <AddCountdownModal
        open={showAddModal}
        onOpenChange={(open) => {
          setShowAddModal(open);
          if (!open) setEditingCountdown(null);
        }}
        onSave={handleSaveCountdown}
        editingCountdown={editingCountdown}
      />

      {/* Sync Modal */}
      <SyncModal
        open={showSyncModal}
        onOpenChange={setShowSyncModal}
        syncGroup={syncGroup}
        onCreateGroup={handleCreateSyncGroup}
        onJoinGroup={handleJoinSyncGroup}
        onLeaveGroup={handleLeaveSyncGroup}
      />
    </div>
  );
}
