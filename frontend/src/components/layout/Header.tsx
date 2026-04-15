import { Link, useLocation } from 'react-router-dom';
import { Scale, MessageSquare, Users, FileText, LogIn, LogOut, Menu, X, Moon, Sun, Gavel, Wrench, Briefcase, ChevronDown } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import LanguageSelector from './LanguageSelector';

const navIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  '/legal': Scale,
  '/chat': MessageSquare,
  '/case-analysis': Gavel,
  '/tools': Wrench,
  '/case-diary': Briefcase,
  '/lawyers': Users,
  '/documents': FileText,
};

const navKeys = [
  { to: '/legal', key: 'nav.laws' },
  { to: '/chat', key: 'nav.aiChat' },
  { to: '/case-analysis', key: 'nav.caseAnalysis' },
  { to: '/tools', key: 'nav.tools' },
  { to: '/case-diary', key: 'nav.caseDiary' },
  { to: '/lawyers', key: 'nav.lawyers' },
  { to: '/documents', key: 'nav.documents' },
];

const primaryNavKeys = navKeys.filter((link) =>
  ['/legal', '/chat', '/tools', '/lawyers'].includes(link.to)
);

const overflowNavKeys = navKeys.filter((link) =>
  ['/case-analysis', '/case-diary', '/documents'].includes(link.to)
);

export default function Header() {
  const { t } = useTranslation('common');
  const { isAuthenticated, user, logout } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setMoreMenuOpen(false);
  }, [location.pathname]);

  // Click outside to close menus
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const isActive = (path: string) => location.pathname.startsWith(path);

  return (
    <header className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-gray-200/80 dark:border-slate-700/60 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="w-9 h-9 bg-gradient-to-br from-brand-600 to-brand-800 rounded-xl flex items-center justify-center shadow-sm group-hover:shadow-md transition-shadow">
              <Scale className="w-5 h-5 text-white" />
            </div>
            <span className="font-serif font-bold text-xl text-gray-900 dark:text-white hidden sm:block">{t('appName')}</span>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden lg:flex items-center gap-1">
            {primaryNavKeys.map((link) => {
              const Icon = navIcons[link.to as keyof typeof navIcons];
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-xl transition-all duration-200
                    ${isActive(link.to)
                      ? 'bg-brand-50 text-brand-700 shadow-sm'
                      : 'text-gray-600 hover:text-brand-700 hover:bg-brand-50/60'
                    }`}
                >
                  <Icon className="w-4 h-4" />
                  {t(link.key)}
                </Link>
              );
            })}
            <div ref={moreMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setMoreMenuOpen((open) => !open)}
                className={`flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-xl transition-all duration-200
                  ${overflowNavKeys.some((link) => isActive(link.to))
                    ? 'bg-brand-50 text-brand-700 shadow-sm'
                    : 'text-gray-600 hover:text-brand-700 hover:bg-brand-50/60'
                  }`}
                aria-expanded={moreMenuOpen}
                aria-haspopup="menu"
              >
                <Briefcase className="w-4 h-4" />
                {t('explore')}
                <ChevronDown className={`w-4 h-4 transition-transform ${moreMenuOpen ? 'rotate-180' : ''}`} />
              </button>
              {moreMenuOpen && (
                <div className="absolute top-full right-0 mt-2 w-56 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 rounded-xl shadow-xl p-2 animate-fade-in">
                  {overflowNavKeys.map((link) => {
                    const Icon = navIcons[link.to as keyof typeof navIcons];
                    return (
                      <Link
                        key={link.to}
                        to={link.to}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors
                          ${isActive(link.to)
                            ? 'bg-brand-50 text-brand-700'
                            : 'text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-slate-700'
                          }`}
                      >
                        <Icon className="w-4 h-4" />
                        {t(link.key)}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
            <LanguageSelector />
            <button
              onClick={toggleTheme}
              className="p-2 text-gray-500 hover:text-brand-600 rounded-xl hover:bg-brand-50/60 transition-colors dark:text-gray-400 dark:hover:text-amber-400 dark:hover:bg-slate-700"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <div className="w-px h-6 bg-gray-200 dark:bg-slate-600 mx-2" />
            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-brand-100 flex items-center justify-center text-brand-700 font-semibold text-sm">
                  {user?.full_name?.charAt(0) || 'U'}
                </div>
                <button
                  onClick={logout}
                  className="p-2 text-gray-400 hover:text-red-500 rounded-lg hover:bg-red-50 transition-colors"
                  aria-label={t('auth.logout')}
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium bg-brand-600 text-white rounded-xl hover:bg-brand-700 transition-colors shadow-sm hover:shadow-md"
              >
                <LogIn className="w-4 h-4" /> {t('auth.login')}
              </Link>
            )}
          </nav>

          {/* Mobile buttons */}
          <div className="flex items-center gap-1 lg:hidden">
            <button
              onClick={toggleTheme}
              className="p-2.5 text-gray-600 hover:text-brand-700 rounded-xl hover:bg-brand-50 transition-colors dark:text-gray-400 dark:hover:text-amber-400"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <LanguageSelector />
            <button
              onClick={() => { setMobileMenuOpen(!mobileMenuOpen); }}
              className="p-2.5 text-gray-600 hover:text-brand-700 rounded-xl hover:bg-brand-50 transition-colors"
              aria-label="Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-gray-100 dark:border-slate-700 bg-white dark:bg-slate-900 animate-fade-in">
          <nav className="px-4 py-3 space-y-1">
            {navKeys.map((link) => {
              const Icon = navIcons[link.to as keyof typeof navIcons];
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors
                    ${isActive(link.to) ? 'bg-brand-50 text-brand-700' : 'text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-slate-800'}`}
                >
                  <Icon className="w-5 h-5" />
                  {t(link.key)}
                </Link>
              );
            })}
            <div className="border-t border-gray-100 pt-2 mt-2">
              {isAuthenticated ? (
                <div className="flex items-center justify-between px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-brand-100 flex items-center justify-center text-brand-700 font-semibold text-sm">
                      {user?.full_name?.charAt(0) || 'U'}
                    </div>
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-200">{user?.full_name}</span>
                  </div>
                  <button onClick={logout} className="text-sm text-red-600 font-medium">{t('auth.logout')}</button>
                </div>
              ) : (
                <Link to="/login" className="flex items-center justify-center gap-2 mx-4 py-3 bg-brand-600 text-white rounded-xl text-sm font-medium hover:bg-brand-700 transition-colors">
                  <LogIn className="w-4 h-4" /> {t('auth.loginRegister')}
                </Link>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
