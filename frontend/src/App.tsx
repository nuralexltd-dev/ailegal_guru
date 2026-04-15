import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useEffect, useRef, useState, useCallback } from 'react';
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
import CaseAnalysisPage from './pages/CaseAnalysisPage';
import PrivacyPolicyPage from './pages/PrivacyPolicyPage';
import SupportPage from './pages/SupportPage';
import ToolsPage from './pages/ToolsPage';
import CaseDiaryPage from './pages/CaseDiaryPage';
import LimitationCalculatorPage from './pages/LimitationCalculatorPage';
import CourtFeeCalculatorPage from './pages/CourtFeeCalculatorPage';
import RTIGeneratorPage from './pages/RTIGeneratorPage';
import TransitionGuidePage from './pages/TransitionGuidePage';
import ContractScannerPage from './pages/ContractScannerPage';
import FIRScannerPage from './pages/FIRScannerPage';
import CourtroomScriptPage from './pages/CourtroomScriptPage';
import AdminPage from './pages/AdminPage';
import AdminLoginPage from './pages/AdminLoginPage';
import { useAuthStore } from './store/authStore';
import { useLanguageStore } from './store/languageStore';
import { usePageViewTracking } from './hooks/useAnalytics';

function DraggableFab() {
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const dragRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const hasMoved = useRef(false);
  const startPos = useRef({ x: 0, y: 0 });
  const startOffset = useRef({ x: 0, y: 0 });

  const clamp = useCallback((x: number, y: number) => {
    const el = dragRef.current;
    if (!el) return { x, y };
    const rect = el.getBoundingClientRect();
    const maxX = window.innerWidth - rect.width;
    const maxY = window.innerHeight - rect.height;
    return {
      x: Math.max(0, Math.min(x, maxX)),
      y: Math.max(0, Math.min(y, maxY)),
    };
  }, []);

  const getEventPos = (e: React.TouchEvent | React.MouseEvent | TouchEvent | MouseEvent) => {
    if ('touches' in e) {
      const t = e.touches[0] || (e as TouchEvent).changedTouches[0];
      return { x: t.clientX, y: t.clientY };
    }
    return { x: (e as MouseEvent).clientX, y: (e as MouseEvent).clientY };
  };

  const onStart = useCallback((e: React.TouchEvent | React.MouseEvent) => {
    dragging.current = true;
    hasMoved.current = false;
    const ep = getEventPos(e);
    startPos.current = ep;
    const el = dragRef.current!;
    const rect = el.getBoundingClientRect();
    startOffset.current = { x: ep.x - rect.left, y: ep.y - rect.top };
  }, []);

  useEffect(() => {
    const onMove = (e: TouchEvent | MouseEvent) => {
      if (!dragging.current) return;
      const ep = getEventPos(e);
      const dx = ep.x - startPos.current.x;
      const dy = ep.y - startPos.current.y;
      if (!hasMoved.current && Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
      hasMoved.current = true;
      e.preventDefault();
      const clamped = clamp(ep.x - startOffset.current.x, ep.y - startOffset.current.y);
      setPos(clamped);
    };
    const onEnd = () => { dragging.current = false; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onEnd);
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onEnd);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
    };
  }, [clamp]);

  // Set initial position (bottom-right)
  useEffect(() => {
    const el = dragRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setPos({ x: window.innerWidth - rect.width - 24, y: window.innerHeight - rect.height - 24 });
  }, []);

  const handleClick = (e: React.MouseEvent) => {
    if (hasMoved.current) {
      e.preventDefault();
    }
  };

  return (
    <div
      ref={dragRef}
      onMouseDown={onStart}
      onTouchStart={onStart}
      style={{ position: 'fixed', left: pos.x, top: pos.y, zIndex: 50, touchAction: 'none', cursor: 'grab' }}
    >
      <a
        href="https://advancedvoiceagent.xappy.io/?language=Hindi&type=legalAdviser"
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleClick}
        className="fab-voice flex items-center gap-2 pl-3.5 pr-4 py-2.5 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-full shadow-lg shadow-amber-500/30 hover:shadow-xl hover:shadow-amber-500/40 transition-shadow duration-300 group select-none"
        draggable={false}
      >
        <span className="fab-ring absolute inset-0 rounded-full border-2 border-amber-400/60" aria-hidden="true" />
        <span className="fab-ring-delay absolute inset-0 rounded-full border-2 border-amber-400/40" aria-hidden="true" />
        <span className="relative w-8 h-8 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm">
          <svg className="w-4 h-4 text-white fab-mic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>
        </span>
        <span className="text-sm font-semibold whitespace-nowrap">Ask AI Legal Guru</span>
      </a>
    </div>
  );
}

/** Invisible component that logs page_view + screen_view on every route change. */
function AnalyticsTracker() {
  usePageViewTracking();
  return null;
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function AdminProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user } = useAuthStore();
  if (!isAuthenticated || !user?.is_admin) {
    const loginPath = isAdminDomain ? '/login' : '/admin/login';
    return <Navigate to={loginPath} replace />;
  }
  return <>{children}</>;
}

const isAdminDomain = window.location.hostname.startsWith('adminlegalguru');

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

  // Admin-only app on adminlegalguru.xappy.io
  if (isAdminDomain) {
    return (
      <ErrorBoundary>
        <ToastProvider>
          <BrowserRouter>
            <AnalyticsTracker />
            <Routes>
              <Route path="/login" element={<AdminLoginPage />} />
              <Route path="/" element={<AdminProtectedRoute><AdminPage /></AdminProtectedRoute>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </ToastProvider>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <ToastProvider>
        <BrowserRouter>
          <AnalyticsTracker />
          <Routes>
            {/* Admin — standalone layout, no site header/footer */}
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route path="/admin/*" element={<AdminProtectedRoute><AdminPage /></AdminProtectedRoute>} />

            {/* Public site */}
            <Route element={<PageLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/legal" element={<LegalKnowledgePage />} />
              <Route path="/legal/:id" element={<SectionDetailPage />} />
              <Route path="/chat" element={<ChatPage />} />
              <Route path="/case-analysis" element={<CaseAnalysisPage />} />
              <Route path="/lawyers" element={<ProtectedRoute><LawyerDirectoryPage /></ProtectedRoute>} />
              <Route path="/lawyers/:id" element={<ProtectedRoute><LawyerProfilePage /></ProtectedRoute>} />
              <Route path="/documents" element={<ProtectedRoute><DocumentsPage /></ProtectedRoute>} />
              <Route path="/documents/:id" element={<ProtectedRoute><DocumentFillPage /></ProtectedRoute>} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/tools" element={<ToolsPage />} />
              <Route path="/tools/limitation-calculator" element={<LimitationCalculatorPage />} />
              <Route path="/tools/court-fee-calculator" element={<CourtFeeCalculatorPage />} />
              <Route path="/tools/rti-generator" element={<RTIGeneratorPage />} />
              <Route path="/tools/transition-guide" element={<TransitionGuidePage />} />
              <Route path="/tools/contract-scanner" element={<ContractScannerPage />} />
              <Route path="/tools/fir-scanner" element={<FIRScannerPage />} />
              <Route path="/tools/courtroom-script" element={<CourtroomScriptPage />} />
              <Route path="/case-diary" element={<CaseDiaryPage />} />
              <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
              <Route path="/support" element={<SupportPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>

          <DraggableFab />
        </BrowserRouter>
      </ToastProvider>
    </ErrorBoundary>
  );
}
