import { create } from 'zustand';
import type { ChatSession, ChatMessage } from '../types';
import type { ChatResponsePayload } from '../services/api';
import { createChatSession, getChatSession, sendChatMessage, sendDocumentMessage, sendCaseAnalysis, deleteChatSession } from '../services/api';
import { logCustomEvent } from '../services/firebase';

interface ChatState {
  sessions: ChatSession[];
  currentSession: ChatSession | null;
  messages: ChatMessage[];
  loading: boolean;
  sending: boolean;
  bookmarkedIds: Set<string>;
  createSession: () => Promise<ChatSession>;
  loadSession: (id: string) => Promise<void>;
  sendMessage: (message: string, language?: string) => Promise<void>;
  sendMessageWithDocument: (file: File, message: string, language?: string) => Promise<void>;
  sendCaseAnalysis: (file: File, message: string, language?: string) => Promise<void>;
  retryLastMessage: (language?: string) => Promise<void>;
  regenerateResponse: (userMsgIndex: number, language?: string) => Promise<void>;
  deleteSession: (id: string) => Promise<void>;
  toggleBookmark: (messageId: string) => void;
  setSessions: (sessions: ChatSession[]) => void;
}

// Load bookmarks from localStorage
const loadBookmarks = (): Set<string> => {
  try {
    const stored = localStorage.getItem('chat_bookmarks');
    return stored ? new Set(JSON.parse(stored)) : new Set();
  } catch { return new Set(); }
};
const saveBookmarks = (ids: Set<string>) => {
  localStorage.setItem('chat_bookmarks', JSON.stringify([...ids]));
};

const enrichAssistantMsg = (response: ChatResponsePayload): ChatMessage => {
  const { message, session_id: _, ...extras } = response;
  return { ...message, ...extras };
};

const makeErrorMsg = (errorType?: string): ChatMessage => ({
  id: 'error-' + Date.now(),
  role: 'assistant',
  content: errorType === 'timeout'
    ? 'The server is taking longer than expected. Please try again.'
    : errorType === 'network'
    ? 'Unable to reach the server. Please check your connection and try again.'
    : '',
  created_at: new Date().toISOString(),
});

export const useChatStore = create<ChatState>((set, get) => ({
  sessions: [],
  currentSession: null,
  messages: [],
  loading: false,
  sending: false,
  bookmarkedIds: loadBookmarks(),

  createSession: async () => {
    const session = await createChatSession();
    set((s) => ({ sessions: [session, ...s.sessions], currentSession: session, messages: [] }));
    return session;
  },

  loadSession: async (id) => {
    set({ loading: true });
    try {
      const session = await getChatSession(id);
      set({ currentSession: session, messages: session.messages || [], loading: false });
    } catch {
      set({ loading: false });
    }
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
      // GA4: Track text chat message with session context
      logCustomEvent('chat_message_sent', {
        session_id: currentSession.id,
        language,
        message_length: message.length,
      });
      const assistantMsg = enrichAssistantMsg(response);
      set((s) => ({
        messages: [
          ...s.messages.map(m => m.id === userMsg.id ? { ...userMsg, id: userMsg.id.replace('temp-', 'user-') } : m),
          assistantMsg,
        ],
        sending: false,
      }));
    } catch (err: unknown) {
      const errorType = (err && typeof err === 'object' && 'code' in err && (err as { code?: string }).code === 'ECONNABORTED') ? 'timeout' : (err && typeof err === 'object' && 'message' in err && typeof (err as { message?: string }).message === 'string' && (err as { message: string }).message.includes('Network')) ? 'network' : undefined;
      set((s) => ({
        messages: [...s.messages, makeErrorMsg(errorType)],
        sending: false,
      }));
    }
  },

  sendMessageWithDocument: async (file, message, language = 'en') => {
    const { currentSession } = get();
    if (!currentSession) return;
    const userMsg: ChatMessage = {
      id: 'temp-' + Date.now(),
      role: 'user',
      content: `📎 ${file.name}\n${message || 'Please analyze this document'}`,
      created_at: new Date().toISOString(),
    };
    set((s) => ({ messages: [...s.messages, userMsg], sending: true }));
    try {
      const response = await sendDocumentMessage(currentSession.id, file, message || 'Please analyze this document', language);
      // GA4: Track document upload in chat with file metadata
      logCustomEvent('chat_document_sent', {
        session_id: currentSession.id,
        language: language || 'en',
        file_name: file.name,
        mime_type: file.type,
      });
      const assistantMsg = enrichAssistantMsg(response);
      set((s) => ({
        messages: [
          ...s.messages.map(m => m.id === userMsg.id ? { ...userMsg, id: userMsg.id.replace('temp-', 'user-') } : m),
          assistantMsg,
        ],
        sending: false,
      }));
    } catch {
      set((s) => ({
        messages: [...s.messages, makeErrorMsg()],
        sending: false,
      }));
    }
  },

  sendCaseAnalysis: async (file, message, language = 'en') => {
    const { currentSession } = get();
    if (!currentSession) return;
    const userMsg: ChatMessage = {
      id: 'temp-' + Date.now(),
      role: 'user',
      content: `📎 ${file.name}\n${message || 'Analyze this case'}`,
      created_at: new Date().toISOString(),
    };
    set((s) => ({ messages: [...s.messages, userMsg], sending: true }));
    try {
      const response = await sendCaseAnalysis(currentSession.id, file, message || 'Analyze this case document', language);
      logCustomEvent('case_analysis_sent', {
        session_id: currentSession.id,
        language: language || 'en',
        file_name: file.name,
        mime_type: file.type,
      });
      const assistantMsg = enrichAssistantMsg(response);
      set((s) => ({
        messages: [
          ...s.messages.map(m => m.id === userMsg.id ? { ...userMsg, id: userMsg.id.replace('temp-', 'user-') } : m),
          assistantMsg,
        ],
        sending: false,
      }));
    } catch {
      set((s) => ({
        messages: [...s.messages, makeErrorMsg()],
        sending: false,
      }));
    }
  },

  retryLastMessage: async (language = 'en') => {
    const { messages, currentSession } = get();
    if (!currentSession) return;
    // Find last error message
    const hasError = messages.some(m => m.id.startsWith('error'));
    if (!hasError) return;
    const lastUserMsg = [...messages].reverse().find(m => m.role === 'user');
    if (!lastUserMsg) return;
    // Remove all error messages
    set((s) => ({ messages: s.messages.filter(m => !m.id.startsWith('error')), sending: true }));
    try {
      const response = await sendChatMessage(currentSession.id, lastUserMsg.content, language);
      const assistantMsg = enrichAssistantMsg(response);
      set((s) => ({ messages: [...s.messages, assistantMsg], sending: false }));
    } catch {
      set((s) => ({
        messages: [...s.messages, makeErrorMsg()],
        sending: false,
      }));
    }
  },

  regenerateResponse: async (userMsgIndex, language = 'en') => {
    const { messages, currentSession } = get();
    if (!currentSession) return;
    const userMsg = messages[userMsgIndex];
    if (!userMsg || userMsg.role !== 'user') return;
    // Remove the assistant response that follows this user message
    const newMessages = messages.filter((_, i) => i <= userMsgIndex);
    set({ messages: newMessages, sending: true });
    try {
      const response = await sendChatMessage(currentSession.id, userMsg.content, language);
      const assistantMsg = enrichAssistantMsg(response);
      set((s) => ({ messages: [...s.messages, assistantMsg], sending: false }));
    } catch {
      set((s) => ({
        messages: [...s.messages, makeErrorMsg()],
        sending: false,
      }));
    }
  },

  deleteSession: async (id) => {
    try { await deleteChatSession(id); } catch { /* may not exist on backend yet */ }
    set((s) => {
      const sessions = s.sessions.filter(sess => sess.id !== id);
      const isCurrent = s.currentSession?.id === id;
      return {
        sessions,
        ...(isCurrent ? { currentSession: null, messages: [] } : {}),
      };
    });
  },

  toggleBookmark: (messageId) => {
    set((s) => {
      const next = new Set(s.bookmarkedIds);
      if (next.has(messageId)) next.delete(messageId); else next.add(messageId);
      saveBookmarks(next);
      return { bookmarkedIds: next };
    });
  },

  setSessions: (sessions) => set({ sessions }),
}));
