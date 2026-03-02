import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Countdown {
  id: string;
  title: string;
  targetDate: string;
  description?: string | null;
  color: string;
  icon?: string | null;
  syncGroupId?: string | null;
  notify: boolean;
  completed: boolean;
  soundId?: string | null;  // ID of custom sound to play
  loopSound: boolean;       // Whether to loop the sound
  volume: number;           // Volume level 0-1
  createdAt: string;
  updatedAt: string;
}

export interface SyncGroup {
  id: string;
  code: string;
  createdAt: string;
  updatedAt: string;
}

interface CountdownState {
  countdowns: Countdown[];
  syncGroup: SyncGroup | null;
  isLoading: boolean;
  isOnline: boolean;
  pendingSync: boolean;

  // Actions
  setCountdowns: (countdowns: Countdown[]) => void;
  addCountdown: (countdown: Countdown) => void;
  updateCountdown: (id: string, data: Partial<Countdown>) => void;
  removeCountdown: (id: string) => void;
  setSyncGroup: (syncGroup: SyncGroup | null) => void;
  setLoading: (loading: boolean) => void;
  setOnline: (online: boolean) => void;
  setPendingSync: (pending: boolean) => void;
}

export const useCountdownStore = create<CountdownState>()(
  persist(
    (set) => ({
      countdowns: [],
      syncGroup: null,
      isLoading: false,
      isOnline: true,
      pendingSync: false,

      setCountdowns: (countdowns) => set({ countdowns }),

      addCountdown: (countdown) =>
        set((state) => ({
          countdowns: [...state.countdowns, countdown],
          pendingSync: true,
        })),

      updateCountdown: (id, data) =>
        set((state) => ({
          countdowns: state.countdowns.map((c) =>
            c.id === id ? { ...c, ...data } : c
          ),
          pendingSync: true,
        })),

      removeCountdown: (id) =>
        set((state) => ({
          countdowns: state.countdowns.filter((c) => c.id !== id),
          pendingSync: true,
        })),

      setSyncGroup: (syncGroup) => set({ syncGroup }),

      setLoading: (isLoading) => set({ isLoading }),

      setOnline: (isOnline) => set({ isOnline }),

      setPendingSync: (pendingSync) => set({ pendingSync }),
    }),
    {
      name: 'countdown-storage',
      partialize: (state) => ({
        countdowns: state.countdowns,
        syncGroup: state.syncGroup,
      }),
    }
  )
);

// Utility functions for API calls
export const countdownApi = {
  async fetchAll(syncGroupId?: string): Promise<Countdown[]> {
    const url = syncGroupId
      ? `/api/countdowns?syncGroupId=${syncGroupId}`
      : '/api/countdowns';
    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to fetch countdowns');
    return response.json();
  },

  async create(data: {
    title: string;
    targetDate: string;
    description?: string;
    color: string;
    icon?: string;
    syncGroupId?: string;
    notify?: boolean;
    soundId?: string | null;
    loopSound?: boolean;
    volume?: number;
  }): Promise<Countdown> {
    const response = await fetch('/api/countdowns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Failed to create countdown');
    return response.json();
  },

  async update(
    id: string,
    data: Partial<{
      title: string;
      targetDate: string;
      description?: string;
      color: string;
      icon?: string;
      syncGroupId?: string;
      notify: boolean;
      completed: boolean;
      soundId?: string | null;
      loopSound: boolean;
      volume: number;
    }>
  ): Promise<Countdown> {
    const response = await fetch(`/api/countdowns/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Failed to update countdown');
    return response.json();
  },

  async delete(id: string): Promise<void> {
    const response = await fetch(`/api/countdowns/${id}`, {
      method: 'DELETE',
    });
    if (!response.ok) throw new Error('Failed to delete countdown');
  },
};

export const syncApi = {
  async create(): Promise<SyncGroup> {
    const response = await fetch('/api/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'create' }),
    });
    if (!response.ok) throw new Error('Failed to create sync group');
    return response.json();
  },

  async join(code: string): Promise<SyncGroup> {
    const response = await fetch('/api/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'join', code }),
    });
    if (!response.ok) throw new Error('Failed to join sync group');
    return response.json();
  },

  async getCountdowns(code: string): Promise<{
    syncGroup: SyncGroup;
    countdowns: Countdown[];
  }> {
    const response = await fetch(`/api/sync/${code}`);
    if (!response.ok) throw new Error('Failed to fetch sync group');
    return response.json();
  },
};
