import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ChevronRight, FileText, Eye, Download, CheckCircle2, AlertCircle, Loader2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getTemplate, fillTemplate } from '../services/api';
import type { DocumentTemplate } from '../types';
import { Skeleton } from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';

function FormSkeleton() {
  return (
    <div className="max-w-6xl mx-auto px-4 py-8 sm:px-6 lg:px-8 animate-fade-in">
      <Skeleton className="h-4 w-48 mb-6" />
      <div className="bg-white rounded-2xl border border-gray-100 p-6 mb-6">
        <Skeleton className="h-7 w-64 mb-2" />
        <Skeleton className="h-4 w-96" />
      </div>
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i}>
              <Skeleton className="h-4 w-28 mb-2" />
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
          <Skeleton className="h-11 w-full rounded-xl" />
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 p-6">
          <Skeleton className="h-5 w-24 mb-4" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export default function DocumentFillPage() {
  const { t } = useTranslation(['documents', 'common']);
  const { id } = useParams<{ id: string }>();
  const [template, setTemplate] = useState<DocumentTemplate | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [showToast, setShowToast] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    getTemplate(id)
      .then(t => {
        setTemplate(t);
        const initial: Record<string, string> = {};
        t.placeholders.forEach(p => { initial[p.key] = ''; });
        setValues(initial);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  const validate = useCallback(() => {
    if (!template) return false;
    const newErrors: Record<string, boolean> = {};
    let hasError = false;
    template.placeholders.forEach(p => {
      if (p.required && !values[p.key]?.trim()) {
        newErrors[p.key] = true;
        hasError = true;
      }
    });
    setErrors(newErrors);
    return !hasError;
  }, [template, values]);

  const handleBlur = (key: string) => {
    setTouched(prev => ({ ...prev, [key]: true }));
    if (template) {
      const placeholder = template.placeholders.find(p => p.key === key);
      if (placeholder?.required && !values[key]?.trim()) {
        setErrors(prev => ({ ...prev, [key]: true }));
      } else {
        setErrors(prev => ({ ...prev, [key]: false }));
      }
    }
  };

  const handleChange = (key: string, value: string) => {
    setValues(prev => ({ ...prev, [key]: value }));
    if (touched[key]) {
      const placeholder = template?.placeholders.find(p => p.key === key);
      if (placeholder?.required && !value.trim()) {
        setErrors(prev => ({ ...prev, [key]: true }));
      } else {
        setErrors(prev => ({ ...prev, [key]: false }));
      }
    }
  };

  const handlePreview = async () => {
    if (!id) return;
    const allTouched: Record<string, boolean> = {};
    template?.placeholders.forEach(p => { allTouched[p.key] = true; });
    setTouched(allTouched);

    if (!validate()) return;

    setGenerating(true);
    try {
      const res = await fillTemplate(id, values);
      setPreview(res.filled_document);
    } catch {
      /* ignore */
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([preview], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${template?.title || 'document'}.txt`;
    a.click();
    URL.revokeObjectURL(url);

    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  if (loading) return <FormSkeleton />;

  if (!template) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        <nav className="flex items-center gap-1.5 text-sm text-gray-500 mb-6">
          <Link to="/documents" className="hover:text-brand-700 transition-colors font-medium">{t('fill.templates')}</Link>
          <ChevronRight className="w-3.5 h-3.5 rtl:-scale-x-100" />
          <span className="text-gray-900 font-medium">{t('fill.notFound')}</span>
        </nav>
        <EmptyState
          icon={FileText}
          title={t('fill.templateNotFound')}
          description={t('fill.templateNotFoundDesc')}
          action={
            <Link to="/documents" className="text-sm font-medium text-brand-600 hover:text-brand-700">
              {t('fill.browseAll')}
            </Link>
          }
        />
      </div>
    );
  }

  const filledCount = Object.values(values).filter(v => v.trim()).length;
  const totalFields = template.placeholders.length;
  const progressPct = totalFields > 0 ? Math.round((filledCount / totalFields) * 100) : 0;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 sm:px-6 lg:px-8 animate-fade-in">
      {/* Success Toast */}
      {showToast && (
        <div
          className="fixed top-6 end-6 z-50 flex items-center gap-3 bg-white border border-emerald-200 rounded-xl px-5 py-3.5 shadow-lg"
          style={{ animation: 'toastIn 0.3s ease-out forwards' }}
        >
          <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-gray-900">{t('fill.downloadSuccess')}</p>
            <p className="text-xs text-gray-500">{t('fill.downloadDesc')}</p>
          </div>
        </div>
      )}

      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-sm text-gray-500 mb-6">
        <Link to="/documents" className="hover:text-brand-700 transition-colors font-medium">
          {t('fill.templates')}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 rtl:-scale-x-100" />
        <span className="text-gray-900 font-medium truncate max-w-[250px]">{template.title}</span>
      </nav>

      {/* Title Card */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-brand-50 flex items-center justify-center shrink-0">
            <FileText className="w-6 h-6 text-brand-600" />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl sm:text-2xl font-serif font-bold text-gray-900">{template.title}</h1>
            {template.description && (
              <p className="text-sm text-gray-500 mt-0.5">{template.description}</p>
            )}
          </div>
          <div className="sm:text-end shrink-0">
            <span className="text-xs font-medium text-gray-500">
              {t('fill.fieldsFilled', { filled: filledCount, total: totalFields })}
            </span>
            <div className="w-32 h-1.5 bg-gray-100 rounded-full mt-1.5 overflow-hidden">
              <div
                className="h-full bg-brand-500 rounded-full transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Form Panel */}
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
          <h2 className="font-serif font-semibold text-gray-900 mb-5 flex items-center gap-2">
            <span className="w-6 h-6 rounded-md bg-brand-100 flex items-center justify-center text-brand-700 text-xs font-bold">1</span>
            {t('fill.fillDetails')}
          </h2>

          <div className="space-y-5">
            {template.placeholders.map(p => {
              const hasError = touched[p.key] && errors[p.key];

              return (
                <div key={p.key}>
                  <label className="flex items-center gap-1 text-sm font-medium text-gray-700 mb-1.5">
                    {p.label}
                    {p.required && <span className="text-red-500">*</span>}
                  </label>
                  {p.type === 'textarea' ? (
                    <textarea
                      value={values[p.key] || ''}
                      onChange={e => handleChange(p.key, e.target.value)}
                      onBlur={() => handleBlur(p.key)}
                      rows={3}
                      placeholder={t('fill.enterPlaceholder', { field: p.label.toLowerCase() })}
                      className={`w-full border rounded-xl px-4 py-3 text-sm transition-all placeholder:text-gray-400 focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 ${
                        hasError
                          ? 'border-red-300 bg-red-50/50 focus:ring-red-500/30 focus:border-red-400'
                          : 'border-gray-200 bg-white'
                      }`}
                    />
                  ) : (
                    <input
                      type={p.type === 'date' ? 'date' : 'text'}
                      value={values[p.key] || ''}
                      onChange={e => handleChange(p.key, e.target.value)}
                      onBlur={() => handleBlur(p.key)}
                      placeholder={p.type === 'date' ? '' : t('fill.enterPlaceholder', { field: p.label.toLowerCase() })}
                      className={`w-full border rounded-xl px-4 py-3 text-sm transition-all placeholder:text-gray-400 focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 ${
                        hasError
                          ? 'border-red-300 bg-red-50/50 focus:ring-red-500/30 focus:border-red-400'
                          : 'border-gray-200 bg-white'
                      }`}
                    />
                  )}
                  {hasError && (
                    <p className="flex items-center gap-1 mt-1.5 text-xs text-red-500 font-medium animate-fade-in">
                      <AlertCircle className="w-3 h-3" /> {t('fill.required', { field: p.label })}
                    </p>
                  )}
                </div>
              );
            })}

            <button
              onClick={handlePreview}
              disabled={generating}
              className="w-full bg-brand-600 text-white py-3 rounded-xl font-medium hover:bg-brand-700 transition-colors shadow-sm flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> {t('fill.generating')}
                </>
              ) : (
                <>
                  <Eye className="w-4 h-4" /> {t('fill.generatePreview')}
                </>
              )}
            </button>
          </div>
        </div>

        {/* Preview Panel */}
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-serif font-semibold text-gray-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-md bg-brand-100 flex items-center justify-center text-brand-700 text-xs font-bold">2</span>
              {t('fill.preview')}
            </h2>
            {preview && (
              <button
                onClick={handleDownload}
                className="flex items-center gap-2 bg-brand-600 text-white px-5 py-2.5 rounded-xl text-sm font-medium hover:bg-brand-700 transition-colors shadow-sm"
              >
                <Download className="w-4 h-4" /> {t('fill.download')}
              </button>
            )}
          </div>

          {preview ? (
            <div className="animate-fade-in">
              <div className="bg-gray-50 rounded-xl p-5 sm:p-6 text-sm whitespace-pre-line font-mono leading-relaxed max-h-[65vh] overflow-auto custom-scrollbar border border-gray-100">
                {preview}
              </div>
              <p className="text-xs text-gray-400 mt-3 text-center">
                {t('fill.previewGenerated')}
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-16 h-16 rounded-2xl bg-gray-100 flex items-center justify-center mb-4">
                <Eye className="w-8 h-8 text-gray-300" />
              </div>
              <p className="text-sm font-medium text-gray-500 mb-1">{t('fill.noPreview')}</p>
              <p className="text-xs text-gray-400 max-w-xs">
                {t('fill.noPreviewDesc')}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
