import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Scale, MessageSquare, Users, FileText, Search, LogIn, LogOut, Menu, X, Moon, Sun } from 'lucide-react';
import { useState, useRef, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import { unifiedSearch } from '../../services/api';
import type { SearchResults } from '../../types';
import LanguageSelector from './LanguageSelector';

const navIcons = {
  '/legal': Scale,
  '/chat': MessageSquare,
  '/lawyers': Users,
  '/documents': FileText,
};

const navKeys = [
  { to: '/legal', key: 'nav.laws' },
  { to: '/chat', key: 'nav.aiChat' },
  { to: '/lawyers', key: 'nav.lawyers' },
  { to: '/documents', key: 'nav.documents' },
];

export default function Header() {
  const { t } = useTranslation('common');
  const { isAuthenticated, user, logout } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResults | null>(null);
  const [showSearch, setShowSearch] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setMobileSearchOpen(false);
  }, [location.pathname]);

  // Click outside to close search
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSearch(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  // Debounced search
  const handleSearch = useCallback((q: string) => {
    setSearchQuery(q);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (q.length < 2) { setSearchResults(null); setShowSearch(false); return; }
    debounceRef.current = setTimeout(async () => {
      try {
        const results = await unifiedSearch(q);
        setSearchResults(results);
        setShowSearch(true);
      } catch { setSearchResults(null); }
    }, 300);
  }, []);

  const handleResultClick = (type: string, id: string) => {
    setShowSearch(false);
    setSearchQuery('');
    setMobileSearchOpen(false);
    if (type === 'section') navigate(`/legal/${id}`);
    else if (type === 'lawyer') navigate(`/lawyers/${id}`);
    else if (type === 'template') navigate(`/documents/${id}`);
  };

  const allResults = searchResults
    ? [...searchResults.sections, ...searchResults.lawyers, ...searchResults.templates]
    : [];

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

          {/* Desktop Search */}
          <div ref={searchRef} className="hidden md:flex relative flex-1 max-w-md mx-6">
            <div className="relative w-full">
              <Search className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder={t('search.placeholder')}
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                onFocus={() => searchQuery.length >= 2 && setShowSearch(true)}
                className="w-full ps-10 pe-4 py-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-600 rounded-xl text-sm dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 focus:bg-white dark:focus:bg-slate-700 transition-all placeholder:text-gray-400 dark:placeholder:text-gray-500"
              />
              {showSearch && allResults.length > 0 && (
                <div className="absolute top-full mt-2 w-full bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 rounded-xl shadow-xl max-h-80 overflow-auto animate-fade-in">
                  {allResults.map((r) => (
                    <button
                      key={r.id + r.type}
                      onMouseDown={() => handleResultClick(r.type, r.id)}
                      className="w-full text-start px-4 py-3 hover:bg-brand-50 text-sm border-b border-gray-50 last:border-0 flex items-center gap-3 transition-colors"
                    >
                      <span className={`inline-block px-2 py-0.5 text-[10px] font-semibold rounded-md uppercase tracking-wide
                        ${r.type === 'section' ? 'bg-blue-100 text-blue-700' : r.type === 'lawyer' ? 'bg-emerald-100 text-emerald-700' : 'bg-orange-100 text-orange-700'}`}>
                        {t(`search.${r.type}`)}
                      </span>
                      <span className="truncate text-gray-700 dark:text-gray-200">{r.title}</span>
                    </button>
                  ))}
                </div>
              )}
              {showSearch && searchQuery.length >= 2 && allResults.length === 0 && (
                <div className="absolute top-full mt-2 w-full bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 rounded-xl shadow-xl p-6 text-center animate-fade-in">
                  <p className="text-sm text-gray-500">{t('search.noResults', { query: searchQuery })}</p>
                </div>
              )}
            </div>
          </div>

          {/* Desktop Nav */}
          <nav className="hidden lg:flex items-center gap-1">
            {navKeys.map((link) => {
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
              onClick={() => { setMobileSearchOpen(!mobileSearchOpen); setMobileMenuOpen(false); }}
              className="p-2.5 text-gray-600 hover:text-brand-700 rounded-xl hover:bg-brand-50 transition-colors"
              aria-label="Search"
            >
              <Search className="w-5 h-5" />
            </button>
            <button
              onClick={() => { setMobileMenuOpen(!mobileMenuOpen); setMobileSearchOpen(false); }}
              className="p-2.5 text-gray-600 hover:text-brand-700 rounded-xl hover:bg-brand-50 transition-colors"
              aria-label="Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Search */}
      {mobileSearchOpen && (
        <div className="lg:hidden border-t border-gray-100 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 animate-fade-in">
          <div className="relative">
            <Search className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder={t('search.placeholder')}
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              autoFocus
              className="w-full ps-10 pe-4 py-3 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-600 rounded-xl text-sm dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 dark:placeholder:text-gray-500"
            />
          </div>
          {showSearch && allResults.length > 0 && (
            <div className="mt-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 rounded-xl shadow-lg max-h-60 overflow-auto">
              {allResults.map((r) => (
                <button
                  key={r.id + r.type}
                  onClick={() => handleResultClick(r.type, r.id)}
                  className="w-full text-start px-4 py-3 hover:bg-brand-50 text-sm border-b border-gray-50 last:border-0 flex items-center gap-3"
                >
                  <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-md uppercase
                    ${r.type === 'section' ? 'bg-blue-100 text-blue-700' : r.type === 'lawyer' ? 'bg-emerald-100 text-emerald-700' : 'bg-orange-100 text-orange-700'}`}>
                    {t(`search.${r.type}`)}
                  </span>
                  <span className="truncate">{r.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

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
