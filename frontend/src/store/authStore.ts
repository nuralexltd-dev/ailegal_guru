import { create } from 'zustand';
import type { User } from '../types';
import { getMe, login as apiLogin, register as apiRegister, googleLogin as apiGoogleLogin } from '../services/api';
import { signInWithGoogle, logCustomEvent, setAnalyticsUserId } from '../services/firebase';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, full_name: string) => Promise<void>;
  googleSignIn: () => Promise<void>;
  logout: () => void;
  loadUser: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: typeof window !== 'undefined' && !!localStorage.getItem('access_token'),
  loading: false,

  login: async (email, password) => {
    const tokens = await apiLogin({ email, password });
    localStorage.setItem('access_token', tokens.access_token);
    localStorage.setItem('refresh_token', tokens.refresh_token);
    const user = await getMe();
    setAnalyticsUserId(user.id?.toString() ?? null); // GA4: Associate user ID
    logCustomEvent('login', { method: 'email' }); // GA4: Log email login
    set({ user, isAuthenticated: true });
  },

  register: async (email, password, full_name) => {
    const tokens = await apiRegister({ email, password, full_name });
    localStorage.setItem('access_token', tokens.access_token);
    localStorage.setItem('refresh_token', tokens.refresh_token);
    const user = await getMe();
    setAnalyticsUserId(user.id?.toString() ?? null);
    logCustomEvent('sign_up', { method: 'email' }); // GA4: Log new user registration
    set({ user, isAuthenticated: true });
  },

  googleSignIn: async () => {
    const idToken = await signInWithGoogle();
    const tokens = await apiGoogleLogin(idToken);
    localStorage.setItem('access_token', tokens.access_token);
    localStorage.setItem('refresh_token', tokens.refresh_token);
    const user = await getMe();
    setAnalyticsUserId(user.id?.toString() ?? null);
    logCustomEvent('login', { method: 'google' }); // GA4: Log Google sign-in
    set({ user, isAuthenticated: true });
  },

  logout: () => {
    logCustomEvent('logout'); // GA4: Log logout event
    setAnalyticsUserId(null); // GA4: Clear user ID
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    set({ user: null, isAuthenticated: false });
  },

  loadUser: async () => {
    if (!localStorage.getItem('access_token')) return;
    set({ loading: true });
    try {
      const user = await getMe();
      setAnalyticsUserId(user.id?.toString() ?? null);
      set({ user, isAuthenticated: true, loading: false });
    } catch {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      set({ user: null, isAuthenticated: false, loading: false });
    }
  },
}));
