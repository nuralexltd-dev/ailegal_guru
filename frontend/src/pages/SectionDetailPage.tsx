import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Scale, Shield, BookOpen, Gavel, ArrowRightLeft, Tag, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getSection } from '../services/api';
import { useLanguageStore } from '../store/languageStore';
import { logCustomEvent } from '../services/firebase';
import type { LegalSection } from '../types';
import { SectionDetailSkeleton } from '../components/ui/Skeleton';

export default function SectionDetailPage() {
  const { t } = useTranslation(['legal', 'common']);
  const language = useLanguageStore((s) => s.language);
  const { id } = useParams<{ id: string }>();
  const [section, setSection] = useState<LegalSection | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    getSection(id, language).then((s) => {
      setSection(s);
      // GA4: Track section detail view with law code metadata
      if (s) {
        logCustomEvent('select_content', {
          content_type: 'legal_section',
          item_id: s.id,
          law_code: s.law_code,
          section_number: s.section_number,
        });
      }
    }).catch(() => {}).finally(() => setLoading(false));
  }, [id, language]);

  if (loading) return <SectionDetailSkeleton />;

  if (!section) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center animate-fade-in">
        <div className="w-16 h-16 rounded-2xl bg-gray-100 flex items-center justify-center mx-auto mb-4">
          <Scale className="w-8 h-8 text-gray-400" />
        </div>
        <h2 className="text-xl font-semibold text-gray-700 mb-2">{t('detail.sectionNotFound')}</h2>
        <p className="text-gray-500 mb-6">{t('detail.sectionNotFoundDesc')}</p>
        <Link to="/legal" className="inline-flex items-center gap-2 text-brand-600 font-medium hover:text-brand-700">
          <ArrowLeft className="w-4 h-4 rtl:-scale-x-100" /> {t('detail.backToKnowledgeBase')}
        </Link>
      </div>
    );
  }

  const lawCodeColor = section.law_code === 'BNS' ? 'bg-blue-100 text-blue-700 border-blue-200'
    : section.law_code === 'IPC' ? 'bg-amber-100 text-amber-700 border-amber-200'
    : 'bg-emerald-100 text-emerald-700 border-emerald-200';

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:px-6 lg:px-8 animate-fade-in">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link to="/legal" className="hover:text-brand-600 transition-colors">{t('common:nav.laws')}</Link>
        <ChevronRight className="w-3.5 h-3.5 rtl:-scale-x-100" />
        <Link to={`/legal?law_code=${section.law_code}`} className="hover:text-brand-600 transition-colors">{section.law_code}</Link>
        <ChevronRight className="w-3.5 h-3.5 rtl:-scale-x-100" />
        <span className="text-gray-700 font-medium">{t('knowledgeBase.section')} {section.section_number}</span>
      </nav>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-brand-50 via-amber-50 to-orange-50 p-6 sm:p-8 border-b border-brand-100/50">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className={`px-3 py-1 text-xs font-bold rounded-lg border ${lawCodeColor}`}>{section.law_code}</span>
            <span className="text-sm text-gray-600 font-medium">{t('knowledgeBase.section')} {section.section_number}</span>
            {section.is_bailable !== null && section.is_bailable !== undefined && (
              <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-lg border ${section.is_bailable ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
                {section.is_bailable ? t('common:bailable') : t('common:nonBailable')}
              </span>
            )}
            {section.is_cognizable !== null && section.is_cognizable !== undefined && (
              <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-lg border ${section.is_cognizable ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-gray-50 text-gray-600 border-gray-200'}`}>
                {section.is_cognizable ? t('common:cognizable') : t('common:nonCognizable')}
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900">{section.title}</h1>
          {section.chapter && (
            <p className="text-sm text-gray-500 mt-2">{section.chapter}</p>
          )}
        </div>

        <div className="p-6 sm:p-8 space-y-8">
          {/* Simplified Explanation */}
          {section.simplified_text && (
            <div className="bg-blue-50 rounded-2xl p-5 sm:p-6 border border-blue-100/60">
              <h2 className="font-semibold text-sm text-blue-800 mb-2 flex items-center gap-2">
                <BookOpen className="w-4 h-4" /> {t('detail.simplifiedExplanation')}
              </h2>
              <p className="text-blue-900 leading-relaxed">{section.simplified_text}</p>
            </div>
          )}

          {/* Full Legal Text */}
          <div>
            <h2 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <Scale className="w-4 h-4 text-brand-600" /> {t('detail.fullLegalText')}
            </h2>
            <div className="bg-gray-50 rounded-xl p-5 border border-gray-100">
              <p className="text-gray-700 whitespace-pre-line leading-relaxed text-sm">{section.description}</p>
            </div>
          </div>

          {/* Punishment */}
          {section.punishment && (
            <div className="bg-red-50 rounded-2xl p-5 sm:p-6 border border-red-100/60">
              <h2 className="font-semibold text-sm text-red-800 mb-2 flex items-center gap-2">
                <Gavel className="w-4 h-4" /> {t('detail.punishment')}
              </h2>
              <p className="text-red-900 leading-relaxed">{section.punishment}</p>
            </div>
          )}

          {/* Equivalent Section */}
          {(section.bns_equivalent || section.ipc_equivalent) && (
            <div className="bg-gradient-to-r from-violet-50 to-indigo-50 rounded-2xl p-5 sm:p-6 border border-violet-100/60">
              <h2 className="font-semibold text-sm text-violet-800 mb-2 flex items-center gap-2">
                <ArrowRightLeft className="w-4 h-4" /> {t('detail.equivalentSection')}
              </h2>
              {section.bns_equivalent && (
                <p className="text-violet-900">
                  {t('detail.bnsEquivalent', { section: section.bns_equivalent })}
                </p>
              )}
              {section.ipc_equivalent && (
                <p className="text-violet-900">
                  {t('detail.ipcEquivalent', { section: section.ipc_equivalent })}
                </p>
              )}
            </div>
          )}

          {/* Categories */}
          {section.categories && section.categories.length > 0 && (
            <div>
              <h2 className="font-semibold text-gray-900 text-sm mb-3 flex items-center gap-2">
                <Tag className="w-4 h-4 text-brand-600" /> {t('detail.categories')}
              </h2>
              <div className="flex flex-wrap gap-2">
                {section.categories.map(c => (
                  <Link
                    key={c.id}
                    to={`/legal?category=${c.slug}`}
                    className="px-3.5 py-1.5 bg-brand-50 text-brand-700 rounded-full text-sm font-medium hover:bg-brand-100 transition-colors border border-brand-200/50"
                  >
                    {c.name}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Case Laws */}
          {section.case_laws && section.case_laws.length > 0 && (
            <div>
              <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <Shield className="w-4 h-4 text-brand-600" /> {t('detail.landmarkCaseLaws')}
              </h2>
              <div className="space-y-3">
                {section.case_laws.map(cl => (
                  <div key={cl.id} className="bg-gray-50 rounded-xl p-5 border border-gray-100 hover:border-brand-200 transition-colors">
                    <h3 className="font-semibold text-gray-900">{cl.case_name}</h3>
                    <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-gray-500">
                      {cl.citation && <span className="bg-gray-100 px-2 py-0.5 rounded">{cl.citation}</span>}
                      {cl.year && <span>{cl.year}</span>}
                      {cl.court && <span className="text-brand-600">{cl.court}</span>}
                    </div>
                    <p className="text-sm text-gray-700 mt-2.5 leading-relaxed">{cl.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
