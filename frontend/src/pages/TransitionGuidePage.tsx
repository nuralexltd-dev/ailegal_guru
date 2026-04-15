import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRightLeft,
  Search,
  BookOpen,
  Clock,
  ExternalLink,
  BarChart3,
  ArrowRight,
} from 'lucide-react';
import { getBnsIpcMap } from '../services/api';
import type { BnsIpcMapping } from '../types';

type Tab = 'bns-ipc' | 'bnss-crpc' | 'bsa-evidence';

const TABS: { key: Tab; oldLabel: string; newLabel: string; oldCode: string; newCode: string }[] = [
  { key: 'bns-ipc', oldLabel: 'IPC', newLabel: 'BNS', oldCode: 'Indian Penal Code, 1860', newCode: 'Bharatiya Nyaya Sanhita, 2023' },
  { key: 'bnss-crpc', oldLabel: 'CrPC', newLabel: 'BNSS', oldCode: 'Code of Criminal Procedure, 1973', newCode: 'Bharatiya Nagarik Suraksha Sanhita, 2023' },
  { key: 'bsa-evidence', oldLabel: 'Evidence Act', newLabel: 'BSA', oldCode: 'Indian Evidence Act, 1872', newCode: 'Bharatiya Sakshya Adhiniyam, 2023' },
];

function classifyMapping(entry: BnsIpcMapping): 'direct' | 'modified' {
  // Heuristic: if section numbers differ significantly or title contains keywords suggesting changes
  const bns = entry.bns_section.replace(/[^0-9]/g, '');
  const ipc = entry.ipc_section.replace(/[^0-9]/g, '');
  if (bns === ipc) return 'direct';
  const title = (entry.title || '').toLowerCase();
  if (title.includes('modified') || title.includes('amended') || title.includes('new')) return 'modified';
  // If numbers are different, treat as modified
  return bns !== ipc ? 'modified' : 'direct';
}

export default function TransitionGuidePage() {
  const [activeTab, setActiveTab] = useState<Tab>('bns-ipc');
  const [mappings, setMappings] = useState<BnsIpcMapping[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    getBnsIpcMap()
      .then((data: BnsIpcMapping[]) => setMappings(data))
      .catch(() => setError('Failed to load mapping data. Please try again later.'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    if (!search.trim()) return mappings;
    const q = search.toLowerCase().trim();
    return mappings.filter(
      (m) =>
        m.bns_section.toLowerCase().includes(q) ||
        m.ipc_section.toLowerCase().includes(q) ||
        (m.title || '').toLowerCase().includes(q)
    );
  }, [mappings, search]);

  const stats = useMemo(() => {
    const direct = mappings.filter((m) => classifyMapping(m) === 'direct').length;
    return { total: mappings.length, direct, modified: mappings.length - direct };
  }, [mappings]);

  const currentTabInfo = TABS.find((t) => t.key === activeTab)!;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-start gap-4 mb-4">
          <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-500/20 shrink-0">
            <ArrowRightLeft className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900">
              Law Transition Guide
            </h1>
            <p className="text-gray-500 mt-1 max-w-2xl leading-relaxed">
              India's criminal law framework was overhauled on 1 July 2024. The Indian Penal Code
              (IPC), Code of Criminal Procedure (CrPC), and Indian Evidence Act were replaced by the
              Bharatiya Nyaya Sanhita (BNS), Bharatiya Nagarik Suraksha Sanhita (BNSS), and
              Bharatiya Sakshya Adhiniyam (BSA) respectively. Use this guide to find the
              corresponding new section for any old provision.
            </p>
          </div>
        </div>

        {/* Stats */}
        {!loading && !error && mappings.length > 0 && (
          <div className="grid grid-cols-3 gap-3 sm:gap-4 mt-6">
            <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
              <div className="flex items-center gap-2 mb-1">
                <BarChart3 className="w-4 h-4 text-indigo-500" />
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  Total Mapped
                </span>
              </div>
              <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
            </div>
            <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  Direct
                </span>
              </div>
              <p className="text-2xl font-bold text-emerald-600">{stats.direct}</p>
            </div>
            <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  Modified
                </span>
              </div>
              <p className="text-2xl font-bold text-amber-600">{stats.modified}</p>
            </div>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-gray-100 rounded-xl mb-6 overflow-x-auto">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => {
              setActiveTab(tab.key);
              setSearch('');
            }}
            className={`flex-1 min-w-[120px] px-4 py-2.5 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
              activeTab === tab.key
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab.newLabel} &harr; {tab.oldLabel}
          </button>
        ))}
      </div>

      {/* Active tab content */}
      {activeTab === 'bns-ipc' ? (
        <>
          {/* Search */}
          <div className="relative mb-6">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by section number or keyword (e.g. &quot;302&quot; or &quot;murder&quot;)..."
              className="w-full pl-10 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-400 transition-all placeholder:text-gray-400"
            />
          </div>

          {/* Legend */}
          <div className="flex flex-wrap gap-4 mb-4 text-xs font-medium text-gray-500">
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-3 rounded-sm bg-emerald-100 border border-emerald-300" />
              Direct equivalent
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-3 rounded-sm bg-amber-100 border border-amber-300" />
              Modified / renumbered
            </span>
          </div>

          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="h-20 bg-gray-100 rounded-2xl animate-pulse"
                />
              ))}
            </div>
          ) : error ? (
            <div className="text-center py-16">
              <BookOpen className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">{error}</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16">
              <Search className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-900 font-semibold mb-1">No sections found</p>
              <p className="text-gray-500 text-sm">
                {search
                  ? `No results for "${search}". Try a different section number or keyword.`
                  : 'No mapping data available.'}
              </p>
            </div>
          ) : (
            <>
              <p className="text-sm text-gray-500 mb-4 font-medium">
                Showing {filtered.length} of {mappings.length} mapped sections
              </p>

              {/* Table header - desktop */}
              <div className="hidden sm:grid grid-cols-12 gap-4 px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                <div className="col-span-2">IPC Section</div>
                <div className="col-span-1 flex justify-center">
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
                <div className="col-span-2">BNS Section</div>
                <div className="col-span-5">Title / Description</div>
                <div className="col-span-2 text-right">Status</div>
              </div>

              <div className="space-y-2 sm:space-y-1">
                {filtered.map((entry, i) => {
                  const type = classifyMapping(entry);
                  const isGreen = type === 'direct';
                  return (
                    <div
                      key={`${entry.bns_section}-${entry.ipc_section}-${i}`}
                      className={`group bg-white rounded-2xl sm:rounded-xl border p-4 sm:px-5 sm:py-3.5 transition-all hover:shadow-md animate-fade-in ${
                        isGreen
                          ? 'border-emerald-100 hover:border-emerald-200'
                          : 'border-amber-100 hover:border-amber-200'
                      }`}
                      style={{ animationDelay: `${Math.min(i * 15, 300)}ms` }}
                    >
                      {/* Mobile layout */}
                      <div className="sm:hidden">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="px-2.5 py-0.5 text-xs font-bold rounded-md bg-amber-100 text-amber-700">
                            IPC {entry.ipc_section}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-gray-400" />
                          <span className="px-2.5 py-0.5 text-xs font-bold rounded-md bg-blue-100 text-blue-700">
                            BNS {entry.bns_section}
                          </span>
                          <span
                            className={`ml-auto px-2 py-0.5 text-[10px] font-bold rounded-full ${
                              isGreen
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-amber-100 text-amber-700'
                            }`}
                          >
                            {isGreen ? 'Direct' : 'Modified'}
                          </span>
                        </div>
                        {entry.title && (
                          <p className="text-sm text-gray-700 leading-relaxed">
                            {entry.title}
                          </p>
                        )}
                        <Link
                          to={`/legal?search=${encodeURIComponent(entry.bns_section)}&law_code=BNS`}
                          className="inline-flex items-center gap-1 mt-2 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                        >
                          View section <ExternalLink className="w-3 h-3" />
                        </Link>
                      </div>

                      {/* Desktop layout */}
                      <div className="hidden sm:grid grid-cols-12 gap-4 items-center">
                        <div className="col-span-2">
                          <span className="px-2.5 py-1 text-xs font-bold rounded-md bg-amber-100 text-amber-700">
                            IPC {entry.ipc_section}
                          </span>
                        </div>
                        <div className="col-span-1 flex justify-center">
                          <ArrowRight className="w-4 h-4 text-gray-300 group-hover:text-indigo-400 transition-colors" />
                        </div>
                        <div className="col-span-2">
                          <Link
                            to={`/legal?search=${encodeURIComponent(entry.bns_section)}&law_code=BNS`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-md bg-blue-100 text-blue-700 hover:bg-blue-200 transition-colors"
                          >
                            BNS {entry.bns_section}
                            <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                          </Link>
                        </div>
                        <div className="col-span-5 min-w-0">
                          <p className="text-sm text-gray-700 truncate" title={entry.title}>
                            {entry.title || '--'}
                          </p>
                        </div>
                        <div className="col-span-2 text-right">
                          <span
                            className={`inline-block px-2.5 py-1 text-[11px] font-bold rounded-full ${
                              isGreen
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            {isGreen ? 'Direct' : 'Modified'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </>
      ) : (
        /* Coming Soon for BNSS and BSA tabs */
        <div className="text-center py-20">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gray-100 mb-4">
            <Clock className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">
            {currentTabInfo.newLabel} &harr; {currentTabInfo.oldLabel} Mapping
          </h3>
          <p className="text-gray-500 max-w-md mx-auto mb-2 leading-relaxed">
            The mapping between <strong>{currentTabInfo.oldCode}</strong> and{' '}
            <strong>{currentTabInfo.newCode}</strong> is being compiled and will be available soon.
          </p>
          <p className="text-sm text-gray-400">
            In the meantime, you can use the BNS &harr; IPC mapping tab above.
          </p>
        </div>
      )}
    </div>
  );
}
