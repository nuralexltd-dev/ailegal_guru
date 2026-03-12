import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Users, MapPin, Star, ChevronLeft, ChevronRight, Filter, Search,
  X, SlidersHorizontal, BadgeCheck, Briefcase,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getLawyers, getSpecializations, getCities } from '../services/api';
import type { Lawyer, Specialization, PaginatedResponse } from '../types';
import { LawyerCardSkeleton } from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';

const EXPERIENCE_VALUES = ['', '5', '10', '20'];

const SPEC_COLORS = [
  'bg-blue-50 text-blue-700',
  'bg-violet-50 text-violet-700',
  'bg-emerald-50 text-emerald-700',
  'bg-rose-50 text-rose-700',
  'bg-cyan-50 text-cyan-700',
  'bg-amber-50 text-amber-700',
];

function getSpecColor(index: number) {
  return SPEC_COLORS[index % SPEC_COLORS.length];
}

export default function LawyerDirectoryPage() {
  const { t } = useTranslation(['lawyers', 'common']);
  const [searchParams, setSearchParams] = useSearchParams();
  const [lawyers, setLawyers] = useState<PaginatedResponse<Lawyer> | null>(null);
  const [specializations, setSpecializations] = useState<Specialization[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const city = searchParams.get('city') || '';
  const spec = searchParams.get('specialization') || '';
  const minExp = searchParams.get('min_experience') || '';
  const page = parseInt(searchParams.get('page') || '1');

  useEffect(() => {
    getSpecializations().then(setSpecializations).catch(() => {});
    getCities().then(setCities).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params: Record<string, unknown> = { page, size: 12 };
    if (city) params.city = city;
    if (spec) params.specialization = spec;
    if (minExp) params.min_experience = parseInt(minExp);
    if (searchParams.get('search')) params.search = searchParams.get('search');
    getLawyers(params).then(setLawyers).catch(() => {}).finally(() => setLoading(false));
  }, [city, spec, minExp, page, searchParams]);

  const updateParam = (key: string, value: string) => {
    const p = new URLSearchParams(searchParams);
    if (value) p.set(key, value); else p.delete(key);
    p.set('page', '1');
    setSearchParams(p);
  };

  const clearFilters = () => {
    setSearchParams({});
    setSearch('');
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    updateParam('search', search);
  };

  const hasFilters = !!city || !!spec || !!minExp || !!searchParams.get('search');

  const FilterSidebar = () => (
    <div className="space-y-5">
      {/* Specialization */}
      <div>
        <h3 className="font-semibold text-sm text-gray-900 mb-2.5">{t('directory.specialization')}</h3>
        <div className="space-y-1 max-h-56 overflow-auto custom-scrollbar">
          <button
            onClick={() => updateParam('specialization', '')}
            className={`block w-full text-start px-3 py-2 rounded-lg text-sm font-medium transition-colors ${!spec ? 'bg-brand-100 text-brand-800' : 'text-gray-600 hover:bg-gray-100'}`}
          >
            {t('directory.allSpecializations')}
          </button>
          {specializations.map(s => (
            <button
              key={s.slug}
              onClick={() => updateParam('specialization', s.slug)}
              className={`block w-full text-start px-3 py-2 rounded-lg text-sm font-medium transition-colors ${spec === s.slug ? 'bg-brand-100 text-brand-800' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>

      {/* City */}
      {cities.length > 0 && (
        <div>
          <h3 className="font-semibold text-sm text-gray-900 mb-2.5">{t('directory.city')}</h3>
          <div className="space-y-1 max-h-48 overflow-auto custom-scrollbar">
            <button
              onClick={() => updateParam('city', '')}
              className={`block w-full text-start px-3 py-2 rounded-lg text-sm font-medium transition-colors ${!city ? 'bg-brand-100 text-brand-800' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              {t('directory.allCities')}
            </button>
            {cities.map(c => (
              <button
                key={c}
                onClick={() => updateParam('city', c)}
                className={`block w-full text-start px-3 py-2 rounded-lg text-sm font-medium transition-colors ${city === c ? 'bg-brand-100 text-brand-800' : 'text-gray-600 hover:bg-gray-100'}`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Experience */}
      <div>
        <h3 className="font-semibold text-sm text-gray-900 mb-2.5">{t('directory.experience')}</h3>
        <div className="space-y-1">
          {EXPERIENCE_VALUES.map(val => (
            <button
              key={val}
              onClick={() => updateParam('min_experience', val)}
              className={`block w-full text-start px-3 py-2 rounded-lg text-sm font-medium transition-colors ${minExp === val ? 'bg-brand-100 text-brand-800' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              {val === '' ? t('directory.anyExperience') : t('directory.yearsPlus', { years: val })}
            </button>
          ))}
        </div>
      </div>

      {hasFilters && (
        <button
          onClick={clearFilters}
          className="w-full flex items-center justify-center gap-2 py-2.5 text-sm font-medium text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition-colors"
        >
          <X className="w-4 h-4" /> {t('common:filters.clearAll')}
        </button>
      )}
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-brand-50 rounded-xl flex items-center justify-center">
            <Users className="w-5 h-5 text-brand-600" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-serif font-bold text-gray-900">{t('directory.title')}</h1>
            <p className="text-gray-500 text-sm hidden sm:block">{t('directory.subtitle')}</p>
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

      {/* Disclaimer */}
      <div className="mb-6 px-4 py-2.5 bg-brand-50 border border-brand-100 rounded-xl">
        <p className="text-xs text-brand-800 font-medium">{t('common:disclaimer.lawyerDisclaimer')}</p>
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
          {/* Search Bar */}
          <form onSubmit={handleSearch} className="mb-6 flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={t('directory.searchPlaceholder')}
                className="w-full ps-10 pe-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 transition-all placeholder:text-gray-400"
              />
            </div>
            <button
              type="submit"
              className="bg-brand-600 text-white px-6 py-3 rounded-xl font-medium hover:bg-brand-700 transition-colors shadow-sm"
            >
              {t('directory.search')}
            </button>
          </form>

          {/* Active filter chips */}
          {hasFilters && (
            <div className="flex flex-wrap gap-2 mb-4">
              {spec && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-violet-50 text-violet-700 rounded-lg text-sm font-medium">
                  {specializations.find(s => s.slug === spec)?.name || spec}
                  <button onClick={() => updateParam('specialization', '')} className="hover:text-violet-900"><X className="w-3.5 h-3.5" /></button>
                </span>
              )}
              {city && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg text-sm font-medium">
                  <MapPin className="w-3 h-3" /> {city}
                  <button onClick={() => updateParam('city', '')} className="hover:text-blue-900"><X className="w-3.5 h-3.5" /></button>
                </span>
              )}
              {minExp && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-lg text-sm font-medium">
                  <Briefcase className="w-3 h-3" /> {t('directory.yearsPlus', { years: minExp })}
                  <button onClick={() => updateParam('min_experience', '')} className="hover:text-emerald-900"><X className="w-3.5 h-3.5" /></button>
                </span>
              )}
              {searchParams.get('search') && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand-50 text-brand-700 rounded-lg text-sm font-medium">
                  &quot;{searchParams.get('search')}&quot;
                  <button onClick={() => { updateParam('search', ''); setSearch(''); }} className="hover:text-brand-900"><X className="w-3.5 h-3.5" /></button>
                </span>
              )}
            </div>
          )}

          {loading ? (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => <LawyerCardSkeleton key={i} />)}
            </div>
          ) : !lawyers || lawyers.items.length === 0 ? (
            <EmptyState
              icon={Users}
              title={t('directory.noLawyers')}
              description={hasFilters ? t('directory.noLawyersFiltered') : t('directory.noLawyersDefault')}
              action={hasFilters ? (
                <button onClick={clearFilters} className="text-sm font-medium text-brand-600 hover:text-brand-700">
                  {t('directory.clearAllFilters')}
                </button>
              ) : undefined}
            />
          ) : (
            <>
              <p className="text-sm text-gray-500 mb-4 font-medium">
                {t('common:pagination.showing', { from: (page - 1) * 12 + 1, to: Math.min(page * 12, lawyers.total), total: lawyers.total })}
              </p>
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {lawyers.items.map((l, i) => (
                  <Link
                    key={l.id}
                    to={`/lawyers/${l.id}`}
                    className="group bg-white rounded-2xl p-5 border border-gray-100 hover:border-brand-200 hover:shadow-lg transition-all duration-200 animate-fade-in"
                    style={{ animationDelay: `${i * 40}ms` }}
                  >
                    <div className="flex items-start gap-3.5">
                      {/* Gradient Avatar */}
                      <div className="relative shrink-0">
                        <div className="w-14 h-14 rounded-full bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center text-white font-bold text-lg shadow-md group-hover:shadow-brand-200 transition-shadow">
                          {l.name.charAt(0).toUpperCase()}
                        </div>
                        {l.bar_council_id && (
                          <div className="absolute -bottom-0.5 -right-0.5 w-5 h-5 bg-white rounded-full flex items-center justify-center shadow-sm">
                            <BadgeCheck className="w-4 h-4 text-blue-500" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold text-gray-900 truncate group-hover:text-brand-700 transition-colors">
                          {l.name}
                        </h3>
                        <p className="text-sm text-gray-500 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 shrink-0" /> {l.city}, {l.state}
                        </p>
                      </div>
                    </div>

                    {/* Specialization pills */}
                    {l.specializations.length > 0 && (
                      <div className="mt-3.5 flex flex-wrap gap-1.5">
                        {l.specializations.slice(0, 3).map((s, idx) => (
                          <span
                            key={s.id}
                            className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${getSpecColor(idx)}`}
                          >
                            {s.name}
                          </span>
                        ))}
                        {l.specializations.length > 3 && (
                          <span className="px-2.5 py-0.5 text-xs font-medium rounded-full bg-gray-100 text-gray-500">
                            +{l.specializations.length - 3}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Stats Row */}
                    <div className="mt-4 pt-3.5 border-t border-gray-50 flex items-center justify-between text-sm">
                      <span className="text-gray-600 font-medium flex items-center gap-1">
                        <Briefcase className="w-3.5 h-3.5 text-gray-400" />
                        {l.experience_years} {t('directory.yrs')}
                      </span>
                      {l.rating && (
                        <span className="flex items-center gap-1 font-semibold text-gray-700">
                          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                          {l.rating.toFixed(1)}
                        </span>
                      )}
                      {l.fee_range && (
                        <span className="text-gray-500 text-xs font-medium bg-gray-50 px-2 py-0.5 rounded-md">
                          {l.fee_range}
                        </span>
                      )}
                    </div>
                  </Link>
                ))}
              </div>

              {/* Pagination */}
              {lawyers.pages > 1 && (
                <div className="flex justify-center items-center gap-2 mt-8">
                  <button
                    disabled={page <= 1}
                    onClick={() => updateParam('page', String(page - 1))}
                    className="p-2.5 rounded-xl hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    aria-label={t('common:pagination.previous')}
                  >
                    <ChevronLeft className="w-5 h-5 rtl:-scale-x-100" />
                  </button>
                  {Array.from({ length: Math.min(lawyers.pages, 5) }, (_, i) => {
                    const pageNum = page <= 3 ? i + 1 : page + i - 2;
                    if (pageNum < 1 || pageNum > lawyers.pages) return null;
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
                    disabled={page >= lawyers.pages}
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
