import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, FolderOpen, ChevronRight, FileCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getTemplates } from '../services/api';
import type { DocumentTemplate } from '../types';
import { CardSkeleton } from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';

const CATEGORY_COLORS: Record<string, { icon: string; border: string; badge: string }> = {
  default: { icon: 'bg-brand-100 text-brand-700', border: 'border-brand-200', badge: 'bg-brand-50 text-brand-700' },
};

function getCategoryStyle(category: string) {
  return CATEGORY_COLORS[category] || CATEGORY_COLORS.default;
}

function TemplateSkeleton() {
  return (
    <div className="space-y-10">
      {Array.from({ length: 2 }).map((_, gi) => (
        <div key={gi}>
          <div className="flex items-center gap-2 mb-4">
            <div className="skeleton h-5 w-5 rounded" />
            <div className="skeleton h-6 w-40" />
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, i) => <CardSkeleton key={i} />)}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function DocumentsPage() {
  const { t } = useTranslation(['documents', 'common']);
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('');

  useEffect(() => {
    getTemplates().then(setTemplates).catch(() => {}).finally(() => setLoading(false));
  }, []);

  // Group by category
  const grouped = templates.reduce<Record<string, DocumentTemplate[]>>((acc, t) => {
    (acc[t.category] = acc[t.category] || []).push(t);
    return acc;
  }, {});

  const categoryNames = Object.keys(grouped);

  const filteredGrouped = selectedCategory
    ? { [selectedCategory]: grouped[selectedCategory] || [] }
    : grouped;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 bg-brand-50 rounded-xl flex items-center justify-center">
          <FileText className="w-5 h-5 text-brand-600" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-serif font-bold text-gray-900">{t('templates.title')}</h1>
          <p className="text-gray-500 text-sm hidden sm:block">{t('templates.subtitle')}</p>
        </div>
      </div>

      {/* Stats bar */}
      {!loading && templates.length > 0 && (
        <div className="mt-4 mb-6 flex flex-wrap items-center gap-3">
          <span className="text-sm text-gray-500 font-medium">
            {t('templates.statsLine', { count: templates.length, categories: categoryNames.length })}
          </span>
          <span className="text-gray-200">|</span>
          {/* Category quick filters */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedCategory('')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${!selectedCategory ? 'bg-brand-600 text-white shadow-sm' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              {t('common:all')}
            </button>
            {categoryNames.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(selectedCategory === cat ? '' : cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${selectedCategory === cat ? 'bg-brand-600 text-white shadow-sm' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <TemplateSkeleton />
      ) : templates.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={t('templates.noTemplates')}
          description={t('templates.noTemplatesDesc')}
        />
      ) : (
        <div className="space-y-10">
          {Object.entries(filteredGrouped).map(([category, items], gi) => {
            const style = getCategoryStyle(category);
            return (
              <div key={category} className="animate-fade-in" style={{ animationDelay: `${gi * 60}ms` }}>
                {/* Category Header */}
                <div className="flex items-center gap-2.5 mb-4">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${style.icon}`}>
                    <FolderOpen className="w-4 h-4" />
                  </div>
                  <h2 className="font-serif font-semibold text-lg text-gray-900">{category}</h2>
                  <span className="ms-1 px-2 py-0.5 text-xs font-medium bg-gray-100 text-gray-500 rounded-md">
                    {items.length}
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {items.map((tmpl, i) => (
                    <Link
                      key={tmpl.id}
                      to={`/documents/${tmpl.id}`}
                      className="group bg-white rounded-2xl p-5 border border-gray-100 hover:border-brand-200 hover:shadow-lg transition-all duration-200 animate-fade-in relative overflow-hidden"
                      style={{ animationDelay: `${(gi * 60) + (i * 40)}ms` }}
                    >
                      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-brand-400 to-brand-600 opacity-0 group-hover:opacity-100 transition-opacity" />

                      <div className="flex items-start justify-between gap-3">
                        <div className="w-11 h-11 rounded-xl bg-brand-50 flex items-center justify-center shrink-0 group-hover:bg-brand-100 transition-colors">
                          <FileCheck className="w-5 h-5 text-brand-600" />
                        </div>
                        <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium bg-gray-100 text-gray-500 rounded-md shrink-0">
                          {tmpl.placeholders.length} {tmpl.placeholders.length === 1 ? t('templates.field') : t('templates.fields')}
                        </span>
                      </div>

                      <h3 className="font-semibold text-gray-900 mt-3 mb-1 group-hover:text-brand-700 transition-colors leading-snug">
                        {tmpl.title}
                      </h3>
                      {tmpl.description && (
                        <p className="text-sm text-gray-500 line-clamp-2 leading-relaxed">{tmpl.description}</p>
                      )}

                      <div className="mt-4 flex items-center gap-1.5 text-xs font-medium text-brand-600 opacity-0 group-hover:opacity-100 transition-opacity">
                        {t('templates.fillTemplate')} <ChevronRight className="w-3 h-3 rtl:-scale-x-100" />
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
