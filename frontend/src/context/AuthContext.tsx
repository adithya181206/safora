import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
} from 'firebase/auth';
import api from '../lib/api';
import { firebaseAuth, isFirebaseConfigured } from '../lib/firebase';

interface User {
  id: string;
  name: string;
  email: string;
  preferredLanguage: string;
  role: string;
  fontSizeScale: number;
  retentionDays: number;
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, lang: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (updates: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    accessToken: null,
    isLoading: isFirebaseConfigured,
    isAuthenticated: false,
  });

  // Listen to Firebase Auth state changes
  useEffect(() => {
    if (!firebaseAuth) {
      return;
    }

    const unsubscribe = onAuthStateChanged(firebaseAuth, async (fbUser) => {
      if (!fbUser) {
        setState({ user: null, accessToken: null, isLoading: false, isAuthenticated: false });
        return;
      }

      try {
        const token = await fbUser.getIdToken();
        const meRes = await api.get('/api/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
        setState({
          user: meRes.data.user,
          accessToken: token,
          isLoading: false,
          isAuthenticated: true,
        });
      } catch {
        setState({ user: null, accessToken: null, isLoading: false, isAuthenticated: false });
      }
    });

    return () => unsubscribe();
  }, []);

  // Apply font size scale from user preference
  useEffect(() => {
    if (state.user?.fontSizeScale) {
      document.documentElement.style.setProperty(
        '--font-size-scale',
        String(state.user.fontSizeScale)
      );
    }
  }, [state.user?.fontSizeScale]);

  const login = useCallback(async (email: string, password: string) => {
    if (!firebaseAuth) {
      throw new Error('Firebase is not configured.');
    }
    const cred = await signInWithEmailAndPassword(firebaseAuth, email, password);
    const token = await cred.user.getIdToken();
    const { data } = await api.get('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    setState({
      user: data.user,
      accessToken: token,
      isLoading: false,
      isAuthenticated: true,
    });
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string, lang: string) => {
      if (!firebaseAuth) {
        throw new Error('Firebase is not configured.');
      }
      const cred = await createUserWithEmailAndPassword(firebaseAuth, email, password);
      await updateProfile(cred.user, { displayName: name });
      const token = await cred.user.getIdToken(true);
      const { data } = await api.post(
        '/api/auth/sync',
        { name, preferredLanguage: lang },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setState({
        user: data.user,
        accessToken: token,
        isLoading: false,
        isAuthenticated: true,
      });
    },
    []
  );

  const logout = useCallback(async () => {
    if (firebaseAuth) {
      await signOut(firebaseAuth);
    }
    setState({ user: null, accessToken: null, isLoading: false, isAuthenticated: false });
  }, []);

  const updateUser = useCallback((updates: Partial<User>) => {
    setState((s) => ({ ...s, user: s.user ? { ...s.user, ...updates } : null }));
  }, []);

  return (
    <AuthContext.Provider value={{ ...state, login, register, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

// oxlint-disable-next-line react/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
