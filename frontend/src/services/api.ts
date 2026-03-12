import axios from 'axios';
import type {
  LegalSection, PaginatedResponse, Category, Lawyer, Specialization,
  DocumentTemplate, ChatSession, ChatMessage, AuthTokens, User, SearchResults,
} from '../types';

const api = axios.create({ baseURL: '/api/v1' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Legal
export const getSections = (params: Record<string, unknown>) =>
  api.get<PaginatedResponse<LegalSection>>('/legal/sections', { params }).then(r => r.data);

export const getSection = (id: string, language: string = 'en') =>
  api.get<LegalSection>(`/legal/sections/${id}`, { params: { language } }).then(r => r.data);

export const getCategories = () =>
  api.get<Category[]>('/legal/categories').then(r => r.data);

export const getBnsIpcMap = () =>
  api.get('/legal/bns-ipc-map').then(r => r.data);

// Chat
export const createChatSession = () =>
  api.post<ChatSession>('/chat/sessions').then(r => r.data);

export const getChatSessions = () =>
  api.get<ChatSession[]>('/chat/sessions').then(r => r.data);

export const getChatSession = (id: string) =>
  api.get<ChatSession>('/chat/sessions/' + id).then(r => r.data);

import type { ReferencedSection } from '../types';

export const sendChatMessage = (sessionId: string, message: string, language: string = 'en') =>
  api.post<{ session_id: string; message: ChatMessage; referenced_sections: ReferencedSection[] }>(`/chat/sessions/${sessionId}/messages`, { message, language }).then(r => r.data);

// Lawyers
export const getLawyers = (params: Record<string, unknown>) =>
  api.get<PaginatedResponse<Lawyer>>('/lawyers', { params }).then(r => r.data);

export const getLawyer = (id: string) =>
  api.get<Lawyer>(`/lawyers/${id}`).then(r => r.data);

export const getSpecializations = () =>
  api.get<Specialization[]>('/lawyers/specializations').then(r => r.data);

export const getCities = () =>
  api.get<string[]>('/lawyers/cities').then(r => r.data);

// Documents
export const getTemplates = (category?: string) =>
  api.get<DocumentTemplate[]>('/documents/templates', { params: category ? { category } : {} }).then(r => r.data);

export const getTemplate = (id: string) =>
  api.get<DocumentTemplate>(`/documents/templates/${id}`).then(r => r.data);

export const fillTemplate = (id: string, values: Record<string, string>) =>
  api.post<{ filled_document: string }>(`/documents/templates/${id}/fill`, { values }).then(r => r.data);

// Auth
export const register = (data: { email: string; password: string; full_name: string }) =>
  api.post<AuthTokens>('/auth/register', data).then(r => r.data);

export const login = (data: { email: string; password: string }) =>
  api.post<AuthTokens>('/auth/login', data).then(r => r.data);

export const refreshToken = (refresh_token: string) =>
  api.post<AuthTokens>('/auth/refresh', { refresh_token }).then(r => r.data);

export const getMe = () =>
  api.get<User>('/auth/me').then(r => r.data);

// Search
export const unifiedSearch = (q: string) =>
  api.get<SearchResults>('/search', { params: { q } }).then(r => r.data);

// Voice
export const getVoiceToken = (language: string = 'en') =>
  api.post<{ token: string; url: string }>('/voice/token', { language }).then(r => r.data);
