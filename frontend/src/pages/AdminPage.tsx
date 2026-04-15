import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuthStore } from '../store/authStore';
import {
  getAdminDashboard,
  getAdminSections,
  createSection,
  updateSection,
  deleteSection,
  repealSection,
  bulkImportSections,
  getChangelog,
  getLawCodes,
  runTracker,
  getTrackerStatus,
  getTrackerUpdates,
  getCategories,
} from '../services/api';

// ─── Types ───────────────────────────────────────────────────────────────────

interface DashboardStats {
  total_sections: number;
  law_codes: number;
  translations: number;
  categories: number;
  sections_by_code: Record<string, number>;
  recent_changelog: ChangelogEntry[];
}

interface AdminSection {
  id: string;
  law_code: string;
  section_number: string;
  title: string;
  description?: string;
  simplified_text?: string;
  punishment?: string;
  is_bailable?: boolean;
  is_cognizable?: boolean;
  chapter?: string;
  categories?: { id: string; name: string }[];
  bns_equivalent?: string;
  ipc_equivalent?: string;
  amendment_notes?: string;
  is_repealed?: boolean;
  superseded_by?: string;
}

interface ChangelogEntry {
  id: string;
  date: string;
  action: string;
  law_code: string;
  section_number: string;
  changes: Record<string, unknown>;
  reason?: string;
  changed_by?: string;
}

interface TrackerStatusData {
  last_run?: string;
  updates_today: number;
  is_running: boolean;
}

interface TrackerUpdate {
  id: string;
  source: string;
  law_code: string;
  section_number?: string;
  title: string;
  detected_at: string;
  status: string;
}

type Tab = 'dashboard' | 'sections' | 'changelog' | 'tracker' | 'notifications';

const LAW_CODE_COLORS: Record<string, string> = {
  BNS: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
  IPC: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300',
  CONSTITUTION: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  MVA: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  CrPC: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300',
  BNSS: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-300',
  TPA: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
  RERA: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300',
};

function lawCodeBadge(code: string) {
  return LAW_CODE_COLORS[code] || 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
}

// ─── Icons (inline SVG to avoid extra dependencies) ──────────────────────────

function IconSections({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
    </svg>
  );
}

function IconCode({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5" />
    </svg>
  );
}

function IconTranslate({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 21l5.25-11.25L21 21m-9-3h7.5M3 5.621a48.474 48.474 0 016-.371m0 0c1.12 0 2.233.038 3.334.114M9 5.25V3m3.334 2.364C11.176 10.658 7.69 15.08 3 17.502m9.334-12.138c.896.061 1.785.147 2.666.257m-4.589 8.495a18.023 18.023 0 01-3.827-5.802" />
    </svg>
  );
}

function IconCategory({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 6h.008v.008H6V6z" />
    </svg>
  );
}

function IconPlus({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
    </svg>
  );
}

function IconPencil({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
    </svg>
  );
}

function IconTrash({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
    </svg>
  );
}

function IconUpload({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
    </svg>
  );
}

function IconRefresh({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182M20.015 4.356v4.992" />
    </svg>
  );
}

function IconChevronDown({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
    </svg>
  );
}

function IconX({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

function IconBan({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
    </svg>
  );
}

function Spinner({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={`animate-spin ${className}`} fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
    </svg>
  );
}

// ─── Reusable Components ─────────────────────────────────────────────────────

function StatCard({ label, value, icon }: { label: string; value: number | string; icon: React.ReactNode }) {
  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 p-5 flex items-center gap-4 shadow-sm">
      <div className="w-12 h-12 rounded-xl bg-brand-50 dark:bg-brand-900/30 flex items-center justify-center text-brand-600 dark:text-brand-400 shrink-0">
        {icon}
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
        <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
      </div>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="text-center py-12">
      <IconSections className="w-12 h-12 mx-auto text-gray-300 dark:text-gray-600 mb-3" />
      <p className="text-gray-500 dark:text-gray-400">{message}</p>
    </div>
  );
}

function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4 flex items-center justify-between">
      <p className="text-sm text-red-700 dark:text-red-300">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="text-sm font-medium text-red-700 dark:text-red-300 hover:underline">
          Retry
        </button>
      )}
    </div>
  );
}

// ─── Section Modal ───────────────────────────────────────────────────────────

interface SectionFormData {
  law_code: string;
  section_number: string;
  title: string;
  description: string;
  simplified_text: string;
  punishment: string;
  is_bailable: boolean;
  is_cognizable: boolean;
  chapter: string;
  categories: string[];
  bns_equivalent: string;
  ipc_equivalent: string;
  amendment_notes: string;
  auto_translate: boolean;
  auto_embed: boolean;
}

const defaultFormData: SectionFormData = {
  law_code: 'BNS',
  section_number: '',
  title: '',
  description: '',
  simplified_text: '',
  punishment: '',
  is_bailable: false,
  is_cognizable: false,
  chapter: '',
  categories: [],
  bns_equivalent: '',
  ipc_equivalent: '',
  amendment_notes: '',
  auto_translate: true,
  auto_embed: true,
};

function SectionModal({
  isOpen,
  onClose,
  onSave,
  initialData,
  lawCodes,
  allCategories,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: SectionFormData) => Promise<void>;
  initialData?: AdminSection | null;
  lawCodes: string[];
  allCategories: { id: string; name: string }[];
}) {
  const [form, setForm] = useState<SectionFormData>(defaultFormData);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (initialData) {
      setForm({
        law_code: initialData.law_code,
        section_number: initialData.section_number,
        title: initialData.title,
        description: initialData.description || '',
        simplified_text: initialData.simplified_text || '',
        punishment: initialData.punishment || '',
        is_bailable: initialData.is_bailable || false,
        is_cognizable: initialData.is_cognizable || false,
        chapter: initialData.chapter || '',
        categories: initialData.categories?.map((c) => c.id) || [],
        bns_equivalent: initialData.bns_equivalent || '',
        ipc_equivalent: initialData.ipc_equivalent || '',
        amendment_notes: initialData.amendment_notes || '',
        auto_translate: true,
        auto_embed: true,
      });
    } else {
      setForm(defaultFormData);
    }
    setErrors({});
    setSaveMessage('');
  }, [initialData, isOpen]);

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!form.law_code) e.law_code = 'Required';
    if (!form.section_number.trim()) e.section_number = 'Required';
    if (!form.title.trim()) e.title = 'Required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    setSaveMessage('');
    try {
      await onSave(form);
      if (form.auto_translate) {
        setSaveMessage('Saved. Auto-translating to 11 languages...');
        setTimeout(() => {
          setSaveMessage('');
          onClose();
        }, 2000);
      } else {
        onClose();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save';
      setSaveMessage(msg);
    } finally {
      setSaving(false);
    }
  };

  const updateField = <K extends keyof SectionFormData>(key: K, value: SectionFormData[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => { const n = { ...prev }; delete n[key]; return n; });
  };

  const toggleCategory = (catId: string) => {
    setForm((prev) => ({
      ...prev,
      categories: prev.categories.includes(catId)
        ? prev.categories.filter((c) => c !== catId)
        : [...prev.categories, catId],
    }));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700 px-6 py-4 flex items-center justify-between rounded-t-2xl z-10">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            {initialData ? 'Edit Section' : 'Add New Section'}
          </h2>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
            <IconX />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Row: Law Code + Section Number */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Law Code *</label>
              <select
                value={form.law_code}
                onChange={(e) => updateField('law_code', e.target.value)}
                className="w-full px-3 py-2 bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 rounded-lg text-sm dark:text-white focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 outline-none"
              >
                {lawCodes.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              {errors.law_code && <p className="text-xs text-red-500 mt-1">{errors.law_code}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Section Number *</label>
              <input
                value={form.section_number}
                onChange={(e) => updateField('section_number', e.target.value)}
                className="w-full px-3 py-2 bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 rounded-lg text-sm dark:text-white focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 outline-none"
                placeholder="e.g., 302"
              />
              {errors.section_number && <p className="text-xs text-red-500 mt-1">{errors.section_number}</p>}
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Title *</label>
            <input
              value={form.title}
              onChange={(e) => updateField('title', e.target.value)}
              className="w-full px-3 py-2 bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 rounded-lg text-sm dark:text-white focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 outline-none"
              placeholder="Section title"
            />
            {errors.title && <p className="text-xs text-red-500 mt-1">{errors.title}</p>}
          </div>

          {/* Chapter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Chapter</label>
            <input
              value={form.chapter}
              onChange={(e) => updateField('chapter', e.target.value)}
              className="w-full px-3 py-2 bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 rounded-lg text-sm dark:text-white focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 outline-none"
              placeholder="e.g., Chapter XVI"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              rows={3}
              className="w-full px-3 py-2 bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 rounded-lg text-sm dark:text-white focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 outline-none resize-none"
              placeholder="Full legal text..."
            />
          </div>

          {/* Simplified Text */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Simplified Text</label>
            <textarea
              value={form.simplified_text}
              onChange={(e) => updateField('simplified_text', e.target.value)}
              rows={3}
              className="w-full px-3 py-2 bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 rounded-lg text-sm dark:text-white focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 outline-none resize-none"
              placeholder="Plain language explanation..."
            />
          </div>

          {/* Punishment */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Punishment</label>
            <input
              value={form.punishment}
              onChange={(e) => updateField('punishment', e.target.value)}
              className="w-full px-3 py-2 bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 rounded-lg text-sm dark:text-white focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 outline-none"
              placeholder="e.g., Imprisonment up to 7 years"
            />
          </div>

          {/* Checkboxes row */}
          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_bailable}
                onChange={(e) => updateField('is_bailable', e.target.checked)}
                className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
              />
              Bailable
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_cognizable}
                onChange={(e) => updateField('is_cognizable', e.target.checked)}
                className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
              />
              Cognizable
            </label>
          </div>

          {/* Equivalents */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">BNS Equivalent</label>
              <input
                value={form.bns_equivalent}
                onChange={(e) => updateField('bns_equivalent', e.target.value)}
                className="w-full px-3 py-2 bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 rounded-lg text-sm dark:text-white focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">IPC Equivalent</label>
              <input
                value={form.ipc_equivalent}
                onChange={(e) => updateField('ipc_equivalent', e.target.value)}
                className="w-full px-3 py-2 bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 rounded-lg text-sm dark:text-white focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 outline-none"
              />
            </div>
          </div>

          {/* Categories */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Categories</label>
            <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto p-2 bg-gray-50 dark:bg-slate-700/50 rounded-lg border border-gray-200 dark:border-slate-600">
              {allCategories.length === 0 && <span className="text-xs text-gray-400">No categories loaded</span>}
              {allCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleCategory(cat.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                    form.categories.includes(cat.id)
                      ? 'bg-brand-600 text-white'
                      : 'bg-white dark:bg-slate-600 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-slate-500 hover:border-brand-400'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* Amendment Notes */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Amendment Notes</label>
            <input
              value={form.amendment_notes}
              onChange={(e) => updateField('amendment_notes', e.target.value)}
              className="w-full px-3 py-2 bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 rounded-lg text-sm dark:text-white focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 outline-none"
              placeholder="Notes about amendments..."
            />
          </div>

          {/* Auto toggles */}
          <div className="flex flex-wrap gap-6 pt-2 border-t border-gray-100 dark:border-slate-700">
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                checked={form.auto_translate}
                onChange={(e) => updateField('auto_translate', e.target.checked)}
                className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
              />
              Auto-translate
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                checked={form.auto_embed}
                onChange={(e) => updateField('auto_embed', e.target.checked)}
                className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
              />
              Auto-embed
            </label>
          </div>

          {/* Save message */}
          {saveMessage && (
            <div className={`text-sm p-3 rounded-lg ${
              saveMessage.includes('translating') || saveMessage.includes('Saved')
                ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300'
                : 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300'
            }`}>
              {saveMessage}
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-slate-700 rounded-lg hover:bg-gray-200 dark:hover:bg-slate-600 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-brand-600 rounded-lg hover:bg-brand-700 transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              {saving && <Spinner className="w-4 h-4" />}
              {saving ? 'Saving...' : 'Save Section'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Repeal Modal ────────────────────────────────────────────────────────────

function RepealModal({
  isOpen,
  section,
  onClose,
  onConfirm,
}: {
  isOpen: boolean;
  section: AdminSection | null;
  onClose: () => void;
  onConfirm: (supersededBy: string) => Promise<void>;
}) {
  const [supersededBy, setSupersededBy] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSupersededBy('');
  }, [isOpen]);

  if (!isOpen || !section) return null;

  const handleConfirm = async () => {
    setSaving(true);
    try {
      await onConfirm(supersededBy);
      onClose();
    } catch {
      // handled upstream
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-md p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Repeal Section</h3>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
          Mark <strong>{section.law_code} {section.section_number}</strong> as repealed.
        </p>
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Superseded By (optional)</label>
          <input
            value={supersededBy}
            onChange={(e) => setSupersededBy(e.target.value)}
            className="w-full px-3 py-2 bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 rounded-lg text-sm dark:text-white focus:ring-2 focus:ring-brand-500/40 outline-none"
            placeholder="e.g., BNS 103"
          />
        </div>
        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-slate-700 rounded-lg hover:bg-gray-200 dark:hover:bg-slate-600">
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={saving}
            className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 flex items-center gap-2"
          >
            {saving && <Spinner className="w-4 h-4" />}
            Repeal
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Delete Confirm Modal ────────────────────────────────────────────────────

function DeleteConfirmModal({
  isOpen,
  section,
  onClose,
  onConfirm,
}: {
  isOpen: boolean;
  section: AdminSection | null;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [deleting, setDeleting] = useState(false);

  if (!isOpen || !section) return null;

  const handleConfirm = async () => {
    setDeleting(true);
    try {
      await onConfirm();
      onClose();
    } catch {
      // handled upstream
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-md p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Delete Section</h3>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
          Are you sure you want to delete <strong>{section.law_code} {section.section_number} - {section.title}</strong>? This action cannot be undone.
        </p>
        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-slate-700 rounded-lg hover:bg-gray-200 dark:hover:bg-slate-600">
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={deleting}
            className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 flex items-center gap-2"
          >
            {deleting && <Spinner className="w-4 h-4" />}
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Bulk Import Modal ───────────────────────────────────────────────────────

function BulkImportModal({
  isOpen,
  onClose,
  onImport,
}: {
  isOpen: boolean;
  onClose: () => void;
  onImport: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<string>('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setFile(null);
    setResult('');
  }, [isOpen]);

  if (!isOpen) return null;

  const handleImport = async () => {
    if (!file) return;
    setImporting(true);
    setResult('');
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const res = await bulkImportSections(Array.isArray(data) ? { sections: data } : data);
      const d = res.data || res;
      setResult(`Imported ${d.imported ?? d.count ?? 'sections'} successfully.`);
      onImport();
    } catch (err: unknown) {
      setResult(err instanceof Error ? err.message : 'Import failed. Check JSON format.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-md p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Bulk Import Sections</h3>
        <div
          onClick={() => fileRef.current?.click()}
          className="border-2 border-dashed border-gray-300 dark:border-slate-600 rounded-xl p-8 text-center cursor-pointer hover:border-brand-400 transition-colors"
        >
          <IconUpload className="w-8 h-8 mx-auto text-gray-400 mb-2" />
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {file ? file.name : 'Click to select a JSON file'}
          </p>
          <input
            ref={fileRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
        </div>
        {result && (
          <div className={`mt-3 text-sm p-3 rounded-lg ${
            result.includes('successfully') ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300' : 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300'
          }`}>
            {result}
          </div>
        )}
        <div className="flex justify-end gap-3 mt-4">
          <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-slate-700 rounded-lg hover:bg-gray-200 dark:hover:bg-slate-600">
            Close
          </button>
          <button
            onClick={handleImport}
            disabled={!file || importing}
            className="px-4 py-2 text-sm font-medium text-white bg-brand-600 rounded-lg hover:bg-brand-700 disabled:opacity-50 flex items-center gap-2"
          >
            {importing && <Spinner className="w-4 h-4" />}
            {importing ? 'Importing...' : 'Import'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Dashboard Tab ───────────────────────────────────────────────────────────

function DashboardTab() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getAdminDashboard();
      setStats(res.data || res);
    } catch {
      setError('Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <div className="flex justify-center py-16"><Spinner className="w-8 h-8 text-brand-600" /></div>;
  if (error) return <ErrorBanner message={error} onRetry={load} />;
  if (!stats) return <EmptyState message="No dashboard data available." />;

  const codeEntries = Object.entries(stats.sections_by_code || {}).sort((a, b) => b[1] - a[1]);
  const maxCount = Math.max(...codeEntries.map(([, v]) => v), 1);

  return (
    <div className="space-y-6">
      {/* Stats cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Sections" value={stats.total_sections} icon={<IconSections className="w-6 h-6" />} />
        <StatCard label="Law Codes" value={stats.law_codes} icon={<IconCode className="w-6 h-6" />} />
        <StatCard label="Translations" value={stats.translations} icon={<IconTranslate className="w-6 h-6" />} />
        <StatCard label="Categories" value={stats.categories} icon={<IconCategory className="w-6 h-6" />} />
      </div>

      {/* Sections by law code */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 p-6 shadow-sm">
        <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">Sections by Law Code</h3>
        {codeEntries.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">No data</p>
        ) : (
          <div className="space-y-3">
            {codeEntries.map(([code, count]) => (
              <div key={code} className="flex items-center gap-3">
                <span className={`inline-block px-2 py-0.5 text-xs font-semibold rounded-md w-28 text-center ${lawCodeBadge(code)}`}>
                  {code}
                </span>
                <div className="flex-1 h-6 bg-gray-100 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-brand-500 to-brand-600 rounded-full transition-all duration-500"
                    style={{ width: `${(count / maxCount) * 100}%` }}
                  />
                </div>
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300 w-12 text-right">{count}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent changelog */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 p-6 shadow-sm">
        <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">Recent Changes</h3>
        {(!stats.recent_changelog || stats.recent_changelog.length === 0) ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">No recent changes.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 dark:border-slate-700">
                  <th className="text-left py-2 px-3 font-medium text-gray-500 dark:text-gray-400">Date</th>
                  <th className="text-left py-2 px-3 font-medium text-gray-500 dark:text-gray-400">Action</th>
                  <th className="text-left py-2 px-3 font-medium text-gray-500 dark:text-gray-400">Section</th>
                  <th className="text-left py-2 px-3 font-medium text-gray-500 dark:text-gray-400">By</th>
                </tr>
              </thead>
              <tbody>
                {stats.recent_changelog.slice(0, 20).map((entry) => (
                  <tr key={entry.id} className="border-b border-gray-50 dark:border-slate-700/50 hover:bg-gray-50 dark:hover:bg-slate-700/30">
                    <td className="py-2 px-3 text-gray-600 dark:text-gray-400 whitespace-nowrap">
                      {new Date(entry.date).toLocaleDateString()}
                    </td>
                    <td className="py-2 px-3">
                      <span className={`px-2 py-0.5 text-xs font-medium rounded-md ${
                        entry.action === 'create' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                        : entry.action === 'update' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                        : entry.action === 'delete' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                        : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
                      }`}>
                        {entry.action}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-gray-700 dark:text-gray-300">
                      {entry.law_code} {entry.section_number}
                    </td>
                    <td className="py-2 px-3 text-gray-500 dark:text-gray-400">{entry.changed_by || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Sections Tab ────────────────────────────────────────────────────────────

function SectionsTab() {
  const [sections, setSections] = useState<AdminSection[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [filterCode, setFilterCode] = useState('');
  const [search, setSearch] = useState('');
  const [showRepealed, setShowRepealed] = useState(false);
  const searchTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Law codes & categories
  const [lawCodes, setLawCodes] = useState<string[]>(['BNS', 'IPC', 'CONSTITUTION', 'MVA', 'CrPC', 'BNSS', 'TPA', 'RERA']);
  const [allCategories, setAllCategories] = useState<{ id: string; name: string }[]>([]);

  // Modals
  const [editSection, setEditSection] = useState<AdminSection | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminSection | null>(null);
  const [repealTarget, setRepealTarget] = useState<AdminSection | null>(null);
  const [showBulkImport, setShowBulkImport] = useState(false);

  const pageSize = 20;

  const loadSections = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: Record<string, unknown> = { page, size: pageSize };
      if (filterCode) params.law_code = filterCode;
      if (search) params.search = search;
      if (showRepealed) params.show_repealed = true;
      const res = await getAdminSections(params);
      const data = res.data || res;
      setSections(data.items || data.sections || []);
      setTotal(data.total || 0);
      setPages(data.pages || Math.ceil((data.total || 0) / pageSize));
    } catch {
      setError('Failed to load sections.');
    } finally {
      setLoading(false);
    }
  }, [page, filterCode, search, showRepealed]);

  useEffect(() => { loadSections(); }, [loadSections]);

  useEffect(() => {
    getLawCodes().then((res) => {
      const data = res.data || res;
      if (Array.isArray(data) && data.length > 0) setLawCodes(data);
    }).catch(() => {});
    getCategories().then((data) => {
      if (Array.isArray(data)) setAllCategories(data.map((c) => ({ id: c.id, name: c.name })));
    }).catch(() => {});
  }, []);

  const handleSearchChange = (val: string) => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => {
      setSearch(val);
      setPage(1);
    }, 400);
  };

  const handleSaveSection = async (data: SectionFormData) => {
    if (editSection) {
      await updateSection(editSection.id, data as unknown as Record<string, unknown>);
    } else {
      await createSection(data as unknown as Record<string, unknown>);
    }
    loadSections();
  };

  const handleDeleteSection = async () => {
    if (!deleteTarget) return;
    await deleteSection(deleteTarget.id);
    loadSections();
  };

  const handleRepealSection = async (supersededBy: string) => {
    if (!repealTarget) return;
    await repealSection(repealTarget.id, { superseded_by: supersededBy });
    loadSections();
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex flex-wrap gap-3 items-center">
          <select
            value={filterCode}
            onChange={(e) => { setFilterCode(e.target.value); setPage(1); }}
            className="px-3 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 rounded-lg text-sm dark:text-white focus:ring-2 focus:ring-brand-500/40 outline-none"
          >
            <option value="">All Law Codes</option>
            {lawCodes.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input
            type="text"
            placeholder="Search sections..."
            defaultValue={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="px-3 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 rounded-lg text-sm dark:text-white focus:ring-2 focus:ring-brand-500/40 outline-none w-48"
          />
          <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 cursor-pointer">
            <input
              type="checkbox"
              checked={showRepealed}
              onChange={(e) => { setShowRepealed(e.target.checked); setPage(1); }}
              className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
            />
            Show repealed
          </label>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowBulkImport(true)}
            className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors"
          >
            <IconUpload className="w-4 h-4" />
            Bulk Import
          </button>
          <button
            onClick={() => { setEditSection(null); setShowAddModal(true); }}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-brand-600 rounded-lg hover:bg-brand-700 transition-colors"
          >
            <IconPlus className="w-4 h-4" />
            Add Section
          </button>
        </div>
      </div>

      {/* Error */}
      {error && <ErrorBanner message={error} onRetry={loadSections} />}

      {/* Table */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-16"><Spinner className="w-8 h-8 text-brand-600" /></div>
        ) : sections.length === 0 ? (
          <EmptyState message="No sections found." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-slate-700/50 border-b border-gray-200 dark:border-slate-700">
                  <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Law Code</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Section #</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Title</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400 hidden md:table-cell">Chapter</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Status</th>
                  <th className="text-right py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sections.map((s) => (
                  <tr key={s.id} className="border-b border-gray-50 dark:border-slate-700/50 hover:bg-gray-50 dark:hover:bg-slate-700/30 transition-colors">
                    <td className="py-3 px-4">
                      <span className={`inline-block px-2 py-0.5 text-xs font-semibold rounded-md ${lawCodeBadge(s.law_code)}`}>
                        {s.law_code}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-medium text-gray-900 dark:text-white">{s.section_number}</td>
                    <td className="py-3 px-4 text-gray-700 dark:text-gray-300 max-w-xs truncate">{s.title}</td>
                    <td className="py-3 px-4 text-gray-500 dark:text-gray-400 hidden md:table-cell">{s.chapter || '-'}</td>
                    <td className="py-3 px-4">
                      {s.is_repealed ? (
                        <span className="inline-block px-2 py-0.5 text-xs font-medium rounded-md bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
                          Repealed
                        </span>
                      ) : (
                        <span className="inline-block px-2 py-0.5 text-xs font-medium rounded-md bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                          Active
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => { setEditSection(s); setShowAddModal(true); }}
                          className="p-1.5 text-gray-400 hover:text-brand-600 dark:hover:text-brand-400 rounded-lg hover:bg-brand-50 dark:hover:bg-slate-700 transition-colors"
                          title="Edit"
                        >
                          <IconPencil />
                        </button>
                        {!s.is_repealed && (
                          <button
                            onClick={() => setRepealTarget(s)}
                            className="p-1.5 text-gray-400 hover:text-orange-600 dark:hover:text-orange-400 rounded-lg hover:bg-orange-50 dark:hover:bg-slate-700 transition-colors"
                            title="Repeal"
                          >
                            <IconBan />
                          </button>
                        )}
                        <button
                          onClick={() => setDeleteTarget(s)}
                          className="p-1.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-slate-700 transition-colors"
                          title="Delete"
                        >
                          <IconTrash />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {pages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Showing {((page - 1) * pageSize) + 1}-{Math.min(page * pageSize, total)} of {total}
          </p>
          <div className="flex gap-1">
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              className="px-3 py-1.5 text-sm font-medium rounded-lg border border-gray-200 dark:border-slate-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            {Array.from({ length: Math.min(pages, 7) }, (_, i) => {
              let pageNum: number;
              if (pages <= 7) {
                pageNum = i + 1;
              } else if (page <= 4) {
                pageNum = i + 1;
              } else if (page >= pages - 3) {
                pageNum = pages - 6 + i;
              } else {
                pageNum = page - 3 + i;
              }
              return (
                <button
                  key={pageNum}
                  onClick={() => setPage(pageNum)}
                  className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                    pageNum === page
                      ? 'bg-brand-600 text-white'
                      : 'border border-gray-200 dark:border-slate-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700'
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}
            <button
              onClick={() => setPage(Math.min(pages, page + 1))}
              disabled={page === pages}
              className="px-3 py-1.5 text-sm font-medium rounded-lg border border-gray-200 dark:border-slate-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Modals */}
      <SectionModal
        isOpen={showAddModal}
        onClose={() => { setShowAddModal(false); setEditSection(null); }}
        onSave={handleSaveSection}
        initialData={editSection}
        lawCodes={lawCodes}
        allCategories={allCategories}
      />
      <DeleteConfirmModal
        isOpen={!!deleteTarget}
        section={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteSection}
      />
      <RepealModal
        isOpen={!!repealTarget}
        section={repealTarget}
        onClose={() => setRepealTarget(null)}
        onConfirm={handleRepealSection}
      />
      <BulkImportModal
        isOpen={showBulkImport}
        onClose={() => setShowBulkImport(false)}
        onImport={loadSections}
      />
    </div>
  );
}

// ─── Changelog Tab ───────────────────────────────────────────────────────────

function ChangelogTab() {
  const [entries, setEntries] = useState<ChangelogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterAction, setFilterAction] = useState('');
  const [filterCode, setFilterCode] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: Record<string, string> = {};
      if (filterAction) params.action = filterAction;
      if (filterCode) params.law_code = filterCode;
      const res = await getChangelog(params);
      const data = res.data || res;
      setEntries(Array.isArray(data) ? data : data.items || []);
    } catch {
      setError('Failed to load changelog.');
    } finally {
      setLoading(false);
    }
  }, [filterAction, filterCode]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex gap-3 items-center">
        <select
          value={filterAction}
          onChange={(e) => setFilterAction(e.target.value)}
          className="px-3 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 rounded-lg text-sm dark:text-white focus:ring-2 focus:ring-brand-500/40 outline-none"
        >
          <option value="">All Actions</option>
          <option value="create">Create</option>
          <option value="update">Update</option>
          <option value="delete">Delete</option>
          <option value="repeal">Repeal</option>
        </select>
        <select
          value={filterCode}
          onChange={(e) => setFilterCode(e.target.value)}
          className="px-3 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 rounded-lg text-sm dark:text-white focus:ring-2 focus:ring-brand-500/40 outline-none"
        >
          <option value="">All Law Codes</option>
          {['BNS', 'IPC', 'CONSTITUTION', 'MVA', 'CrPC', 'BNSS', 'TPA', 'RERA'].map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-16"><Spinner className="w-8 h-8 text-brand-600" /></div>
        ) : entries.length === 0 ? (
          <EmptyState message="No changelog entries found." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-slate-700/50 border-b border-gray-200 dark:border-slate-700">
                  <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400 w-8" />
                  <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Date</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Action</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Law Code</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Section</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400 hidden md:table-cell">Reason</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400 hidden md:table-cell">Changed By</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <>
                    <tr
                      key={entry.id}
                      className="border-b border-gray-50 dark:border-slate-700/50 hover:bg-gray-50 dark:hover:bg-slate-700/30 cursor-pointer transition-colors"
                      onClick={() => setExpandedId(expandedId === entry.id ? null : entry.id)}
                    >
                      <td className="py-3 px-4">
                        <IconChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${expandedId === entry.id ? 'rotate-180' : ''}`} />
                      </td>
                      <td className="py-3 px-4 text-gray-600 dark:text-gray-400 whitespace-nowrap">
                        {new Date(entry.date).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 text-xs font-medium rounded-md ${
                          entry.action === 'create' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                          : entry.action === 'update' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                          : entry.action === 'delete' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                          : entry.action === 'repeal' ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400'
                          : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
                        }`}>
                          {entry.action}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-block px-2 py-0.5 text-xs font-semibold rounded-md ${lawCodeBadge(entry.law_code)}`}>
                          {entry.law_code}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-gray-700 dark:text-gray-300">{entry.section_number}</td>
                      <td className="py-3 px-4 text-gray-500 dark:text-gray-400 hidden md:table-cell max-w-xs truncate">{entry.reason || '-'}</td>
                      <td className="py-3 px-4 text-gray-500 dark:text-gray-400 hidden md:table-cell">{entry.changed_by || '-'}</td>
                    </tr>
                    {expandedId === entry.id && (
                      <tr key={`${entry.id}-detail`} className="bg-gray-50 dark:bg-slate-700/20">
                        <td colSpan={7} className="px-8 py-4">
                          <div className="space-y-2">
                            <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">Change Details</h4>
                            {entry.changes && Object.keys(entry.changes).length > 0 ? (
                              <div className="bg-white dark:bg-slate-800 rounded-lg border border-gray-200 dark:border-slate-600 p-3">
                                <pre className="text-xs text-gray-600 dark:text-gray-400 whitespace-pre-wrap overflow-x-auto">
                                  {JSON.stringify(entry.changes, null, 2)}
                                </pre>
                              </div>
                            ) : (
                              <p className="text-sm text-gray-500 dark:text-gray-400">No detailed changes recorded.</p>
                            )}
                            {entry.reason && (
                              <p className="text-sm text-gray-600 dark:text-gray-400">
                                <strong>Reason:</strong> {entry.reason}
                              </p>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Law Tracker Tab ─────────────────────────────────────────────────────────

function TrackerTab() {
  const [status, setStatus] = useState<TrackerStatusData | null>(null);
  const [updates, setUpdates] = useState<TrackerUpdate[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statusRes, updatesRes] = await Promise.all([
        getTrackerStatus(),
        getTrackerUpdates(),
      ]);
      setStatus(statusRes.data || statusRes);
      const uData = updatesRes.data || updatesRes;
      setUpdates(Array.isArray(uData) ? uData : uData.items || []);
    } catch {
      setError('Failed to load tracker data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleRunTracker = async () => {
    setRunning(true);
    try {
      await runTracker();
      await load();
    } catch {
      setError('Failed to run tracker.');
    } finally {
      setRunning(false);
    }
  };

  const sources = ['India Gazette', 'PRS Legislative Research', 'Indian Kanoon'];

  if (loading) return <div className="flex justify-center py-16"><Spinner className="w-8 h-8 text-brand-600" /></div>;

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onRetry={load} />}

      {/* Status card */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 p-6 shadow-sm">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-2">Law Tracker Status</h3>
            <div className="space-y-1 text-sm">
              <p className="text-gray-600 dark:text-gray-400">
                <span className="font-medium text-gray-700 dark:text-gray-300">Last Run:</span>{' '}
                {status?.last_run ? new Date(status.last_run).toLocaleString() : 'Never'}
              </p>
              <p className="text-gray-600 dark:text-gray-400">
                <span className="font-medium text-gray-700 dark:text-gray-300">Updates Today:</span>{' '}
                {status?.updates_today ?? 0}
              </p>
              <p className="text-gray-600 dark:text-gray-400">
                <span className="font-medium text-gray-700 dark:text-gray-300">Status:</span>{' '}
                {status?.is_running ? (
                  <span className="text-brand-600 dark:text-brand-400">Running...</span>
                ) : (
                  <span className="text-green-600 dark:text-green-400">Idle</span>
                )}
              </p>
            </div>
          </div>
          <button
            onClick={handleRunTracker}
            disabled={running || status?.is_running}
            className="flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-brand-600 rounded-lg hover:bg-brand-700 disabled:opacity-50 transition-colors"
          >
            {running ? <Spinner className="w-4 h-4" /> : <IconRefresh className="w-4 h-4" />}
            {running ? 'Running...' : 'Run Tracker Now'}
          </button>
        </div>
      </div>

      {/* Sources */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 p-6 shadow-sm">
        <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-3">Sources Checked</h3>
        <div className="flex flex-wrap gap-3">
          {sources.map((source) => (
            <div key={source} className="flex items-center gap-2 px-3 py-2 bg-gray-50 dark:bg-slate-700 rounded-lg border border-gray-200 dark:border-slate-600">
              <div className="w-2 h-2 rounded-full bg-green-500" />
              <span className="text-sm text-gray-700 dark:text-gray-300">{source}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Recent updates */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 p-6 shadow-sm">
        <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">Recent Updates</h3>
        {updates.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">No updates detected yet.</p>
        ) : (
          <div className="space-y-3">
            {updates.map((u) => (
              <div key={u.id} className="flex items-start gap-3 p-3 bg-gray-50 dark:bg-slate-700/50 rounded-lg border border-gray-100 dark:border-slate-600">
                <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                  u.status === 'applied' ? 'bg-green-500' : u.status === 'pending' ? 'bg-amber-500' : 'bg-gray-400'
                }`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{u.title}</p>
                  <div className="flex flex-wrap gap-2 mt-1">
                    <span className={`inline-block px-2 py-0.5 text-xs font-semibold rounded-md ${lawCodeBadge(u.law_code)}`}>
                      {u.law_code}
                    </span>
                    {u.section_number && (
                      <span className="text-xs text-gray-500 dark:text-gray-400">Section {u.section_number}</span>
                    )}
                    <span className="text-xs text-gray-400 dark:text-gray-500">{u.source}</span>
                  </div>
                </div>
                <span className="text-xs text-gray-400 dark:text-gray-500 whitespace-nowrap">
                  {new Date(u.detected_at).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main Admin Page ─────────────────────────────────────────────────────────


function SidebarIcon({ d, className = 'w-5 h-5' }: { d: string; className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d={d} />
    </svg>
  );
}

const sidebarItems: { key: Tab; label: string; iconPath: string }[] = [
  { key: 'dashboard', label: 'Dashboard', iconPath: 'M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z' },
  { key: 'sections', label: 'Sections', iconPath: 'M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25' },
  { key: 'changelog', label: 'Changelog', iconPath: 'M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z' },
  { key: 'tracker', label: 'Law Tracker', iconPath: 'M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z' },
  { key: 'notifications', label: 'Push Notifications', iconPath: 'M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0' },
];

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-950 flex">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setSidebarOpen(false)}>
          <div className="fixed inset-0 bg-black/50" />
        </div>
      )}

      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-white transform transition-transform duration-200 lg:translate-x-0 lg:static lg:shrink-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center gap-3 h-16 px-5 border-b border-slate-700/50">
          <div className="w-8 h-8 rounded-lg bg-amber-500 flex items-center justify-center text-white font-bold text-sm">AG</div>
          <div>
            <h1 className="text-sm font-bold tracking-tight">AI Legal Guru</h1>
            <p className="text-[10px] text-slate-400 uppercase tracking-widest">Admin Panel</p>
          </div>
        </div>

        <nav className="mt-4 px-3 space-y-1">
          {sidebarItems.map((item) => (
            <button
              key={item.key}
              onClick={() => { setActiveTab(item.key); setSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === item.key
                  ? 'bg-amber-500/15 text-amber-400'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <SidebarIcon d={item.iconPath} />
              {item.label}
            </button>
          ))}
        </nav>

        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-slate-700/50 space-y-1">
          {!window.location.hostname.startsWith('adminlegalguru') && (
            <a
              href="/"
              className="flex items-center gap-2 px-3 py-2 text-sm text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            >
              <SidebarIcon d="M9 15L3 9m0 0l6-6M3 9h12a6 6 0 010 12h-3" />
              Back to Site
            </a>
          )}
          <button
            onClick={() => { useAuthStore.getState().logout(); window.location.href = window.location.hostname.startsWith('adminlegalguru') ? '/login' : '/admin/login'; }}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-400 hover:text-red-300 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <SidebarIcon d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 flex items-center justify-between px-4 lg:px-8 shrink-0">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-white rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
              </svg>
            </button>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white capitalize">{activeTab === 'tracker' ? 'Law Tracker' : activeTab === 'notifications' ? 'Push Notifications' : activeTab}</h2>
          </div>
          <div className="flex items-center gap-2 text-xs text-gray-400 dark:text-slate-500">
            <span className="hidden sm:inline">AI Legal Guru Admin</span>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-8">
          <div className="max-w-7xl mx-auto">
            {activeTab === 'dashboard' && <DashboardTab />}
            {activeTab === 'sections' && <SectionsTab />}
            {activeTab === 'changelog' && <ChangelogTab />}
            {activeTab === 'tracker' && <TrackerTab />}
            {activeTab === 'notifications' && (
              <iframe
                src="/api/v1/admin/push"
                className="w-full border-0 rounded-xl"
                style={{ height: 'calc(100vh - 8rem)' }}
                title="Push Notifications"
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
