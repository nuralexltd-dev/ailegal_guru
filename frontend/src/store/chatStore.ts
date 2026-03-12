import { create } from 'zustand';
import type { ChatSession, ChatMessage } from '../types';
import { createChatSession, getChatSession, sendChatMessage } from '../services/api';

interface ChatState {
  sessions: ChatSession[];
  currentSession: ChatSession | null;
  messages: ChatMessage[];
  loading: boolean;
  sending: boolean;
  createSession: () => Promise<ChatSession>;
  loadSession: (id: string) => Promise<void>;
  sendMessage: (message: string, language?: string) => Promise<void>;
  setSessions: (sessions: ChatSession[]) => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
  sessions: [],
  currentSession: null,
  messages: [],
  loading: false,
  sending: false,

  createSession: async () => {
    const session = await createChatSession();
    set((s) => ({ sessions: [session, ...s.sessions], currentSession: session, messages: [] }));
    return session;
  },

  loadSession: async (id) => {
    set({ loading: true });
    const session = await getChatSession(id);
    set({ currentSession: session, messages: session.messages || [], loading: false });
  },

  sendMessage: async (message, language = 'en') => {
    const { currentSession } = get();
    if (!currentSession) return;
    const userMsg: ChatMessage = {
      id: 'temp-' + Date.now(),
      role: 'user',
      content: message,
      created_at: new Date().toISOString(),
    };
    set((s) => ({ messages: [...s.messages, userMsg], sending: true }));
    try {
      const response = await sendChatMessage(currentSession.id, message, language);
      const assistantMsg = { ...response.message, referenced_sections: response.referenced_sections };
      set((s) => ({
        messages: [...s.messages.filter(m => m.id !== userMsg.id), { ...userMsg, id: response.message.id.replace('temp-', '') }, assistantMsg],
        sending: false,
      }));
    } catch {
      set((s) => ({
        messages: [...s.messages, { id: 'error', role: 'assistant', content: '', created_at: new Date().toISOString() }],
        sending: false,
      }));
    }
  },

  setSessions: (sessions) => set({ sessions }),
}));
