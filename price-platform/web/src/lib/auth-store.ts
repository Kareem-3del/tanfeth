'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface SessionUser { id: string; name: string; email: string; role: 'admin' | 'analyst' | 'viewer'; sourceId: string | null }

interface AuthState {
  token: string | null;
  user: SessionUser | null;
  signIn: (token: string, user: SessionUser) => void;
  signOut: () => void;
}

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      signIn: (token, user) => set({ token, user }),
      signOut: () => set({ token: null, user: null }),
    }),
    { name: 'price-platform-auth' },
  ),
);
