import { useState, useMemo, useCallback, useEffect } from 'react';
import {
  BookOpen, Plus, Search, Calendar, Scale, Pencil, Trash2,
  X, AlertCircle, Clock, CheckCircle2, Briefcase, FileText,
} from 'lucide-react';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface CaseDiaryEntry {
  id: string;
  caseName: string;
  caseNumber: string;
  court: string;
  nextHearingDate: string;
  stage: string;
  notes: string;
  createdAt: string;
}

const STAGES = ['Filing', 'Pending', 'Evidence', 'Arguments', 'Reserved', 'Disposed'] as const;
type Stage = (typeof STAGES)[number];

const STORAGE_KEY = 'case_diary_entries';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function loadEntries(): CaseDiaryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveEntries(entries: CaseDiaryEntry[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

function daysUntil(dateStr: string): number {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const target = new Date(dateStr);
  target.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function urgencyColor(dateStr: string): { bg: string; text: string; ring: string; dot: string; label: string } {
  const d = daysUntil(dateStr);
  if (d < 0) return { bg: 'bg-gray-50', text: 'text-gray-500', ring: 'ring-gray-200', dot: 'bg-gray-400', label: 'Past' };
  if (d < 7) return { bg: 'bg-red-50', text: 'text-red-700', ring: 'ring-red-200', dot: 'bg-red-500', label: 'Urgent' };
  if (d < 30) return { bg: 'bg-amber-50', text: 'text-amber-700', ring: 'ring-amber-200', dot: 'bg-amber-500', label: 'Upcoming' };
  return { bg: 'bg-emerald-50', text: 'text-emerald-700', ring: 'ring-emerald-200', dot: 'bg-emerald-500', label: 'On Track' };
}

function stageColor(stage: string): string {
  switch (stage) {
    case 'Filing': return 'bg-blue-50 text-blue-700';
    case 'Pending': return 'bg-amber-50 text-amber-700';
    case 'Evidence': return 'bg-violet-50 text-violet-700';
    case 'Arguments': return 'bg-cyan-50 text-cyan-700';
    case 'Reserved': return 'bg-rose-50 text-rose-700';
    case 'Disposed': return 'bg-gray-100 text-gray-500';
    default: return 'bg-gray-50 text-gray-600';
  }
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

// ---------------------------------------------------------------------------
// Empty form
// ---------------------------------------------------------------------------

function emptyForm(): Omit<CaseDiaryEntry, 'id' | 'createdAt'> {
  return { caseName: '', caseNumber: '', court: '', nextHearingDate: '', stage: 'Filing', notes: '' };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function CaseDiaryPage() {
  const [entries, setEntries] = useState<CaseDiaryEntry[]>(loadEntries);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  // Persist on change
  useEffect(() => {
    saveEntries(entries);
  }, [entries]);

  // Stats
  const stats = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const weekEnd = new Date(now);
    weekEnd.setDate(weekEnd.getDate() + 7);

    const total = entries.length;
    const disposed = entries.filter(e => e.stage === 'Disposed').length;
    const upcomingThisWeek = entries.filter(e => {
      if (e.stage === 'Disposed') return false;
      const d = new Date(e.nextHearingDate);
      d.setHours(0, 0, 0, 0);
      return d >= now && d <= weekEnd;
    }).length;

    return { total, disposed, upcomingThisWeek };
  }, [entries]);

  // Filtered + sorted
  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    const list = q
      ? entries.filter(e => e.caseName.toLowerCase().includes(q) || e.caseNumber.toLowerCase().includes(q))
      : entries;
    return [...list].sort((a, b) => {
      // Disposed go to end
      if (a.stage === 'Disposed' && b.stage !== 'Disposed') return 1;
      if (b.stage === 'Disposed' && a.stage !== 'Disposed') return -1;
      return new Date(a.nextHearingDate).getTime() - new Date(b.nextHearingDate).getTime();
    });
  }, [entries, search]);

  // Modal helpers
  const openAdd = useCallback(() => {
    setForm(emptyForm());
    setEditingId(null);
    setModalOpen(true);
  }, []);

  const openEdit = useCallback((entry: CaseDiaryEntry) => {
    setForm({
      caseName: entry.caseName,
      caseNumber: entry.caseNumber,
      court: entry.court,
      nextHearingDate: entry.nextHearingDate,
      stage: entry.stage,
      notes: entry.notes,
    });
    setEditingId(entry.id);
    setModalOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setModalOpen(false);
    setEditingId(null);
  }, []);

  const handleSave = useCallback(() => {
    if (!form.caseName.trim() || !form.caseNumber.trim()) return;

    if (editingId) {
      setEntries(prev =>
        prev.map(e =>
          e.id === editingId ? { ...e, ...form } : e,
        ),
      );
    } else {
      const newEntry: CaseDiaryEntry = {
        ...form,
        id: generateId(),
        createdAt: new Date().toISOString(),
      };
      setEntries(prev => [...prev, newEntry]);
    }
    closeModal();
  }, [form, editingId, closeModal]);

  const handleDelete = useCallback((id: string) => {
    setEntries(prev => prev.filter(e => e.id !== id));
    setDeleteConfirm(null);
  }, []);

  const updateField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm(prev => ({ ...prev, [key]: value }));
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-brand-50 rounded-xl flex items-center justify-center">
            <BookOpen className="w-5 h-5 text-brand-600" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-serif font-bold text-gray-900">Case Diary</h1>
            <p className="text-gray-500 text-sm hidden sm:block">Track your cases, hearings, and court dates</p>
          </div>
        </div>
        <button
          onClick={openAdd}
          className="flex items-center gap-2 bg-brand-600 text-white px-4 py-2.5 rounded-xl font-medium hover:bg-brand-700 transition-colors shadow-sm text-sm"
        >
          <Plus className="w-4 h-4" /> <span className="hidden sm:inline">Add Case</span>
        </button>
      </div>

      {/* Stats Bar */}
      {entries.length > 0 && (
        <div className="mt-4 mb-6 grid grid-cols-3 gap-3">
          <div className="bg-white rounded-2xl border border-gray-100 p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-50 flex items-center justify-center shrink-0">
              <Briefcase className="w-5 h-5 text-brand-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
              <p className="text-xs text-gray-500 font-medium">Total Cases</p>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-gray-100 p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{stats.upcomingThisWeek}</p>
              <p className="text-xs text-gray-500 font-medium">This Week</p>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-gray-100 p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{stats.disposed}</p>
              <p className="text-xs text-gray-500 font-medium">Disposed</p>
            </div>
          </div>
        </div>
      )}

      {/* Search */}
      {entries.length > 0 && (
        <div className="mb-6 relative">
          <Search className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by case name or number..."
            className="w-full ps-10 pe-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 transition-all placeholder:text-gray-400"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute end-3 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="w-4 h-4 text-gray-400" />
            </button>
          )}
        </div>
      )}

      {/* Content */}
      {entries.length === 0 ? (
        /* Empty State */
        <div className="flex flex-col items-center justify-center py-20 animate-fade-in">
          <div className="w-24 h-24 bg-brand-50 rounded-full flex items-center justify-center mb-6">
            <Scale className="w-12 h-12 text-brand-300" />
          </div>
          <h2 className="text-xl font-serif font-bold text-gray-900 mb-2">No cases yet</h2>
          <p className="text-gray-500 text-sm text-center max-w-sm mb-6">
            Start tracking your legal cases by adding your first case diary entry. Stay on top of hearing dates and case stages.
          </p>
          <button
            onClick={openAdd}
            className="flex items-center gap-2 bg-brand-600 text-white px-6 py-3 rounded-xl font-medium hover:bg-brand-700 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" /> Add Your First Case
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 animate-fade-in">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
            <Search className="w-8 h-8 text-gray-300" />
          </div>
          <h3 className="font-semibold text-gray-900 mb-1">No matching cases</h3>
          <p className="text-gray-500 text-sm">Try a different search term</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((entry, i) => {
            const urg = urgencyColor(entry.nextHearingDate);
            const days = daysUntil(entry.nextHearingDate);
            const isDisposed = entry.stage === 'Disposed';

            return (
              <div
                key={entry.id}
                className={`group bg-white rounded-2xl border border-gray-100 hover:border-brand-200 hover:shadow-lg transition-all duration-200 animate-fade-in relative overflow-hidden ${isDisposed ? 'opacity-70' : ''}`}
                style={{ animationDelay: `${i * 40}ms` }}
              >
                {/* Top urgency strip */}
                {!isDisposed && (
                  <div className={`h-1 ${days < 0 ? 'bg-gray-300' : days < 7 ? 'bg-gradient-to-r from-red-400 to-red-600' : days < 30 ? 'bg-gradient-to-r from-amber-400 to-amber-600' : 'bg-gradient-to-r from-emerald-400 to-emerald-600'}`} />
                )}
                {isDisposed && <div className="h-1 bg-gray-200" />}

                <div className="p-5">
                  {/* Header row */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-gray-900 truncate leading-snug group-hover:text-brand-700 transition-colors">
                        {entry.caseName}
                      </h3>
                      <p className="text-xs text-gray-400 font-medium mt-0.5 truncate">{entry.caseNumber}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => openEdit(entry)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                        aria-label="Edit case"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setDeleteConfirm(entry.id)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        aria-label="Delete case"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Court */}
                  <p className="text-sm text-gray-500 flex items-center gap-1.5 mb-3">
                    <Scale className="w-3.5 h-3.5 shrink-0 text-gray-400" />
                    <span className="truncate">{entry.court || 'No court specified'}</span>
                  </p>

                  {/* Pills row */}
                  <div className="flex flex-wrap gap-2 mb-3">
                    <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${stageColor(entry.stage)}`}>
                      {entry.stage}
                    </span>
                    {!isDisposed && (
                      <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full inline-flex items-center gap-1 ${urg.bg} ${urg.text}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${urg.dot}`} />
                        {days < 0 ? `${Math.abs(days)}d overdue` : days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `${days}d away`}
                      </span>
                    )}
                  </div>

                  {/* Notes */}
                  {entry.notes && (
                    <p className="text-xs text-gray-400 line-clamp-2 leading-relaxed mb-3">
                      {entry.notes}
                    </p>
                  )}

                  {/* Footer */}
                  <div className="pt-3 border-t border-gray-50 flex items-center justify-between text-xs">
                    <span className="text-gray-500 font-medium flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-gray-400" />
                      {formatDate(entry.nextHearingDate)}
                    </span>
                    <span className="text-gray-400">
                      Added {formatDate(entry.createdAt)}
                    </span>
                  </div>
                </div>

                {/* Delete confirmation overlay */}
                {deleteConfirm === entry.id && (
                  <div className="absolute inset-0 bg-white/95 backdrop-blur-sm flex flex-col items-center justify-center p-5 z-10 animate-fade-in rounded-2xl">
                    <AlertCircle className="w-8 h-8 text-red-500 mb-2" />
                    <p className="text-sm font-semibold text-gray-900 mb-1">Delete this case?</p>
                    <p className="text-xs text-gray-500 mb-4 text-center">This action cannot be undone.</p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setDeleteConfirm(null)}
                        className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => handleDelete(entry.id)}
                        className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={closeModal} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-auto animate-fade-in">
            {/* Modal header */}
            <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between rounded-t-2xl z-10">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-brand-50 flex items-center justify-center">
                  <FileText className="w-4 h-4 text-brand-600" />
                </div>
                <h2 className="font-serif font-bold text-lg text-gray-900">
                  {editingId ? 'Edit Case' : 'Add New Case'}
                </h2>
              </div>
              <button onClick={closeModal} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            {/* Modal body */}
            <div className="px-6 py-5 space-y-4">
              {/* Case Name */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                  Case Name <span className="text-red-500">*</span>
                </label>
                <input
                  value={form.caseName}
                  onChange={e => updateField('caseName', e.target.value)}
                  placeholder="e.g., Ram Kumar vs State of UP"
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 transition-all placeholder:text-gray-400"
                />
              </div>

              {/* Case Number */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                  Case Number <span className="text-red-500">*</span>
                </label>
                <input
                  value={form.caseNumber}
                  onChange={e => updateField('caseNumber', e.target.value)}
                  placeholder="e.g., CRL.A. 1234/2025"
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 transition-all placeholder:text-gray-400"
                />
              </div>

              {/* Court */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Court</label>
                <input
                  value={form.court}
                  onChange={e => updateField('court', e.target.value)}
                  placeholder="e.g., Delhi High Court"
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 transition-all placeholder:text-gray-400"
                />
              </div>

              {/* Next Hearing Date + Stage row */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Next Hearing</label>
                  <input
                    type="date"
                    value={form.nextHearingDate}
                    onChange={e => updateField('nextHearingDate', e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Stage</label>
                  <select
                    value={form.stage}
                    onChange={e => updateField('stage', e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 transition-all bg-white"
                  >
                    {STAGES.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Notes</label>
                <textarea
                  value={form.notes}
                  onChange={e => updateField('notes', e.target.value)}
                  rows={3}
                  placeholder="Any additional details or observations..."
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 transition-all placeholder:text-gray-400 resize-none"
                />
              </div>
            </div>

            {/* Modal footer */}
            <div className="sticky bottom-0 bg-white border-t border-gray-100 px-6 py-4 flex items-center justify-end gap-3 rounded-b-2xl">
              <button
                onClick={closeModal}
                className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={!form.caseName.trim() || !form.caseNumber.trim()}
                className="px-5 py-2.5 text-sm font-medium text-white bg-brand-600 rounded-xl hover:bg-brand-700 transition-colors shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {editingId ? 'Save Changes' : 'Add Case'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
