import axios from 'axios';
import type {
  LegalSection, PaginatedResponse, Category, Lawyer, Specialization,
  DocumentTemplate, ChatSession, ChatMessage, AuthTokens, User, SearchResults,
} from '../types';

const api = axios.create({ baseURL: '/api/v1', timeout: 180000 });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auto-refresh token on 401 responses
let isRefreshing = false;
let failedQueue: Array<{ resolve: (token: string) => void; reject: (err: unknown) => void }> = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach(({ resolve, reject }) => {
    if (token) resolve(token);
    else reject(error);
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      const refreshTokenStr = localStorage.getItem('refresh_token');
      if (!refreshTokenStr) return Promise.reject(error);

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve: (token: string) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            resolve(api(originalRequest));
          }, reject });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const { data } = await axios.post<{ access_token: string; refresh_token: string }>('/api/v1/auth/refresh', { refresh_token: refreshTokenStr });
        localStorage.setItem('access_token', data.access_token);
        localStorage.setItem('refresh_token', data.refresh_token);
        originalRequest.headers.Authorization = `Bearer ${data.access_token}`;
        processQueue(null, data.access_token);
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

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

import type { ReferencedSection, HelplineInfo, DeadlineInfo, DocumentSuggestion, BnsIpcMapping, UsefulLink, DocumentAnalysis, FIRDraft, DiagnosisFlow, CostEstimate, LimitationPeriod, CaseStrength, CaseAnalysis } from '../types';

export interface ChatResponsePayload {
  session_id: string;
  message: ChatMessage;
  referenced_sections: ReferencedSection[];
  action_steps?: string[];
  helplines?: HelplineInfo[];
  confidence_score?: number;
  bail_status?: string;
  is_cognizable?: boolean;
  punishment_summary?: string;
  deadlines?: DeadlineInfo[];
  bns_ipc_mapping?: BnsIpcMapping[];
  document_suggestion?: DocumentSuggestion;
  useful_links?: UsefulLink[];
  follow_up_questions?: string[];
  document_analysis?: DocumentAnalysis;
  fir_draft?: FIRDraft;
  diagnosis_flow?: DiagnosisFlow;
  cost_estimate?: CostEstimate;
  limitation_period?: LimitationPeriod;
  case_strength?: CaseStrength;
  case_analysis?: CaseAnalysis;
}

export const sendChatMessage = (sessionId: string, message: string, language: string = 'en') =>
  api.post<ChatResponsePayload>(`/chat/sessions/${sessionId}/messages`, { message, language }).then(r => r.data);

export const deleteChatSession = (id: string) =>
  api.delete(`/chat/sessions/${id}`).then(r => r.data);

export const submitMessageFeedback = (messageId: string, feedback: 'up' | 'down', reasons?: string[]) =>
  api.post(`/chat/messages/${messageId}/feedback`, { feedback, reasons }).then(r => r.data);

export const sendDocumentMessage = (sessionId: string, file: File, message: string, language: string = 'en') => {
  const form = new FormData();
  form.append('file', file);
  form.append('message', message);
  form.append('language', language);
  return api.post<ChatResponsePayload>(`/chat/sessions/${sessionId}/messages/document`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 120000,
  }).then(r => r.data);
};

export const sendCaseAnalysis = (sessionId: string, file: File, message: string, language: string = 'en') => {
  const form = new FormData();
  form.append('file', file);
  form.append('message', message);
  form.append('language', language);
  return api.post<ChatResponsePayload>(`/chat/sessions/${sessionId}/messages/case-analysis`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 180000,
  }).then(r => r.data);
};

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

export const googleLogin = (id_token: string) =>
  api.post<AuthTokens>('/auth/google', { id_token }).then(r => r.data);

export const refreshToken = (refresh_token: string) =>
  axios.post<AuthTokens>('/api/v1/auth/refresh', { refresh_token }).then(r => r.data);

export const getMe = () =>
  api.get<User>('/auth/me').then(r => r.data);

// Search
export const unifiedSearch = (q: string) =>
  api.get<SearchResults>('/search', { params: { q } }).then(r => r.data);

// Voice
export const getVoiceToken = (language: string = 'en') =>
  api.post<{ token: string; url: string }>('/voice/token', { language }).then(r => r.data);

// Admin
export const getAdminDashboard = () =>
  api.get('/admin/dashboard');

export const getAdminSections = (params: Record<string, unknown>) =>
  api.get('/admin/sections', { params });

export const createSection = (data: Record<string, unknown>) =>
  api.post('/admin/sections', data);

export const updateSection = (id: string, data: Record<string, unknown>) =>
  api.put(`/admin/sections/${id}`, data);

export const deleteSection = (id: string) =>
  api.delete(`/admin/sections/${id}`);

export const repealSection = (id: string, data: Record<string, unknown>) =>
  api.post(`/admin/sections/${id}/repeal`, data);

export const bulkImportSections = (data: Record<string, unknown>) =>
  api.post('/admin/sections/bulk-import', data);

export const getChangelog = (params: Record<string, string>) =>
  api.get('/admin/changelog', { params });

export const getLawCodes = () =>
  api.get('/admin/law-codes');

export const runTracker = (data?: Record<string, unknown>) =>
  api.post('/admin/tracker/run', data || {});

export const getTrackerStatus = () =>
  api.get('/admin/tracker/status');

export const getTrackerUpdates = () =>
  api.get('/admin/tracker/updates');
