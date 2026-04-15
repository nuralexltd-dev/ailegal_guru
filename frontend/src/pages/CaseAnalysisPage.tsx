import { useState, useRef, useCallback, useEffect } from 'react';
import {
  Gavel, Upload, FileText, X, Loader2, CheckCircle2, AlertTriangle, ArrowRight,
  Shield, ChevronDown, ChevronUp, Copy, Check, BookOpen, MessageSquare,
  ClipboardList, HelpCircle, Download, Globe, Scale,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLanguageStore } from '../store/languageStore';
import { createChatSession, sendCaseAnalysis, sendChatMessage } from '../services/api';
import type {
  CaseAnalysis, ReferencedSection, CasePrecedent, CounterArgument,
  EvidenceItem, CrossExamQuestion, CaseSubScores,
} from '../types';

/* ═══════════════════════════════════════════
   UTILITY COMPONENTS
   ═══════════════════════════════════════════ */

function CopyBtn({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-gray-500 hover:text-gray-800 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
    >
      {copied ? <><Check className="w-3 h-3 text-emerald-500" /> Copied</> : <><Copy className="w-3 h-3" /> Copy</>}
    </button>
  );
}

/* ═══════════════════════════════════════════
   RADIAL GAUGE — Win Probability
   ═══════════════════════════════════════════ */

function RadialGauge({ value, size = 180 }: { value: number; size?: number }) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - 20) / 2;
  const cx = size / 2;
  const cy = size / 2 + 10;
  const startAngle = Math.PI;
  const endAngle = 0;
  const sweep = startAngle - (startAngle - endAngle) * (clamped / 100);

  const bgPath = describeArc(cx, cy, radius, endAngle, startAngle);
  const valuePath = describeArc(cx, cy, radius, sweep, startAngle);

  const color = clamped >= 70 ? '#059669' : clamped >= 40 ? '#D97706' : '#DC2626';
  const label = clamped >= 70 ? 'Favorable' : clamped >= 40 ? 'Moderate' : 'Weak';

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size * 0.6} viewBox={`0 0 ${size} ${size * 0.6 + 10}`}>
        <path d={bgPath} fill="none" stroke="#E5E7EB" strokeWidth="12" strokeLinecap="round" />
        <path d={valuePath} fill="none" stroke={color} strokeWidth="12" strokeLinecap="round" />
        <text x={cx} y={cy - 15} textAnchor="middle" className="text-3xl font-bold" fill={color}>{clamped}%</text>
        <text x={cx} y={cy + 5} textAnchor="middle" className="text-xs font-medium" fill="#6B7280">{label}</text>
      </svg>
      <p className="text-xs text-gray-500 -mt-1">Win Probability</p>
    </div>
  );
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const x1 = cx + r * Math.cos(startAngle);
  const y1 = cy - r * Math.sin(startAngle);
  const x2 = cx + r * Math.cos(endAngle);
  const y2 = cy - r * Math.sin(endAngle);
  const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 0 ${x2} ${y2}`;
}

/* ═══════════════════════════════════════════
   SUB-SCORE BARS
   ═══════════════════════════════════════════ */

function SubScoreBars({ scores }: { scores: CaseSubScores }) {
  const items = [
    { label: 'Legal Merit', value: scores.legal_merit, color: '#4F46E5' },
    { label: 'Evidence Strength', value: scores.evidence_strength, color: '#059669' },
    { label: 'Precedent Support', value: scores.precedent_support, color: '#7C3AED' },
    { label: 'Procedural Compliance', value: scores.procedural_compliance, color: '#D97706' },
  ];
  return (
    <div className="space-y-2.5">
      {items.map(({ label, value, color }) => (
        <div key={label}>
          <div className="flex justify-between text-xs mb-1">
            <span className="font-medium text-gray-600">{label}</span>
            <span className="font-bold" style={{ color }}>{value ?? 0}/10</span>
          </div>
          <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-1000 ease-out"
              style={{ width: `${((value ?? 0) / 10) * 100}%`, backgroundColor: color }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ═══════════════════════════════════════════
   PROGRESSIVE LOADING
   ═══════════════════════════════════════════ */

const LOADING_STEPS = [
  { icon: '📄', label: 'Reading document...' },
  { icon: '🔍', label: 'Identifying legal issues...' },
  { icon: '⚖️', label: 'Analyzing case strength...' },
  { icon: '📚', label: 'Finding relevant sections & precedents...' },
  { icon: '✍️', label: 'Generating drafts & strategies...' },
  { icon: '📊', label: 'Preparing analysis report...' },
];

function ProgressiveLoader() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => {
      setStep(s => s < LOADING_STEPS.length - 1 ? s + 1 : s);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="max-w-md mx-auto py-12">
      <div className="space-y-3">
        {LOADING_STEPS.map((s, i) => (
          <div key={i} className={`flex items-center gap-3 transition-all duration-500 ${i <= step ? 'opacity-100' : 'opacity-30'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm ${i < step ? 'bg-emerald-100' : i === step ? 'bg-indigo-100 animate-pulse' : 'bg-gray-100'}`}>
              {i < step ? <Check className="w-4 h-4 text-emerald-600" /> : <span>{s.icon}</span>}
            </div>
            <span className={`text-sm ${i === step ? 'font-semibold text-indigo-700' : i < step ? 'text-emerald-700' : 'text-gray-400'}`}>
              {s.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   TAB SYSTEM
   ═══════════════════════════════════════════ */

const TABS = [
  { id: 'overview', label: 'Overview', icon: Scale },
  { id: 'analysis', label: 'Analysis', icon: CheckCircle2 },
  { id: 'drafts', label: 'Drafts', icon: FileText },
  { id: 'strategy', label: 'Strategy', icon: MessageSquare },
  { id: 'evidence', label: 'Evidence', icon: ClipboardList },
  { id: 'next', label: 'Next Steps', icon: ArrowRight },
] as const;

type TabId = typeof TABS[number]['id'];

function TabBar({ active, onChange, analysis }: { active: TabId; onChange: (t: TabId) => void; analysis: CaseAnalysis }) {
  const hasDrafts = !!(analysis.draft_petition || analysis.draft_arguments);
  const hasStrategy = analysis.counter_arguments.length > 0 || analysis.cross_examination.length > 0;
  const hasEvidence = analysis.evidence_checklist.length > 0 || analysis.similar_precedents.length > 0;

  return (
    <div className="sticky top-0 z-10 bg-white/80 backdrop-blur-md border-b border-gray-200 -mx-4 px-4 overflow-x-auto">
      <div className="flex gap-1 min-w-max py-1">
        {TABS.map(tab => {
          const Icon = tab.icon;
          const hasDot = (tab.id === 'drafts' && hasDrafts) || (tab.id === 'strategy' && hasStrategy) || (tab.id === 'evidence' && hasEvidence);
          return (
            <button
              key={tab.id}
              onClick={() => onChange(tab.id)}
              className={`relative flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium rounded-lg transition-all ${
                active === tab.id
                  ? 'text-indigo-700 bg-indigo-50'
                  : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
              {hasDot && <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-indigo-500 rounded-full" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   OVERVIEW TAB
   ═══════════════════════════════════════════ */

function OverviewTab({ analysis }: { analysis: CaseAnalysis }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
      {/* Left: Summary + Sections */}
      <div className="md:col-span-3 space-y-4">
        {/* Case header */}
        <div className="bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-200 rounded-2xl p-5">
          <div className="flex items-start justify-between mb-3">
            <div>
              {analysis.case_type && (
                <span className="inline-block px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-indigo-100 text-indigo-700 rounded-full mb-2">
                  {analysis.case_type}
                </span>
              )}
              {analysis.parties && <p className="text-sm font-semibold text-gray-800">{analysis.parties}</p>}
            </div>
          </div>
          {analysis.case_summary && (
            <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">{analysis.case_summary}</p>
          )}
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-4 gap-2">
          {[
            { label: 'Strong', value: analysis.strong_points.length, color: 'text-emerald-600 bg-emerald-50' },
            { label: 'Weak', value: analysis.weak_points.length, color: 'text-red-600 bg-red-50' },
            { label: 'Sections', value: analysis.relevant_sections.length, color: 'text-indigo-600 bg-indigo-50' },
            { label: 'Precedents', value: analysis.similar_precedents.length, color: 'text-violet-600 bg-violet-50' },
          ].map(s => (
            <div key={s.label} className={`rounded-xl p-3 text-center ${s.color}`}>
              <p className="text-2xl font-bold">{s.value}</p>
              <p className="text-[10px] font-medium uppercase tracking-wider">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Relevant Sections */}
        {analysis.relevant_sections.length > 0 && (
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
            <h3 className="text-sm font-bold text-gray-800 mb-2">Applicable Legal Sections</h3>
            <div className="flex flex-wrap gap-1.5">
              {analysis.relevant_sections.map((sec, i) => (
                <span key={i} className="px-2 py-1 text-xs font-medium bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-lg">
                  {sec.law_code} {sec.section_number}{sec.title ? ` - ${sec.title}` : ''}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right: Gauge + Sub-scores */}
      <div className="md:col-span-2 space-y-4">
        <div className="bg-white border border-gray-200 rounded-2xl p-5 text-center shadow-sm">
          {analysis.win_probability != null ? (
            <RadialGauge value={analysis.win_probability} />
          ) : (
            <div className="py-6">
              <p className="text-3xl font-bold text-gray-300">N/A</p>
              <p className="text-xs text-gray-400 mt-1">Win Probability</p>
            </div>
          )}
        </div>
        {analysis.sub_scores && (
          <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
            <h3 className="text-sm font-bold text-gray-800 mb-3">Score Breakdown</h3>
            <SubScoreBars scores={analysis.sub_scores} />
          </div>
        )}
        {analysis.risk_assessment && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
            <h3 className="text-xs font-bold text-amber-700 uppercase tracking-wider mb-1">Risk Assessment</h3>
            <p className="text-sm text-amber-900">{analysis.risk_assessment}</p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   ANALYSIS TAB
   ═══════════════════════════════════════════ */

function ListSection({ title, icon, color, items }: {
  title: string; icon: React.ReactNode; color: string; items: string[];
}) {
  if (!items.length) return null;
  return (
    <div className={`p-4 rounded-xl border ${color}`}>
      <h3 className="text-sm font-bold mb-2.5 flex items-center gap-2">{icon} {title}</h3>
      <ul className="space-y-1.5">
        {items.map((item, i) => (
          <li key={i} className="flex items-start gap-2 text-sm leading-relaxed">
            <span className="font-semibold text-gray-400 mt-0.5 shrink-0">{i + 1}.</span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function AnalysisTab({ analysis }: { analysis: CaseAnalysis }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <ListSection title="Strong Points" icon={<CheckCircle2 className="w-4 h-4 text-emerald-600" />} color="bg-emerald-50/70 border-emerald-200 text-emerald-900" items={analysis.strong_points} />
      <ListSection title="Weak Points" icon={<AlertTriangle className="w-4 h-4 text-red-600" />} color="bg-red-50/70 border-red-200 text-red-900" items={analysis.weak_points} />
      <ListSection title="How to Improve" icon={<ArrowRight className="w-4 h-4 text-blue-600" />} color="bg-blue-50/70 border-blue-200 text-blue-900" items={analysis.improvement_suggestions} />
      <ListSection title="Strengthening Strategies" icon={<Shield className="w-4 h-4 text-amber-600" />} color="bg-amber-50/70 border-amber-200 text-amber-900" items={analysis.strengthening_strategies} />
    </div>
  );
}

/* ═══════════════════════════════════════════
   DRAFTS TAB
   ═══════════════════════════════════════════ */

function DraftBlock({ title, content }: { title: string; content?: string }) {
  if (!content) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100 bg-gray-50/50">
        <h3 className="text-sm font-bold text-gray-800">{title}</h3>
        <div className="flex gap-2">
          <CopyBtn text={content} />
          <button
            onClick={() => {
              import('jspdf').then(({ jsPDF }) => {
                const doc = new jsPDF();
                doc.setFontSize(14);
                doc.text(title, 20, 20);
                doc.setFontSize(10);
                const lines = doc.splitTextToSize(content, 170);
                doc.text(lines, 20, 35);
                doc.setFontSize(8);
                doc.setTextColor(150);
                doc.text('Generated by AI Legal Guru - This is not legal advice', 20, 285);
                doc.save(`${title.toLowerCase().replace(/\s+/g, '_')}.pdf`);
              });
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-indigo-600 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition-colors"
          >
            <Download className="w-3 h-3" /> PDF
          </button>
        </div>
      </div>
      <div className="p-5 max-h-96 overflow-y-auto">
        <div className="prose prose-sm max-w-none text-gray-700 leading-relaxed whitespace-pre-wrap">{content}</div>
      </div>
    </div>
  );
}

function DraftsTab({ analysis }: { analysis: CaseAnalysis }) {
  if (!analysis.draft_petition && !analysis.draft_arguments) {
    return <p className="text-sm text-gray-400 text-center py-8">No drafts generated for this case.</p>;
  }
  return (
    <div className="space-y-4">
      <DraftBlock title="Draft Petition" content={analysis.draft_petition} />
      <DraftBlock title="Draft Arguments" content={analysis.draft_arguments} />
    </div>
  );
}

/* ═══════════════════════════════════════════
   STRATEGY TAB — Counter Args (side-by-side) + Cross-Exam
   ═══════════════════════════════════════════ */

function StrategyTab({ analysis }: { analysis: CaseAnalysis }) {
  return (
    <div className="space-y-4">
      {/* Counter Arguments — Side by Side */}
      {analysis.counter_arguments.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100 bg-orange-50/50">
            <h3 className="text-sm font-bold text-orange-800 flex items-center gap-2">
              <MessageSquare className="w-4 h-4" /> Counter Arguments & Rebuttals
            </h3>
          </div>
          <div className="divide-y divide-gray-100">
            {analysis.counter_arguments.map((ca, i) => (
              <div key={i} className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-gray-100">
                <div className="p-4 bg-red-50/30">
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="px-1.5 py-0.5 text-[10px] font-bold bg-red-100 text-red-700 rounded">OPPOSING</span>
                  </div>
                  <p className="text-sm text-red-800">{ca.argument}</p>
                </div>
                <div className="p-4 bg-emerald-50/30">
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="px-1.5 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-700 rounded">YOUR COUNTER</span>
                  </div>
                  <p className="text-sm text-emerald-800">{ca.counter}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Cross-Examination */}
      {analysis.cross_examination.length > 0 && (
        <div className="bg-pink-50/50 border border-pink-200 rounded-2xl p-5">
          <h3 className="text-sm font-bold text-pink-800 mb-3 flex items-center gap-2">
            <HelpCircle className="w-4 h-4" /> Cross-Examination Questions
          </h3>
          <div className="space-y-4">
            {analysis.cross_examination.map((w, i) => (
              <div key={i}>
                <p className="text-xs font-bold text-pink-700 uppercase tracking-wider mb-2">{w.witness}</p>
                <ul className="space-y-1.5 ml-1">
                  {w.questions.map((q, j) => (
                    <li key={j} className="flex items-start gap-2 text-sm text-pink-900">
                      <span className="text-pink-400 shrink-0 font-semibold">Q{j + 1}.</span>
                      {q}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {!analysis.counter_arguments.length && !analysis.cross_examination.length && (
        <p className="text-sm text-gray-400 text-center py-8">No strategy data generated for this case.</p>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════
   EVIDENCE TAB — Interactive Checklist + Precedents
   ═══════════════════════════════════════════ */

function EvidenceTab({ analysis }: { analysis: CaseAnalysis }) {
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const toggle = (i: number) => {
    setChecked(prev => {
      const next = new Set(prev);
      next.has(i) ? next.delete(i) : next.add(i);
      return next;
    });
  };
  const total = analysis.evidence_checklist.length;
  const done = checked.size;
  const priorityColors: Record<string, string> = {
    Critical: 'bg-red-100 text-red-700',
    Important: 'bg-amber-100 text-amber-700',
    Supporting: 'bg-blue-100 text-blue-700',
  };

  return (
    <div className="space-y-4">
      {/* Evidence Checklist */}
      {total > 0 && (
        <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100 bg-teal-50/50">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-teal-800 flex items-center gap-2">
                <ClipboardList className="w-4 h-4" /> Evidence Checklist
              </h3>
              <span className="text-xs font-medium text-teal-600">{done}/{total} collected</span>
            </div>
            <div className="mt-2 h-2 bg-teal-100 rounded-full overflow-hidden">
              <div className="h-full bg-teal-500 rounded-full transition-all duration-500" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
            </div>
          </div>
          <div className="divide-y divide-gray-100">
            {analysis.evidence_checklist.map((e, i) => (
              <label key={i} className={`flex items-center gap-3 px-5 py-3 cursor-pointer hover:bg-gray-50 transition-colors ${checked.has(i) ? 'bg-emerald-50/30' : ''}`}>
                <input type="checkbox" checked={checked.has(i)} onChange={() => toggle(i)} className="w-4 h-4 rounded border-gray-300 text-teal-600 focus:ring-teal-500" />
                <span className={`flex-1 text-sm ${checked.has(i) ? 'line-through text-gray-400' : 'text-gray-700'}`}>{e.item}</span>
                {e.priority && (
                  <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${priorityColors[e.priority] || 'bg-gray-100 text-gray-600'}`}>
                    {e.priority}
                  </span>
                )}
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Similar Precedents */}
      {analysis.similar_precedents.length > 0 && (
        <div className="bg-violet-50/50 border border-violet-200 rounded-2xl p-5">
          <h3 className="text-sm font-bold text-violet-800 mb-3 flex items-center gap-2">
            <BookOpen className="w-4 h-4" /> Similar Case Precedents
          </h3>
          <div className="space-y-2.5">
            {analysis.similar_precedents.map((p, i) => (
              <div key={i} className="bg-white/70 border border-violet-100 rounded-xl p-4">
                <p className="text-sm font-semibold text-violet-900">{p.case_name}</p>
                {p.citation && <p className="text-xs text-violet-600 mt-0.5">{p.citation}</p>}
                {p.relevance && <p className="text-xs text-gray-600 mt-1.5 leading-snug">{p.relevance}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════
   NEXT STEPS TAB — Timeline
   ═══════════════════════════════════════════ */

function NextStepsTab({ analysis }: { analysis: CaseAnalysis }) {
  const [done, setDone] = useState<Set<number>>(new Set());
  if (!analysis.recommended_next_steps.length) {
    return <p className="text-sm text-gray-400 text-center py-8">No next steps generated.</p>;
  }
  return (
    <div className="relative pl-6">
      {/* Timeline line */}
      <div className="absolute left-[11px] top-2 bottom-2 w-0.5 bg-indigo-200" />
      <div className="space-y-4">
        {analysis.recommended_next_steps.map((step, i) => (
          <div key={i} className="relative flex items-start gap-4">
            <button
              onClick={() => setDone(prev => { const n = new Set(prev); n.has(i) ? n.delete(i) : n.add(i); return n; })}
              className={`absolute -left-6 w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                done.has(i) ? 'bg-emerald-500 border-emerald-500' : 'bg-white border-indigo-300 hover:border-indigo-500'
              }`}
            >
              {done.has(i) && <Check className="w-3 h-3 text-white" />}
            </button>
            <div className={`flex-1 bg-white border border-gray-200 rounded-xl p-4 shadow-sm transition-all ${done.has(i) ? 'opacity-60' : ''}`}>
              <div className="flex items-start gap-2">
                <span className="text-xs font-bold text-indigo-500 mt-0.5">Step {i + 1}</span>
              </div>
              <p className={`text-sm mt-1 ${done.has(i) ? 'line-through text-gray-400' : 'text-gray-700'}`}>{step}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   EXPLAIN TO CLIENT MODAL
   ═══════════════════════════════════════════ */

function ExplainToClientButton({ analysis }: { analysis: CaseAnalysis }) {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState('hi');
  const [loading, setLoading] = useState(false);
  const [explanation, setExplanation] = useState('');

  const languages = [
    { code: 'hi', name: 'Hindi' }, { code: 'bn', name: 'Bengali' }, { code: 'te', name: 'Telugu' },
    { code: 'mr', name: 'Marathi' }, { code: 'ta', name: 'Tamil' }, { code: 'gu', name: 'Gujarati' },
    { code: 'kn', name: 'Kannada' }, { code: 'ml', name: 'Malayalam' }, { code: 'pa', name: 'Punjabi' },
    { code: 'or', name: 'Odia' }, { code: 'ur', name: 'Urdu' }, { code: 'en', name: 'Simple English' },
  ];

  const generate = async () => {
    setLoading(true);
    setExplanation('');
    try {
      const session = await createChatSession();
      const summary = [
        `Case Summary: ${analysis.case_summary || ''}`,
        `Risk Assessment: ${analysis.risk_assessment || 'N/A'}`,
        `Win Probability: ${analysis.win_probability ?? 'N/A'}%`,
        `Strong Points: ${analysis.strong_points.join('; ')}`,
        `Weak Points: ${analysis.weak_points.join('; ')}`,
        `Next Steps: ${analysis.recommended_next_steps.join('; ')}`,
      ].join('\n');

      const langName = languages.find(l => l.code === lang)?.name || 'Hindi';
      const resp = await sendChatMessage(session.id,
        `Here is a legal case analysis. Explain it in very simple ${langName} that a common person (non-lawyer client) can understand. Use everyday language, no legal jargon. Structure as: "What happened", "What it means for you", "What to do next". Keep it under 300 words.\n\n${summary}`,
        lang
      );
      setExplanation(resp.message?.content || 'Could not generate explanation.');
    } catch {
      setExplanation('Failed to generate explanation. Please try again.');
    }
    setLoading(false);
  };

  return (
    <>
      <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-xl hover:bg-indigo-100 transition-colors">
        <Globe className="w-4 h-4" /> Explain to Client
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setOpen(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 max-h-[80vh] overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <h3 className="font-bold text-gray-900 flex items-center gap-2"><Globe className="w-5 h-5 text-indigo-600" /> Explain to Client</h3>
              <button onClick={() => setOpen(false)} className="p-1 hover:bg-gray-100 rounded-lg"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Language</label>
                <select value={lang} onChange={e => setLang(e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/30">
                  {languages.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
                </select>
              </div>
              <button onClick={generate} disabled={loading} className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-semibold rounded-xl hover:opacity-90 disabled:opacity-40 transition-all">
                {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Generating...</> : 'Generate Explanation'}
              </button>
              {explanation && (
                <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 max-h-60 overflow-y-auto">
                  <div className="flex justify-end mb-2"><CopyBtn text={explanation} /></div>
                  <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{explanation}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/* ═══════════════════════════════════════════
   EXPORT FULL REPORT
   ═══════════════════════════════════════════ */

function ExportReportButton({ analysis }: { analysis: CaseAnalysis }) {
  const exportPdf = async () => {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF();
    let y = 20;
    const pageH = 280;
    const addText = (text: string, size: number, bold = false) => {
      doc.setFontSize(size);
      if (bold) doc.setFont('helvetica', 'bold'); else doc.setFont('helvetica', 'normal');
      const lines = doc.splitTextToSize(text, 170);
      for (const line of lines) {
        if (y > pageH) { doc.addPage(); y = 20; }
        doc.text(line, 20, y);
        y += size * 0.5 + 1;
      }
    };
    const addSection = (title: string, items: string[]) => {
      if (!items.length) return;
      y += 4;
      addText(title, 12, true);
      y += 2;
      items.forEach((item, i) => addText(`${i + 1}. ${item}`, 10));
    };

    // Header
    addText('AI LEGAL GURU — CASE ANALYSIS REPORT', 16, true);
    y += 2;
    addText(`Generated: ${new Date().toLocaleDateString()}`, 9);
    y += 6;

    if (analysis.parties) addText(analysis.parties, 12, true);
    if (analysis.case_type) { addText(`Case Type: ${analysis.case_type}`, 10); }
    if (analysis.win_probability != null) addText(`Win Probability: ${analysis.win_probability}%`, 10);
    if (analysis.risk_assessment) addText(`Risk: ${analysis.risk_assessment}`, 10);
    y += 4;

    if (analysis.case_summary) { addText('Case Summary', 12, true); y += 2; addText(analysis.case_summary, 10); }
    addSection('Strong Points', analysis.strong_points);
    addSection('Weak Points', analysis.weak_points);
    addSection('Improvement Suggestions', analysis.improvement_suggestions);
    addSection('Strengthening Strategies', analysis.strengthening_strategies);
    addSection('Recommended Next Steps', analysis.recommended_next_steps);

    if (analysis.draft_petition) { y += 4; addText('Draft Petition', 12, true); y += 2; addText(analysis.draft_petition, 10); }
    if (analysis.draft_arguments) { y += 4; addText('Draft Arguments', 12, true); y += 2; addText(analysis.draft_arguments, 10); }

    // Footer on last page
    doc.setFontSize(8); doc.setTextColor(150);
    doc.text('This is AI-generated legal analysis, not legal advice. Consult a qualified lawyer.', 20, 290);

    doc.save('case_analysis_report.pdf');
  };

  return (
    <button onClick={exportPdf} className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl hover:opacity-90 transition-all shadow-lg shadow-indigo-500/20">
      <Download className="w-4 h-4" /> Export Report
    </button>
  );
}

/* ═══════════════════════════════════════════
   RESULTS CONTAINER
   ═══════════════════════════════════════════ */

function AnalysisResult({ analysis }: { analysis: CaseAnalysis }) {
  const [tab, setTab] = useState<TabId>('overview');

  return (
    <div className="space-y-4 animate-message-in">
      {/* Top bar: actions */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => window.location.reload()}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-gray-600 bg-gray-50 border border-gray-200 rounded-xl hover:bg-gray-100 transition-colors"
        >
          <Upload className="w-4 h-4" /> New Analysis
        </button>
        <ExportReportButton analysis={analysis} />
        <ExplainToClientButton analysis={analysis} />
        <button
          onClick={() => {
            const text = `AI Legal Guru - Case Analysis\n${analysis.parties || ''}\nType: ${analysis.case_type || 'N/A'}\nWin Probability: ${analysis.win_probability ?? 'N/A'}%\nStrong Points: ${analysis.strong_points.length}\nWeak Points: ${analysis.weak_points.length}\nRisk: ${analysis.risk_assessment || 'N/A'}\n\nGet your case analyzed: https://ailegalguru.xappy.io/case-analysis`;
            window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#25D366] rounded-xl hover:bg-[#20BD5A] transition-all"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.625.846 5.059 2.284 7.034L.789 23.492l4.609-1.467A11.96 11.96 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-2.387 0-4.588-.826-6.32-2.207l-.44-.347-2.732.87.908-2.646-.382-.468A9.96 9.96 0 012 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z"/></svg>
          Share
        </button>
      </div>

      {/* Tabs */}
      <TabBar active={tab} onChange={setTab} analysis={analysis} />

      {/* Tab content */}
      <div className="min-h-[300px]">
        {tab === 'overview' && <OverviewTab analysis={analysis} />}
        {tab === 'analysis' && <AnalysisTab analysis={analysis} />}
        {tab === 'drafts' && <DraftsTab analysis={analysis} />}
        {tab === 'strategy' && <StrategyTab analysis={analysis} />}
        {tab === 'evidence' && <EvidenceTab analysis={analysis} />}
        {tab === 'next' && <NextStepsTab analysis={analysis} />}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   MAIN PAGE
   ═══════════════════════════════════════════ */

export default function CaseAnalysisPage() {
  const { t } = useTranslation('common');
  const language = useLanguageStore((s) => s.language);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CaseAnalysis | null>(null);
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);

  const handleFile = useCallback((f: File) => {
    const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
    if (!allowed.includes(f.type)) { setError('Only PDF, JPG, and PNG files are supported'); return; }
    if (f.size > 10 * 1024 * 1024) { setError('File size exceeds 10MB limit'); return; }
    setFile(f); setError(''); setResult(null);
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false);
    const f = e.dataTransfer.files[0]; if (f) handleFile(f);
  }, [handleFile]);

  const onSubmit = async () => {
    if (!file || loading) return;
    setLoading(true); setError(''); setResult(null);
    try {
      const session = await createChatSession();
      const response = await sendCaseAnalysis(session.id, file, message || 'Analyze this case thoroughly', language);
      if (response.case_analysis) {
        setResult(response.case_analysis);
      } else {
        setError('Could not generate case analysis. The document may not contain enough legal content.');
      }
    } catch {
      setError('Failed to analyze case. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      {/* Header */}
      {!result && !loading && (
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 mb-4 shadow-lg shadow-indigo-500/20">
            <Gavel className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">AI Case Analysis</h1>
          <p className="text-gray-500 max-w-md mx-auto">
            Upload a case document and get AI-powered strategic litigation analysis with win probability, drafts, and actionable strategies.
          </p>
        </div>
      )}

      {/* Upload Area */}
      {!result && !loading && (
        <div className="max-w-2xl mx-auto space-y-4">
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            onClick={() => !file && fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-8 text-center transition-all cursor-pointer ${
              dragOver ? 'border-indigo-400 bg-indigo-50' : file ? 'border-emerald-300 bg-emerald-50/50' : 'border-gray-300 bg-gray-50/50 hover:border-indigo-300 hover:bg-indigo-50/30'
            }`}
          >
            <input ref={fileInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ''; }} />
            {file ? (
              <div className="flex items-center justify-center gap-3">
                <FileText className="w-8 h-8 text-emerald-600" />
                <div className="text-left">
                  <p className="font-semibold text-gray-900">{file.name}</p>
                  <p className="text-xs text-gray-500">{(file.size / 1024).toFixed(0)} KB</p>
                </div>
                <button onClick={(e) => { e.stopPropagation(); setFile(null); }} className="ml-2 p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <>
                <Upload className="w-10 h-10 text-gray-400 mx-auto mb-3" />
                <p className="font-semibold text-gray-700">Drop your case PDF here</p>
                <p className="text-sm text-gray-400 mt-1">or click to browse (PDF, JPG, PNG up to 10MB)</p>
              </>
            )}
          </div>

          <textarea
            value={message} onChange={(e) => setMessage(e.target.value)}
            placeholder="Add specific questions about the case (optional)..."
            rows={2}
            className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 transition-all placeholder:text-gray-400 resize-none"
          />

          {error && (
            <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
            </div>
          )}

          <button
            onClick={onSubmit} disabled={!file || loading}
            className="w-full flex items-center justify-center gap-2 px-6 py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-semibold rounded-xl hover:from-indigo-700 hover:to-purple-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-lg shadow-indigo-500/20 hover:shadow-xl active:scale-[0.98]"
          >
            <Gavel className="w-5 h-5" /> Analyze Case
          </button>
        </div>
      )}

      {/* Loading */}
      {loading && <ProgressiveLoader />}

      {/* Results */}
      {result && <AnalysisResult analysis={result} />}

      {/* Disclaimer */}
      <p className="text-xs text-gray-400 text-center mt-8">
        This is AI-generated legal analysis, not legal advice. Please consult a qualified lawyer for your specific situation.
      </p>
    </div>
  );
}
