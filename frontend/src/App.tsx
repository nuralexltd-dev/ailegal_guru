import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { useEffect } from 'react';
import ErrorBoundary from './components/ui/ErrorBoundary';
import { ToastProvider } from './components/ui/Toast';
import PageLayout from './components/layout/PageLayout';
import HomePage from './pages/HomePage';
import LegalKnowledgePage from './pages/LegalKnowledgePage';
import SectionDetailPage from './pages/SectionDetailPage';
import ChatPage from './pages/ChatPage';
import LawyerDirectoryPage from './pages/LawyerDirectoryPage';
import LawyerProfilePage from './pages/LawyerProfilePage';
import DocumentsPage from './pages/DocumentsPage';
import DocumentFillPage from './pages/DocumentFillPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import NotFoundPage from './pages/NotFoundPage';
import { useAuthStore } from './store/authStore';
import { useLanguageStore } from './store/languageStore';

export default function App() {
  const loadUser = useAuthStore((s) => s.loadUser);
  const { language, direction } = useLanguageStore();

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = direction;
  }, [language, direction]);

  return (
    <ErrorBoundary>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<PageLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/legal" element={<LegalKnowledgePage />} />
              <Route path="/legal/:id" element={<SectionDetailPage />} />
              <Route path="/chat" element={<ChatPage />} />
              <Route path="/lawyers" element={<LawyerDirectoryPage />} />
              <Route path="/lawyers/:id" element={<LawyerProfilePage />} />
              <Route path="/documents" element={<DocumentsPage />} />
              <Route path="/documents/:id" element={<DocumentFillPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>

          {/* Floating Voice Agent Button */}
          <a
            href="https://advancedvoiceagent.xappy.io/?language=Hindi&type=legalAdviser"
            target="_blank"
            rel="noopener noreferrer"
            className="fab-voice fixed bottom-6 right-6 z-50 flex items-center gap-2 pl-3.5 pr-4 py-2.5 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-full shadow-lg shadow-amber-500/30 hover:shadow-xl hover:shadow-amber-500/40 hover:scale-110 transition-all duration-300 group"
          >
            {/* Pulsing ring */}
            <span className="fab-ring absolute inset-0 rounded-full border-2 border-amber-400/60" />
            <span className="fab-ring-delay absolute inset-0 rounded-full border-2 border-amber-400/40" />
            <span className="relative w-8 h-8 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm">
              <svg className="w-4 h-4 text-white fab-mic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>
            </span>
            <span className="text-sm font-semibold whitespace-nowrap">Ask AI Legal Guru</span>
          </a>
        </BrowserRouter>
      </ToastProvider>
    </ErrorBoundary>
  );
}
