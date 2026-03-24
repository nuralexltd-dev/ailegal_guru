import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Filter, ChevronLeft, ChevronRight, Scale, X, SlidersHorizontal } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getSections, getCategories } from '../services/api';
import { useLanguageStore } from '../store/languageStore';
import { logCustomEvent } from '../services/firebase';
import type { LegalSection, Category, PaginatedResponse } from '../types';
import { LAW_CODES } from '../utils/constants';
import { CardSkeleton } from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';

export default function LegalKnowledgePage() {
  const { t } = useTranslation(['legal', 'common']);
  const language = useLanguageStore((s) => s.language);
  const [searchParams, setSearchParams] = useSearchParams();
  const [sections, setSections] = useState<PaginatedResponse<LegalSection> | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const lawCode = searchParams.get('law_code') || '';
  const categorySlug = searchParams.get('category') || '';
  const page = parseInt(searchParams.get('page') || '1');

  useEffect(() => {
    getCategories().then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params: Record<string, unknown> = { page, size: 20 };
    if (lawCode) params.law_code = lawCode;
    if (categorySlug) params.category_slug = categorySlug;
    if (searchParams.get('search')) params.search = searchParams.get('search');
    if (language && language !== 'en') params.language = language;
    getSections(params).then(setSections).catch(() => {}).finally(() => setLoading(false));
  }, [lawCode, categorySlug, page, searchParams, language]);

  const updateParam = (key: string, value: string) => {
    const p = new URLSearchParams(searchParams);
    if (value) p.set(key, value); else p.delete(key);
    // Only reset to page 1 when changing filters, not when changing page itself
    if (key !== 'page') p.set('page', '1');
    setSearchParams(p);
  };

  const clearFilters = () => {
    setSearchParams({});
    setSearch('');
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    // GA4: Track search queries with law code filter and language
    if (search.trim()) {
      logCustomEvent('search', { search_term: search, law_code: lawCode || 'All', language });
    }
    updateParam('search', search);
  };

  const hasFilters = !!lawCode || !!categorySlug || !!searchParams.get('search');

  const FilterSidebar = () => (
    <div className="space-y-5">
      <div>
        <h3 className="font-semibold text-sm text-gray-900 mb-2.5">{t('knowledgeBase.lawCode')}</h3>
        <div className="space-y-1">
          <button onClick={() => updateParam('law_code', '')} className={`block w-full text-start px-3 py-2 rounded-lg text-sm font-medium transition-colors ${!lawCode ? 'bg-brand-100 text-brand-800' : 'text-gray-600 hover:bg-gray-100'}`}>
            {t('knowledgeBase.allCodes')}
          </button>
          {LAW_CODES.map(c => (
            <button key={c.value} onClick={() => updateParam('law_code', c.value)} className={`block w-full text-start px-3 py-2 rounded-lg text-sm font-medium transition-colors ${lawCode === c.value ? 'bg-brand-100 text-brand-800' : 'text-gray-600 hover:bg-gray-100'}`}>
              {t(`common:${c.labelKey}`)}
            </button>
          ))}
        </div>
      </div>
      {categories.length > 0 && (
        <div>
          <h3 className="font-semibold text-sm text-gray-900 mb-2.5">{t('knowledgeBase.categories')}</h3>
          <div className="space-y-1 max-h-64 overflow-auto custom-scrollbar">
            <button onClick={() => updateParam('category', '')} className={`block w-full text-start px-3 py-2 rounded-lg text-sm font-medium transition-colors ${!categorySlug ? 'bg-brand-100 text-brand-800' : 'text-gray-600 hover:bg-gray-100'}`}>
              {t('knowledgeBase.allCategories')}
            </button>
            {categories.map(c => (
              <button key={c.slug} onClick={() => updateParam('category', c.slug)} className={`block w-full text-start px-3 py-2 rounded-lg text-sm font-medium transition-colors ${categorySlug === c.slug ? 'bg-brand-100 text-brand-800' : 'text-gray-600 hover:bg-gray-100'}`}>
                {c.name}
              </button>
            ))}
          </div>
        </div>
      )}
      {hasFilters && (
        <button onClick={clearFilters} className="w-full flex items-center justify-center gap-2 py-2.5 text-sm font-medium text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition-colors">
          <X className="w-4 h-4" /> {t('common:filters.clearAll')}
        </button>
      )}
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
            <Scale className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-serif font-bold text-gray-900">{t('knowledgeBase.title')}</h1>
            <p className="text-gray-500 text-sm hidden sm:block">{t('knowledgeBase.subtitle')}</p>
          </div>
        </div>
        <button
          onClick={() => setShowMobileFilters(true)}
          className="lg:hidden flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
        >
          <SlidersHorizontal className="w-4 h-4" /> {t('common:filters.title')}
          {hasFilters && <span className="w-2 h-2 rounded-full bg-brand-500" />}
        </button>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-64 shrink-0">
          <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm sticky top-24">
            <h3 className="font-semibold text-sm text-gray-900 mb-4 flex items-center gap-2">
              <Filter className="w-4 h-4 text-brand-600" /> {t('common:filters.title')}
            </h3>
            <FilterSidebar />
          </div>
        </aside>

        {/* Mobile Sidebar Overlay */}
        {showMobileFilters && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-black/40" onClick={() => setShowMobileFilters(false)} />
            <div className="absolute end-0 top-0 h-full w-80 max-w-[85vw] bg-white p-6 shadow-xl animate-slide-in overflow-auto">
              <div className="flex items-center justify-between mb-6">
                <h2 className="font-semibold text-lg">{t('common:filters.title')}</h2>
                <button onClick={() => setShowMobileFilters(false)} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <FilterSidebar />
            </div>
          </div>
        )}

        {/* Main Content */}
        <div className="flex-1 min-w-0">
          <form onSubmit={handleSearch} className="mb-6 flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={t('knowledgeBase.searchPlaceholder')}
                className="w-full ps-10 pe-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 transition-all placeholder:text-gray-400"
              />
            </div>
            <button type="submit" className="bg-brand-600 text-white px-6 py-3 rounded-xl font-medium hover:bg-brand-700 transition-colors shadow-sm">
              {t('knowledgeBase.search')}
            </button>
          </form>

          {/* Active filter chips */}
          {hasFilters && (
            <div className="flex flex-wrap gap-2 mb-4">
              {lawCode && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg text-sm font-medium">
                  {LAW_CODES.find(c => c.value === lawCode) ? t(`common:${LAW_CODES.find(c => c.value === lawCode)!.labelKey}`) : lawCode}
                  <button onClick={() => updateParam('law_code', '')} className="hover:text-blue-900"><X className="w-3.5 h-3.5" /></button>
                </span>
              )}
              {categorySlug && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-violet-50 text-violet-700 rounded-lg text-sm font-medium">
                  {categories.find(c => c.slug === categorySlug)?.name || categorySlug}
                  <button onClick={() => updateParam('category', '')} className="hover:text-violet-900"><X className="w-3.5 h-3.5" /></button>
                </span>
              )}
              {searchParams.get('search') && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand-50 text-brand-700 rounded-lg text-sm font-medium">
                  "{searchParams.get('search')}"
                  <button onClick={() => { updateParam('search', ''); setSearch(''); }} className="hover:text-brand-900"><X className="w-3.5 h-3.5" /></button>
                </span>
              )}
            </div>
          )}

          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)}
            </div>
          ) : !sections || sections.items.length === 0 ? (
            <EmptyState
              icon={Scale}
              title={t('knowledgeBase.noSections')}
              description={hasFilters ? t('knowledgeBase.noSectionsFiltered') : t('knowledgeBase.noSectionsDefault')}
              action={hasFilters ? (
                <button onClick={clearFilters} className="text-sm font-medium text-brand-600 hover:text-brand-700">
                  {t('knowledgeBase.clearAllFilters')}
                </button>
              ) : undefined}
            />
          ) : (
            <>
              <p className="text-sm text-gray-500 mb-4 font-medium">
                {t('common:pagination.showing', { from: (page - 1) * 20 + 1, to: Math.min(page * 20, sections.total), total: sections.total })}
              </p>
              <div className="space-y-3">
                {sections.items.map((s, i) => (
                  <Link
                    key={s.id}
                    to={`/legal/${s.id}`}
                    className="block bg-white rounded-2xl p-5 border border-gray-100 hover:border-brand-200 hover:shadow-md transition-all duration-200 animate-fade-in group"
                    style={{ animationDelay: `${i * 30}ms` }}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-md
                            ${s.law_code === 'BNS' ? 'bg-blue-100 text-blue-700'
                            : s.law_code === 'IPC' ? 'bg-amber-100 text-amber-700'
                            : 'bg-emerald-100 text-emerald-700'}`}>
                            {s.law_code}
                          </span>
                          <span className="text-sm text-gray-500 font-medium">{t('knowledgeBase.section')} {s.section_number}</span>
                          {s.chapter && <span className="text-xs text-gray-400 hidden sm:inline">&middot; {s.chapter}</span>}
                        </div>
                        <h3 className="font-semibold text-gray-900 group-hover:text-brand-700 transition-colors">{s.title}</h3>
                        {s.simplified_text && (
                          <p className="text-sm text-gray-500 mt-1.5 line-clamp-2 leading-relaxed">{s.simplified_text}</p>
                        )}
                      </div>
                      {s.is_bailable !== null && s.is_bailable !== undefined && (
                        <span className={`shrink-0 px-2.5 py-1 text-xs font-semibold rounded-lg ${s.is_bailable ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                          {s.is_bailable ? t('common:bailable') : t('common:nonBailable')}
                        </span>
                      )}
                    </div>
                  </Link>
                ))}
              </div>

              {sections.pages > 1 && (
                <div className="flex justify-center items-center gap-2 mt-8">
                  <button
                    disabled={page <= 1}
                    onClick={() => updateParam('page', String(page - 1))}
                    className="p-2.5 rounded-xl hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    aria-label={t('common:pagination.previous')}
                  >
                    <ChevronLeft className="w-5 h-5 rtl:-scale-x-100" />
                  </button>
                  {Array.from({ length: Math.min(sections.pages, 5) }, (_, i) => {
                    const pageNum = page <= 3 ? i + 1 : page + i - 2;
                    if (pageNum < 1 || pageNum > sections.pages) return null;
                    return (
                      <button
                        key={pageNum}
                        onClick={() => updateParam('page', String(pageNum))}
                        className={`w-10 h-10 rounded-xl text-sm font-medium transition-colors ${pageNum === page ? 'bg-brand-600 text-white shadow-sm' : 'text-gray-600 hover:bg-gray-100'}`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                  <button
                    disabled={page >= sections.pages}
                    onClick={() => updateParam('page', String(page + 1))}
                    className="p-2.5 rounded-xl hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    aria-label={t('common:pagination.next')}
                  >
                    <ChevronRight className="w-5 h-5 rtl:-scale-x-100" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
