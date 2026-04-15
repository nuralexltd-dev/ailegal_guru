import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, Link } from 'react-router-dom';
import DOMPurify from 'dompurify';
import {
  Send, User, Sparkles, MessageSquare, Plus, Clock,
  Scale, ArrowDown, X, Maximize2, Minimize2, Copy, Check,
  Shield, Gavel, BookOpen, Phone, AlertTriangle, FileText,
  ArrowRight, CheckCircle2, Timer, ExternalLink, ThumbsUp, ThumbsDown, Volume2, VolumeX, UserCheck,
  RotateCcw, Bookmark, BookmarkCheck, Share2, Search, AlertCircle,
  Mic, MicOff, HelpCircle, MapPin, Languages, Paperclip, ChevronDown, ChevronUp,
  Trash2, Pin, PinOff, Tag, Download,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useChat } from '../hooks/useChat';
import VoiceBot from '../components/chat/VoiceBot';
import { getChatSessions, getSection, submitMessageFeedback } from '../services/api';
import type { FeedbackReason } from '../types';
import { useLanguageStore } from '../store/languageStore';
import type {
  ChatSession, ChatMessage as ChatMsg, ReferencedSection, LegalSection,
  HelplineInfo, DeadlineInfo, DocumentSuggestion, BnsIpcMapping, UsefulLink, DocumentAnalysis,
  FIRDraft, DiagnosisFlow, CostEstimate, LimitationPeriod, CaseStrength, CaseAnalysis,
} from '../types';

/* ── Markdown renderer ── */
function renderMarkdown(text: string) {
  let cleaned = text
    // Convert inline numbered points like (1) ... (2) ... to separate lines
    .replace(/\s*\((\d+)\)\s*/g, '\n$1. ')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/(^[-•] .+)\n\n([-•] )/gm, '$1\n$2')
    .replace(/(^\d+\. .+)\n\n(\d+\. )/gm, '$1\n$2')
    .trim();

  const html = cleaned
    .replace(/^#### (.+)$/gm, '<h4 class="chat-h4">$1</h4>')
    .replace(/^### (.+)$/gm, '<h3 class="chat-h3">$1</h3>')
    .replace(/^## (.+)$/gm, '<h3 class="chat-h3">$1</h3>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/^---$/gm, '<hr class="chat-hr"/>')
    .replace(/^[-•] (.+)$/gm, '<li>$1</li>')
    .replace(/^(\d+)\. (.+)$/gm, '<li>$2</li>')
    .replace(/((?:<li>.*<\/li>\n?)+)/g, '<ul class="chat-ul">$1</ul>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/\n/g, '<br/>')
    .replace(/<p>\s*<\/p>/g, '')
    .replace(/(<br\s*\/?>){2,}/g, '<br/>')
    .replace(/<p><br\s*\/?>/g, '<p>')
    .replace(/<br\s*\/?><\/p>/g, '</p>')
    .replace(/<br\s*\/?><ul/g, '<ul')
    .replace(/<\/ul><br\s*\/?>/g, '</ul>')
    .replace(/<\/li><br\s*\/?><li>/g, '</li><li>');

  return DOMPurify.sanitize(`<p>${html}</p>`, { ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'h3', 'h4', 'hr', 'li', 'ul', 'ol', 'code', 'a'], ALLOWED_ATTR: ['class', 'href', 'target', 'rel'] });
}

/* ── Typewriter hook ── */
function useTypewriter(text: string, enabled: boolean, speed = 8) {
  const [displayed, setDisplayed] = useState(enabled ? '' : text);
  const [done, setDone] = useState(!enabled);

  useEffect(() => {
    if (!enabled) { setDisplayed(text); setDone(true); return; }
    setDisplayed(''); setDone(false);
    let i = 0;
    const id = setInterval(() => {
      i += 3;
      setDisplayed(text.slice(0, i));
      if (i >= text.length) { clearInterval(id); setDone(true); }
    }, speed);
    return () => clearInterval(id);
  }, [text, enabled, speed]);

  return { displayed, done };
}

/* ── Badge component ── */
function Badge({ label, value, variant }: { label: string; value: string; variant: 'green' | 'red' | 'blue' | 'gray' | 'amber' }) {
  const colors = {
    green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    red: 'bg-red-50 text-red-700 border-red-200',
    blue: 'bg-blue-50 text-blue-700 border-blue-200',
    gray: 'bg-gray-50 text-gray-600 border-gray-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
  };
  return (
    <span className={`inline-flex items-center gap-0.5 px-1.5 py-px text-[10px] font-semibold rounded border ${colors[variant]}`}>
      <span className="opacity-60">{label}:</span> {value}
    </span>
  );
}

/* ── Confidence Badge ── */
function ConfidenceBadge({ score }: { score: number }) {
  const pct = Math.round(score * 100);
  const color = score >= 0.8 ? 'bg-emerald-500' : score >= 0.5 ? 'bg-amber-500' : 'bg-red-400';
  return (
    <span className="inline-flex items-center gap-1 text-[9px] text-gray-400 ml-1.5">
      <span className={`w-1.5 h-1.5 rounded-full ${color}`} />
      {pct}%
    </span>
  );
}

/* ── Action Steps Card ── */
function ActionStepsCard({ steps }: { steps: string[] }) {
  if (!steps.length) return null;
  return (
    <div className="mt-2.5 p-2.5 bg-blue-50/70 border border-blue-200/60 rounded-xl">
      <div className="flex items-center gap-1.5 mb-1.5">
        <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
        <span className="text-[10px] font-bold text-blue-700 uppercase tracking-wider">What to do</span>
      </div>
      <ol className="space-y-1">
        {steps.map((step, i) => (
          <li key={i} className="flex items-start gap-2 text-[12px] text-blue-900 leading-snug">
            <span className="flex items-center justify-center w-4 h-4 rounded-full bg-blue-200/70 text-blue-700 text-[9px] font-bold shrink-0 mt-0.5">{i + 1}</span>
            <span>{step.replace(/^(?:Step\s*\d+[:.]\s*)/i, '')}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ── Helpline Card ── */
function HelplineCard({ helplines }: { helplines: HelplineInfo[] }) {
  if (!helplines.length) return null;
  return (
    <div className="mt-2 p-2.5 bg-green-50/70 border border-green-200/60 rounded-xl">
      <div className="flex items-center gap-1.5 mb-1.5">
        <Phone className="w-3.5 h-3.5 text-green-600" />
        <span className="text-[10px] font-bold text-green-700 uppercase tracking-wider">Helplines</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {helplines.map((h, i) => (
          <a
            key={i}
            href={`tel:${h.number}`}
            className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium text-green-800 bg-white border border-green-200 rounded-lg hover:bg-green-100 transition-colors"
          >
            <Phone className="w-3 h-3" />
            <span>{h.name}: <strong>{h.number}</strong></span>
          </a>
        ))}
      </div>
    </div>
  );
}

/* ── Deadline Card ── */
function DeadlineCard({ deadlines }: { deadlines: DeadlineInfo[] }) {
  if (!deadlines.length) return null;
  return (
    <div className="mt-2 p-2.5 bg-orange-50/70 border border-orange-200/60 rounded-xl">
      <div className="flex items-center gap-1.5 mb-1.5">
        <Timer className="w-3.5 h-3.5 text-orange-600" />
        <span className="text-[10px] font-bold text-orange-700 uppercase tracking-wider">Important Deadlines</span>
      </div>
      <div className="space-y-1">
        {deadlines.map((d, i) => (
          <div key={i} className="flex items-start gap-2 text-[12px] text-orange-900 leading-snug">
            <AlertTriangle className="w-3 h-3 text-orange-500 shrink-0 mt-0.5" />
            <span><strong>{d.time_limit}</strong> — {d.action}{d.details ? ` (${d.details})` : ''}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── BNS/IPC Mapping Card ── */
function BnsIpcCard({ mappings }: { mappings: BnsIpcMapping[] }) {
  if (!mappings.length) return null;
  return (
    <div className="mt-2 p-2.5 bg-purple-50/70 border border-purple-200/60 rounded-xl">
      <div className="flex items-center gap-1.5 mb-1.5">
        <ArrowRight className="w-3.5 h-3.5 text-purple-600" />
        <span className="text-[10px] font-bold text-purple-700 uppercase tracking-wider">Old Law → New Law</span>
      </div>
      <div className="space-y-1">
        {mappings.map((m, i) => (
          <div key={i} className="flex items-center gap-2 text-[12px]">
            <span className="px-1.5 py-0.5 bg-gray-100 border border-gray-200 rounded text-gray-700 font-mono text-[10px]">IPC § {m.ipc_section}</span>
            <ArrowRight className="w-3 h-3 text-purple-400" />
            <span className="px-1.5 py-0.5 bg-purple-100 border border-purple-200 rounded text-purple-800 font-mono text-[10px]">BNS § {m.bns_section}</span>
            {m.title && <span className="text-[10px] text-gray-500 truncate">{m.title}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Document Suggestion Button ── */
function DocumentButton({ suggestion }: { suggestion: DocumentSuggestion }) {
  const navigate = useNavigate();
  return (
    <button
      onClick={() => suggestion.template_id && navigate(`/documents/${suggestion.template_id}`)}
      className="mt-2 flex items-center gap-2 w-full p-2.5 bg-amber-50/70 border border-amber-200/60 rounded-xl hover:bg-amber-100/70 transition-colors text-left"
    >
      <div className="w-8 h-8 bg-amber-200/60 rounded-lg flex items-center justify-center shrink-0">
        <FileText className="w-4 h-4 text-amber-700" />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-bold text-amber-800">{suggestion.template_title}</p>
        {suggestion.description && <p className="text-[10px] text-amber-600 truncate">{suggestion.description}</p>}
      </div>
      <ArrowRight className="w-4 h-4 text-amber-500 shrink-0 ml-auto" />
    </button>
  );
}

/* ── Punishment Badge ── */
function PunishmentBadge({ text }: { text: string }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg">
      <Gavel className="w-3 h-3" />
      {text}
    </span>
  );
}

/* ── Useful Links Card ── */
function UsefulLinksCard({ links }: { links: UsefulLink[] }) {
  if (!links.length) return null;
  return (
    <div className="mt-2 p-2.5 bg-sky-50/70 border border-sky-200/60 rounded-xl">
      <div className="flex items-center gap-1.5 mb-1.5">
        <ExternalLink className="w-3.5 h-3.5 text-sky-600" />
        <span className="text-[10px] font-bold text-sky-700 uppercase tracking-wider">Useful Links</span>
      </div>
      <div className="space-y-1.5">
        {links.map((link, i) => (
          <a
            key={i}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 p-2 bg-white border border-sky-200/60 rounded-lg hover:bg-sky-50 hover:border-sky-300 transition-colors group"
          >
            <div className="w-7 h-7 bg-sky-100 rounded-md flex items-center justify-center shrink-0">
              <ExternalLink className="w-3.5 h-3.5 text-sky-600" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold text-sky-800 group-hover:underline truncate">{link.title}</p>
              {link.description && <p className="text-[10px] text-sky-600 truncate">{link.description}</p>}
              <p className="text-[9px] text-sky-400 truncate">{link.url}</p>
            </div>
            <ArrowRight className="w-3.5 h-3.5 text-sky-400 shrink-0 group-hover:text-sky-600 transition-colors" />
          </a>
        ))}
      </div>
    </div>
  );
}

/* ── Document Analysis Card ── */
function DocumentAnalysisCard({ analysis }: { analysis: DocumentAnalysis }) {
  const [expanded, setExpanded] = useState(false);
  const statusColors = {
    valid: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    potentially_invalid: 'bg-amber-100 text-amber-800 border-amber-300',
    invalid: 'bg-red-100 text-red-800 border-red-300',
  };
  const statusLabel = {
    valid: 'Valid',
    potentially_invalid: 'Needs Review',
    invalid: 'Invalid',
  };
  const status = analysis.validity_status as keyof typeof statusColors;

  return (
    <div className="mt-2.5 p-3 bg-purple-50/70 border border-purple-200/60 rounded-xl">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5 text-purple-600" />
          <span className="text-[10px] font-bold text-purple-700 uppercase tracking-wider">Document Analysis</span>
        </div>
        {analysis.validity_status && (
          <span className={`inline-flex items-center px-2 py-0.5 text-[10px] font-bold rounded-full border ${statusColors[status] || statusColors.potentially_invalid}`}>
            {statusLabel[status] || analysis.validity_status}
          </span>
        )}
      </div>

      {analysis.document_type && (
        <p className="text-[11px] text-purple-900 mb-1"><strong>Type:</strong> {analysis.document_type}</p>
      )}
      {analysis.summary && (
        <p className="text-[11px] text-purple-800 mb-2 leading-snug">{analysis.summary}</p>
      )}

      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-1 text-[10px] font-medium text-purple-600 hover:text-purple-800 transition-colors"
      >
        {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        {expanded ? 'Show less' : 'Show details'}
      </button>

      {expanded && (
        <div className="mt-2 space-y-2">
          {analysis.issues_found.length > 0 && (
            <div>
              <p className="text-[10px] font-bold text-red-700 mb-0.5">Issues Found</p>
              <ul className="space-y-0.5">
                {analysis.issues_found.map((issue, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-[11px] text-red-800">
                    <AlertTriangle className="w-3 h-3 text-red-500 shrink-0 mt-0.5" />
                    {issue}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {analysis.missing_clauses.length > 0 && (
            <div>
              <p className="text-[10px] font-bold text-amber-700 mb-0.5">Missing Clauses</p>
              <ul className="space-y-0.5">
                {analysis.missing_clauses.map((clause, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-[11px] text-amber-800">
                    <AlertCircle className="w-3 h-3 text-amber-500 shrink-0 mt-0.5" />
                    {clause}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {analysis.recommendations.length > 0 && (
            <div>
              <p className="text-[10px] font-bold text-blue-700 mb-0.5">Recommendations</p>
              <ul className="space-y-0.5">
                {analysis.recommendations.map((rec, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-[11px] text-blue-800">
                    <CheckCircle2 className="w-3 h-3 text-blue-500 shrink-0 mt-0.5" />
                    {rec}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {analysis.relevant_laws.length > 0 && (
            <div>
              <p className="text-[10px] font-bold text-purple-700 mb-0.5">Relevant Laws</p>
              <div className="flex flex-wrap gap-1">
                {analysis.relevant_laws.map((law, i) => (
                  <span key={i} className="px-1.5 py-0.5 text-[10px] font-medium bg-purple-100 text-purple-800 border border-purple-200 rounded">
                    {law}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Case Analysis Card ── */
function CaseAnalysisCard({ analysis }: { analysis: CaseAnalysis }) {
  const [expanded, setExpanded] = useState(true);
  const riskColors: Record<string, string> = {
    Strong: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    Moderate: 'bg-amber-100 text-amber-800 border-amber-300',
    Weak: 'bg-red-100 text-red-800 border-red-300',
  };
  const riskKey = (analysis.risk_assessment || '').split(/[\s—\-:]/)[0];

  return (
    <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/70 dark:bg-indigo-950/30 dark:border-indigo-800 overflow-hidden">
      <div className="px-3.5 py-2.5 bg-indigo-100/60 dark:bg-indigo-900/40 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Gavel className="w-3.5 h-3.5 text-indigo-600" />
          <span className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider">Case Analysis</span>
        </div>
        {riskKey && (
          <span className={`inline-flex items-center px-2 py-0.5 text-[10px] font-bold rounded-full border ${riskColors[riskKey] || riskColors.Moderate}`}>
            {analysis.risk_assessment}
          </span>
        )}
      </div>

      <div className="px-3.5 py-2.5 space-y-2.5">
        {analysis.case_summary && (
          <div>
            <p className="text-[10px] font-bold text-indigo-700 mb-1">Case Summary</p>
            <p className="text-[11px] text-indigo-900 dark:text-indigo-200 leading-snug whitespace-pre-line">{analysis.case_summary}</p>
          </div>
        )}

        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-1 text-[10px] font-medium text-indigo-600 hover:text-indigo-800 transition-colors"
        >
          {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          {expanded ? 'Show less' : 'Show full analysis'}
        </button>

        {expanded && (
          <div className="space-y-2.5">
            {analysis.strong_points.length > 0 && (
              <div>
                <p className="text-[10px] font-bold text-emerald-700 mb-0.5 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Strong Points
                </p>
                <ul className="space-y-0.5">
                  {analysis.strong_points.map((pt, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-[11px] text-emerald-800 dark:text-emerald-300">
                      <span className="text-emerald-500 mt-0.5">+</span>
                      {pt}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {analysis.weak_points.length > 0 && (
              <div>
                <p className="text-[10px] font-bold text-red-700 mb-0.5 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" /> Weak Points
                </p>
                <ul className="space-y-0.5">
                  {analysis.weak_points.map((pt, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-[11px] text-red-800 dark:text-red-300">
                      <span className="text-red-500 mt-0.5">-</span>
                      {pt}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {analysis.improvement_suggestions.length > 0 && (
              <div>
                <p className="text-[10px] font-bold text-blue-700 mb-0.5 flex items-center gap-1">
                  <ArrowRight className="w-3 h-3" /> How to Improve
                </p>
                <ul className="space-y-0.5">
                  {analysis.improvement_suggestions.map((s, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-[11px] text-blue-800 dark:text-blue-300">
                      <span className="text-blue-500 mt-0.5">{i + 1}.</span>
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {analysis.strengthening_strategies.length > 0 && (
              <div>
                <p className="text-[10px] font-bold text-amber-700 mb-0.5 flex items-center gap-1">
                  <Shield className="w-3 h-3" /> Strengthening Strategies
                </p>
                <ul className="space-y-0.5">
                  {analysis.strengthening_strategies.map((s, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-[11px] text-amber-800 dark:text-amber-300">
                      <span className="text-amber-500 mt-0.5">{i + 1}.</span>
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {analysis.relevant_sections.length > 0 && (
              <div>
                <p className="text-[10px] font-bold text-indigo-700 mb-0.5">Relevant Sections</p>
                <div className="flex flex-wrap gap-1">
                  {analysis.relevant_sections.map((sec, i) => (
                    <span key={i} className="px-1.5 py-0.5 text-[10px] font-medium bg-indigo-100 text-indigo-800 border border-indigo-200 rounded">
                      {sec.law_code} {sec.section_number}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {analysis.recommended_next_steps.length > 0 && (
              <div>
                <p className="text-[10px] font-bold text-gray-700 mb-0.5">Recommended Next Steps</p>
                <ol className="space-y-0.5">
                  {analysis.recommended_next_steps.map((step, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-[11px] text-gray-800 dark:text-gray-300">
                      <span className="font-bold text-gray-500 mt-0.5">{i + 1}.</span>
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ── FIR Draft Card ── */
function FIRDraftCard({ data }: { data: FIRDraft }) {
  const [expanded, setExpanded] = useState(true);
  return (
    <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50 dark:bg-blue-950/30 dark:border-blue-800 overflow-hidden">
      <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center gap-2 p-3 text-left">
        <FileText className="w-4 h-4 text-blue-600" />
        <span className="font-semibold text-sm text-blue-900 dark:text-blue-200 flex-1">
          {data.title || 'FIR / Complaint Draft'}
        </span>
        {expanded ? <ChevronUp className="w-4 h-4 text-blue-400" /> : <ChevronDown className="w-4 h-4 text-blue-400" />}
      </button>
      {expanded && (
        <div className="px-3 pb-3 space-y-2 text-sm">
          {data.authority && <p className="text-xs text-blue-600 dark:text-blue-400">File with: <strong>{data.authority}</strong></p>}
          {data.draft_text && (
            <div className="bg-white dark:bg-gray-900 rounded-lg p-3 border border-blue-100 dark:border-blue-800 whitespace-pre-wrap text-xs font-mono leading-relaxed">
              {data.draft_text}
            </div>
          )}
          {data.applicable_sections.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-blue-700 dark:text-blue-300 mb-1">Applicable Sections:</p>
              <div className="flex flex-wrap gap-1">{data.applicable_sections.map((s, i) => (
                <span key={i} className="px-2 py-0.5 bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 rounded text-xs">{s}</span>
              ))}</div>
            </div>
          )}
          {data.filing_instructions.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-blue-700 dark:text-blue-300 mb-1">Filing Instructions:</p>
              <ol className="list-decimal list-inside space-y-1">{data.filing_instructions.map((s, i) => (
                <li key={i} className="text-xs text-gray-700 dark:text-gray-300">{s}</li>
              ))}</ol>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Diagnosis Flow Card ── */
function DiagnosisFlowCard({ data }: { data: DiagnosisFlow }) {
  const [expanded, setExpanded] = useState(true);
  const severityColor = data.severity === 'Critical' ? 'red' : data.severity === 'High' ? 'orange' : data.severity === 'Medium' ? 'yellow' : 'green';
  const severityBg = { red: 'bg-red-100 text-red-800', orange: 'bg-orange-100 text-orange-800', yellow: 'bg-yellow-100 text-yellow-800', green: 'bg-green-100 text-green-800' }[severityColor] || 'bg-gray-100 text-gray-800';
  return (
    <div className="mt-3 rounded-xl border border-purple-200 bg-purple-50 dark:bg-purple-950/30 dark:border-purple-800 overflow-hidden">
      <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center gap-2 p-3 text-left">
        <HelpCircle className="w-4 h-4 text-purple-600" />
        <span className="font-semibold text-sm text-purple-900 dark:text-purple-200 flex-1">Legal Problem Diagnosis</span>
        {data.severity && <span className={`px-2 py-0.5 rounded text-xs font-bold ${severityBg}`}>{data.severity}</span>}
        {expanded ? <ChevronUp className="w-4 h-4 text-purple-400" /> : <ChevronDown className="w-4 h-4 text-purple-400" />}
      </button>
      {expanded && (
        <div className="px-3 pb-3 space-y-2 text-sm">
          {data.category && <p className="text-xs"><span className="font-semibold text-purple-700 dark:text-purple-300">Category:</span> {data.category}</p>}
          {data.preliminary_assessment && <p className="text-xs text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-900 rounded-lg p-2 border border-purple-100 dark:border-purple-800">{data.preliminary_assessment}</p>}
          {data.next_questions.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-purple-700 dark:text-purple-300 mb-1">Follow-up Questions:</p>
              <ul className="space-y-1">{data.next_questions.map((q, i) => (
                <li key={i} className="text-xs text-gray-700 dark:text-gray-300 flex gap-1"><span className="text-purple-500">{'\u2022'}</span>{q}</li>
              ))}</ul>
            </div>
          )}
          {data.recommended_actions.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-purple-700 dark:text-purple-300 mb-1">Recommended Actions:</p>
              <ol className="list-decimal list-inside space-y-1">{data.recommended_actions.map((a, i) => (
                <li key={i} className="text-xs text-gray-700 dark:text-gray-300">{a}</li>
              ))}</ol>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Cost Estimate Card ── */
function CostEstimateCard({ data }: { data: CostEstimate }) {
  const [expanded, setExpanded] = useState(true);
  return (
    <div className="mt-3 rounded-xl border border-green-200 bg-green-50 dark:bg-green-950/30 dark:border-green-800 overflow-hidden">
      <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center gap-2 p-3 text-left">
        <Scale className="w-4 h-4 text-green-600" />
        <span className="font-semibold text-sm text-green-900 dark:text-green-200 flex-1">Legal Cost Estimate</span>
        {data.total_estimate && <span className="text-xs font-bold text-green-700 dark:text-green-300">{data.total_estimate}</span>}
        {expanded ? <ChevronUp className="w-4 h-4 text-green-400" /> : <ChevronDown className="w-4 h-4 text-green-400" />}
      </button>
      {expanded && (
        <div className="px-3 pb-3 space-y-2 text-sm">
          <div className="grid grid-cols-2 gap-2">
            {data.court_fees && <div className="bg-white dark:bg-gray-900 rounded-lg p-2 border border-green-100 dark:border-green-800"><p className="text-xs text-gray-500">Court Fees</p><p className="text-sm font-semibold text-gray-800 dark:text-gray-200">{data.court_fees}</p></div>}
            {data.lawyer_fees && <div className="bg-white dark:bg-gray-900 rounded-lg p-2 border border-green-100 dark:border-green-800"><p className="text-xs text-gray-500">Lawyer Fees</p><p className="text-sm font-semibold text-gray-800 dark:text-gray-200">{data.lawyer_fees}</p></div>}
            {data.stamp_duty && <div className="bg-white dark:bg-gray-900 rounded-lg p-2 border border-green-100 dark:border-green-800"><p className="text-xs text-gray-500">Stamp Duty</p><p className="text-sm font-semibold text-gray-800 dark:text-gray-200">{data.stamp_duty}</p></div>}
          </div>
          {data.other_costs.length > 0 && data.other_costs.map((c, i) => (
            <div key={i} className="flex justify-between text-xs"><span className="text-gray-600 dark:text-gray-400">{c.item}</span><span className="font-semibold text-gray-800 dark:text-gray-200">{c.estimate}</span></div>
          ))}
          {data.legal_aid_eligible !== null && data.legal_aid_eligible !== undefined && (
            <p className={`text-xs font-semibold ${data.legal_aid_eligible ? 'text-green-700' : 'text-gray-500'}`}>
              {data.legal_aid_eligible ? '\u2713 Eligible for Free Legal Aid (NALSA)' : 'Not eligible for free legal aid'}
            </p>
          )}
          {data.notes && <p className="text-xs text-gray-500 italic">{data.notes}</p>}
        </div>
      )}
    </div>
  );
}

/* ── Limitation Period Card ── */
function LimitationPeriodCard({ data }: { data: LimitationPeriod }) {
  const [expanded, setExpanded] = useState(true);
  return (
    <div className={`mt-3 rounded-xl border overflow-hidden ${data.urgent ? 'border-red-300 bg-red-50 dark:bg-red-950/30 dark:border-red-800' : 'border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800'}`}>
      <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center gap-2 p-3 text-left">
        <Timer className={`w-4 h-4 ${data.urgent ? 'text-red-600' : 'text-amber-600'}`} />
        <span className={`font-semibold text-sm flex-1 ${data.urgent ? 'text-red-900 dark:text-red-200' : 'text-amber-900 dark:text-amber-200'}`}>
          Limitation Period {data.urgent && '\u26A0\uFE0F URGENT'}
        </span>
        {expanded ? <ChevronUp className="w-4 h-4 text-amber-400" /> : <ChevronDown className="w-4 h-4 text-amber-400" />}
      </button>
      {expanded && (
        <div className="px-3 pb-3 space-y-2 text-sm">
          {data.time_limit && (
            <div className={`rounded-lg p-2 text-center ${data.urgent ? 'bg-red-100 dark:bg-red-900' : 'bg-amber-100 dark:bg-amber-900'}`}>
              <p className="text-lg font-bold text-gray-800 dark:text-gray-100">{data.time_limit}</p>
            </div>
          )}
          {data.applicable_law && <p className="text-xs"><span className="font-semibold">Law:</span> {data.applicable_law}</p>}
          {data.start_date_description && <p className="text-xs"><span className="font-semibold">Starts from:</span> {data.start_date_description}</p>}
          {data.consequences && <p className="text-xs text-red-600 dark:text-red-400"><span className="font-semibold">If missed:</span> {data.consequences}</p>}
          {data.exceptions.length > 0 && (
            <div>
              <p className="text-xs font-semibold mb-1">Exceptions:</p>
              <ul className="space-y-1">{data.exceptions.map((e, i) => (
                <li key={i} className="text-xs text-gray-700 dark:text-gray-300 flex gap-1"><span>{'\u2022'}</span>{e}</li>
              ))}</ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Case Strength Card ── */
function CaseStrengthCard({ data }: { data: CaseStrength }) {
  const [expanded, setExpanded] = useState(true);
  const score = data.strength_score || 0;
  const barColor = score >= 7 ? 'bg-green-500' : score >= 4 ? 'bg-yellow-500' : 'bg-red-500';
  const labelColor = data.strength_label === 'Strong' ? 'text-green-700 bg-green-100' : data.strength_label === 'Moderate' ? 'text-yellow-700 bg-yellow-100' : 'text-red-700 bg-red-100';
  return (
    <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50 dark:bg-indigo-950/30 dark:border-indigo-800 overflow-hidden">
      <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center gap-2 p-3 text-left">
        <Shield className="w-4 h-4 text-indigo-600" />
        <span className="font-semibold text-sm text-indigo-900 dark:text-indigo-200 flex-1">Case Strength Assessment</span>
        {data.strength_label && <span className={`px-2 py-0.5 rounded text-xs font-bold ${labelColor}`}>{data.strength_label}</span>}
        {expanded ? <ChevronUp className="w-4 h-4 text-indigo-400" /> : <ChevronDown className="w-4 h-4 text-indigo-400" />}
      </button>
      {expanded && (
        <div className="px-3 pb-3 space-y-2 text-sm">
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-semibold text-gray-600">Score</span>
              <span className="font-bold text-gray-800 dark:text-gray-200">{score}/10</span>
            </div>
            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
              <div className={`h-2 rounded-full ${barColor}`} style={{ width: `${score * 10}%` }}></div>
            </div>
          </div>
          {data.favorable_factors.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-green-700 dark:text-green-300 mb-1">{'\u2713'} Favorable Factors:</p>
              <ul className="space-y-1">{data.favorable_factors.map((f, i) => (
                <li key={i} className="text-xs text-gray-700 dark:text-gray-300 flex gap-1"><span className="text-green-500">{'\u2022'}</span>{f}</li>
              ))}</ul>
            </div>
          )}
          {data.unfavorable_factors.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-red-700 dark:text-red-300 mb-1">{'\u2717'} Unfavorable Factors:</p>
              <ul className="space-y-1">{data.unfavorable_factors.map((f, i) => (
                <li key={i} className="text-xs text-gray-700 dark:text-gray-300 flex gap-1"><span className="text-red-500">{'\u2022'}</span>{f}</li>
              ))}</ul>
            </div>
          )}
          {data.evidence_needed.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 mb-1">Evidence Needed:</p>
              <ul className="space-y-1">{data.evidence_needed.map((e, i) => (
                <li key={i} className="text-xs text-gray-700 dark:text-gray-300 flex gap-1"><span className="text-indigo-500">{'\u2022'}</span>{e}</li>
              ))}</ul>
            </div>
          )}
          {data.success_likelihood && <p className="text-xs"><span className="font-semibold">Success Likelihood:</span> {data.success_likelihood}</p>}
          {data.recommendation && (
            <div className="bg-white dark:bg-gray-900 rounded-lg p-2 border border-indigo-100 dark:border-indigo-800">
              <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 mb-0.5">Recommendation:</p>
              <p className="text-xs text-gray-700 dark:text-gray-300">{data.recommendation}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Lawyer CTA card ── */
function LawyerCTACard() {
  const navigate = useNavigate();
  return (
    <button
      onClick={() => navigate('/lawyers')}
      className="mt-2.5 flex items-center gap-3 w-full p-3 bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-200/60 rounded-xl hover:from-indigo-100 hover:to-purple-100 transition-colors text-left"
    >
      <div className="w-9 h-9 bg-indigo-200/60 rounded-lg flex items-center justify-center shrink-0">
        <UserCheck className="w-5 h-5 text-indigo-700" />
      </div>
      <div className="min-w-0">
        <p className="text-[12px] font-bold text-indigo-800">Talk to a Lawyer</p>
        <p className="text-[10px] text-indigo-600">Get professional legal advice for your specific situation</p>
      </div>
      <ArrowRight className="w-4 h-4 text-indigo-400 shrink-0 ml-auto" />
    </button>
  );
}

/* ── Emergency SOS Bar ── */
function EmergencySOSBar() {
  return (
    <div className="flex items-center gap-2 px-3 py-2 bg-red-50 border border-red-200/60 rounded-xl text-[11px] animate-message-in">
      <AlertCircle className="w-4 h-4 text-red-500 shrink-0 animate-pulse" />
      <span className="text-red-700 font-semibold">Emergency?</span>
      <div className="flex items-center gap-2 ml-auto flex-wrap">
        <a href="tel:100" className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-100 text-red-800 rounded-md font-medium hover:bg-red-200 transition-colors">
          <Phone className="w-3 h-3" /> Police: 100
        </a>
        <a href="tel:112" className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-100 text-red-800 rounded-md font-medium hover:bg-red-200 transition-colors">
          <Phone className="w-3 h-3" /> Emergency: 112
        </a>
        <a href="tel:1091" className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-100 text-red-800 rounded-md font-medium hover:bg-red-200 transition-colors">
          <Phone className="w-3 h-3" /> Women: 1091
        </a>
      </div>
    </div>
  );
}

/* ── Bookmark button ── */
function BookmarkButton({ messageId, isBookmarked, onToggle }: { messageId: string; isBookmarked: boolean; onToggle: (id: string) => void }) {
  return (
    <button
      onClick={() => onToggle(messageId)}
      className={`inline-flex items-center gap-1 text-[11px] transition-colors opacity-0 group-hover:opacity-100 ${isBookmarked ? 'text-amber-500' : 'text-gray-400 hover:text-amber-500'}`}
      title={isBookmarked ? 'Remove bookmark' : 'Bookmark'}
    >
      {isBookmarked ? <BookmarkCheck className="w-3 h-3" /> : <Bookmark className="w-3 h-3" />}
    </button>
  );
}

/* ── Regenerate button ── */
function RegenerateButton({ onRegenerate }: { onRegenerate: () => void }) {
  return (
    <button
      onClick={onRegenerate}
      className="inline-flex items-center gap-1 text-[11px] text-gray-400 hover:text-amber-600 transition-colors opacity-0 group-hover:opacity-100"
      title="Regenerate response"
    >
      <RotateCcw className="w-3 h-3" />
    </button>
  );
}

/* ── Explain Simply button ── */
function ExplainSimplyButton({ content, onAsk }: { content: string; onAsk: (q: string) => void }) {
  return (
    <button
      onClick={() => onAsk(`Please explain this in very simple language that a common person can understand, like explaining to a 10-year-old. No legal jargon. Here is what I need simplified:\n\n${content.slice(0, 500)}`)}
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-violet-700 bg-violet-50 border border-violet-200/60 rounded-lg hover:bg-violet-100 transition-colors mt-2"
    >
      <Languages className="w-3 h-3" />
      Explain Simply
    </button>
  );
}

/* ── Language to BCP-47 locale mapping for Speech Recognition ── */
const LANG_TO_LOCALE: Record<string, string> = {
  en: 'en-IN', hi: 'hi-IN', bn: 'bn-IN', te: 'te-IN', mr: 'mr-IN',
  ta: 'ta-IN', gu: 'gu-IN', kn: 'kn-IN', ml: 'ml-IN', pa: 'pa-IN',
  or: 'or-IN', ur: 'ur-IN',
};

/* ── Voice Input Button ── */
function VoiceInputButton({ onTranscript, lang = 'en' }: { onTranscript: (text: string) => void; lang?: string }) {
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  const toggle = useCallback(() => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = LANG_TO_LOCALE[lang] || 'hi-IN';
    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const transcript = event.results[0][0].transcript;
      if (transcript.trim()) onTranscript(transcript);
      setListening(false);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  }, [listening, onTranscript, lang]);

  // Check if Speech Recognition is available
  if (typeof window === 'undefined' || (!window.SpeechRecognition && !window.webkitSpeechRecognition)) return null;

  return (
    <button
      onClick={toggle}
      className={`px-3 py-3 rounded-xl transition-all shadow-sm ${
        listening
          ? 'bg-red-500 text-white animate-pulse shadow-red-300/50'
          : 'bg-white border border-gray-200/80 text-gray-500 hover:text-amber-600 hover:border-amber-300'
      }`}
      title={listening ? 'Stop listening' : 'Speak your question'}
      aria-label={listening ? 'Stop voice input' : 'Start voice input'}
    >
      {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
    </button>
  );
}

/* ── Smart Auto-Complete Suggestions ── */
const AUTO_COMPLETE_QUERIES = [
  'What is the punishment for theft?',
  'How to file an FIR?',
  'What are my rights if arrested?',
  'How to file a consumer complaint?',
  'What is bail and how to get it?',
  'What is the difference between IPC and BNS?',
  'How to file an RTI application?',
  'What are fundamental rights?',
  'What is RERA and homebuyer rights?',
  'How to file a police complaint?',
  'What is domestic violence law?',
  'What is the POSH Act?',
  'What is cybercrime helpline?',
  'How to get free legal aid?',
  'What is cheque bounce law?',
  'How to write a legal notice?',
  'What is Motor Vehicles Act?',
  'What are my tenant rights?',
  'Labour law salary complaint',
  'Anticipatory bail procedure',
];

function AutoCompleteSuggestions({ query, onSelect, visible }: { query: string; onSelect: (q: string) => void; visible: boolean }) {
  const rightsScenarios = useRightsScenarios();
  const matches = useMemo(() => {
    if (!query || query.length < 2 || !visible) return [];
    const q = query.toLowerCase();
    const scenarioMatches = rightsScenarios
      .filter(s => s.title.toLowerCase().includes(q) || s.question.toLowerCase().includes(q))
      .map(s => s.question);
    const queryMatches = AUTO_COMPLETE_QUERIES
      .filter(s => s.toLowerCase().includes(q));
    const combined = [...new Set([...scenarioMatches, ...queryMatches])];
    return combined.slice(0, 5);
  }, [query, visible, rightsScenarios]);

  if (matches.length === 0) return null;

  return (
    <div className="absolute bottom-full left-0 right-0 mb-1 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 rounded-xl shadow-lg max-h-48 overflow-auto z-50 animate-message-in">
      {matches.map((m, i) => (
        <button
          key={i}
          onMouseDown={(e) => { e.preventDefault(); onSelect(m); }}
          className="w-full text-left px-3 py-2.5 text-[12px] text-gray-700 dark:text-gray-200 hover:bg-amber-50 dark:hover:bg-slate-700 border-b border-gray-50 dark:border-slate-700 last:border-0 flex items-center gap-2 transition-colors"
        >
          <Search className="w-3 h-3 text-gray-400 dark:text-gray-500 shrink-0" />
          <span className="truncate">{m}</span>
        </button>
      ))}
    </div>
  );
}

/* ── Know Your Rights Cards ── */
const RIGHTS_SCENARIO_STYLES = [
  { emoji: '🚔', key: 'arrested', color: 'from-red-50 to-orange-50 border-red-200/60', textColor: 'text-red-800' },
  { emoji: '🏠', key: 'landlord', color: 'from-blue-50 to-cyan-50 border-blue-200/60', textColor: 'text-blue-800' },
  { emoji: '🚗', key: 'accident', color: 'from-amber-50 to-yellow-50 border-amber-200/60', textColor: 'text-amber-800' },
  { emoji: '🛒', key: 'consumer', color: 'from-green-50 to-emerald-50 border-green-200/60', textColor: 'text-green-800' },
  { emoji: '👩', key: 'domestic', color: 'from-purple-50 to-pink-50 border-purple-200/60', textColor: 'text-purple-800' },
  { emoji: '💼', key: 'workplace', color: 'from-indigo-50 to-violet-50 border-indigo-200/60', textColor: 'text-indigo-800' },
  { emoji: '📱', key: 'online', color: 'from-sky-50 to-blue-50 border-sky-200/60', textColor: 'text-sky-800' },
  { emoji: '🏗️', key: 'property', color: 'from-teal-50 to-green-50 border-teal-200/60', textColor: 'text-teal-800' },
  { emoji: '💰', key: 'salary', color: 'from-orange-50 to-red-50 border-orange-200/60', textColor: 'text-orange-800' },
  { emoji: '📋', key: 'rti', color: 'from-lime-50 to-green-50 border-lime-200/60', textColor: 'text-lime-800' },
];

function useRightsScenarios() {
  const { t } = useTranslation('chat');
  return useMemo(() => RIGHTS_SCENARIO_STYLES.map(s => ({
    ...s,
    title: t(`rights_${s.key}_title`),
    question: t(`rights_${s.key}_q`),
  })), [t]);
}

/* ── Legal Aid Info Card ── */
function LegalAidCard({ onAsk }: { onAsk: (q: string) => void }) {
  return (
    <div className="mt-2 p-3 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200/60 rounded-xl">
      <div className="flex items-center gap-2 mb-2">
        <div className="w-7 h-7 bg-emerald-200/60 rounded-lg flex items-center justify-center">
          <MapPin className="w-4 h-4 text-emerald-700" />
        </div>
        <div>
          <p className="text-[11px] font-bold text-emerald-800">Free Legal Aid (NALSA)</p>
          <p className="text-[9px] text-emerald-600">Every Indian has the right to free legal aid</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <a href="tel:15100" className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium text-emerald-800 bg-white border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors">
          <Phone className="w-3 h-3" /> NALSA: 15100
        </a>
        <a href="tel:1516" className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium text-emerald-800 bg-white border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors">
          <Phone className="w-3 h-3" /> Helpline: 1516
        </a>
        <button
          onClick={() => onAsk('How can I get free legal aid in India? What is NALSA? Am I eligible for free legal aid? What is the process to apply?')}
          className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium text-emerald-800 bg-white border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors"
        >
          <HelpCircle className="w-3 h-3" /> Am I eligible?
        </button>
      </div>
    </div>
  );
}

/* ── Follow-up question pills ── */
function FollowUpPills({ questions, onAsk }: { questions: string[]; onAsk: (q: string) => void }) {
  if (!questions.length) return null;
  return (
    <div className="mt-2.5 pt-2 border-t border-gray-100">
      <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Ask next</span>
      <div className="flex flex-wrap gap-1.5 mt-1">
        {questions.map((q, i) => (
          <button
            key={i}
            onClick={() => onAsk(q)}
            className="text-left px-2.5 py-1.5 text-[11px] text-amber-800 bg-amber-50/80 border border-amber-200/60 rounded-lg hover:bg-amber-100 hover:border-amber-300 transition-colors leading-snug"
          >
            {q}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ── Expandable Section Detail Card ── */
function ExpandableSectionDetail({ sectionId }: { sectionId: string }) {
  const [data, setData] = useState<LegalSection | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getSection(sectionId).then((s) => { if (!cancelled) setData(s); }).catch(() => {}).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [sectionId]);

  if (loading) return <div className="p-2 text-[10px] text-gray-400 animate-pulse">Loading section details...</div>;
  if (!data) return null;

  return (
    <div className="mt-1.5 p-2.5 bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/40 dark:border-amber-800/30 rounded-lg animate-message-in text-[11px] space-y-1.5">
      <p className="font-bold text-amber-900 dark:text-amber-300">{data.title}</p>
      {data.simplified_text && (
        <p className="text-gray-700 dark:text-gray-300 leading-relaxed">{data.simplified_text}</p>
      )}
      {data.punishment && (
        <p className="text-red-700 dark:text-red-400"><strong>Punishment:</strong> {data.punishment}</p>
      )}
      <div className="flex flex-wrap gap-1.5">
        {data.is_bailable != null && (
          <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border ${data.is_bailable ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-800' : 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/30 dark:text-red-400 dark:border-red-800'}`}>
            {data.is_bailable ? 'Bailable' : 'Non-Bailable'}
          </span>
        )}
        {data.is_cognizable != null && (
          <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border ${data.is_cognizable ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/30 dark:text-blue-400 dark:border-blue-800' : 'bg-gray-50 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700'}`}>
            {data.is_cognizable ? 'Cognizable' : 'Non-Cognizable'}
          </span>
        )}
        {data.ipc_equivalent && <span className="px-1.5 py-0.5 rounded text-[9px] font-medium text-purple-700 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800">IPC: {data.ipc_equivalent}</span>}
        {data.bns_equivalent && <span className="px-1.5 py-0.5 rounded text-[9px] font-medium text-purple-700 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800">BNS: {data.bns_equivalent}</span>}
      </div>
      <Link to={`/legal/${sectionId}`} className="inline-flex items-center gap-1 text-[10px] text-amber-600 dark:text-amber-400 hover:underline font-medium">
        View full details <ArrowRight className="w-2.5 h-2.5" />
      </Link>
    </div>
  );
}

/* ── Referenced section chips (clickable, expandable inline) ── */
function SectionChips({ sections }: { sections: ReferencedSection[] }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  if (!sections || sections.length === 0) return null;
  return (
    <div className="mt-2 pt-1.5 border-t border-gray-100 dark:border-slate-700">
      <div className="flex flex-wrap items-center gap-1">
        <BookOpen className="w-3 h-3 text-gray-400 dark:text-gray-500" />
        {sections.map((s, i) =>
          s.id ? (
            <button
              key={`${s.law_code}-${s.section_number}-${i}`}
              onClick={() => setExpandedId(expandedId === s.id ? null : s.id!)}
              className={`inline-flex items-center gap-0.5 px-1.5 py-px text-[10px] font-medium rounded transition-colors ${
                expandedId === s.id
                  ? 'text-white bg-amber-600 border border-amber-600'
                  : 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/40 hover:bg-amber-100 dark:hover:bg-amber-900/30 hover:border-amber-300'
              }`}
              title={`${s.title} — click to ${expandedId === s.id ? 'collapse' : 'expand'}`}
            >
              {s.law_code} § {s.section_number}
            </button>
          ) : (
            <span
              key={`${s.law_code}-${s.section_number}-${i}`}
              className="inline-flex items-center gap-0.5 px-1.5 py-px text-[10px] font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/40 rounded"
              title={s.title}
            >
              {s.law_code} § {s.section_number}
            </span>
          )
        )}
      </div>
      {expandedId && <ExpandableSectionDetail sectionId={expandedId} />}
    </div>
  );
}

/* ── Feedback buttons with reason chips ── */
const NEGATIVE_REASONS: FeedbackReason[] = ['too_long', 'incorrect', 'not_relevant', 'missing_info', 'outdated'];
const POSITIVE_REASONS: FeedbackReason[] = ['helpful', 'accurate', 'clear'];

function FeedbackButtons({ messageId }: { messageId: string }) {
  const { t } = useTranslation('chat');
  const [feedback, setFeedback] = useState<'up' | 'down' | null>(null);
  const [showReasons, setShowReasons] = useState(false);
  const [selectedReasons, setSelectedReasons] = useState<FeedbackReason[]>([]);
  const [submitted, setSubmitted] = useState(false);

  const handleFeedback = useCallback((value: 'up' | 'down') => {
    if (submitted) return;
    setFeedback(value);
    setSelectedReasons([]);
    setShowReasons(true);
  }, [submitted]);

  const toggleReason = (reason: FeedbackReason) => {
    setSelectedReasons(prev =>
      prev.includes(reason) ? prev.filter(r => r !== reason) : [...prev, reason]
    );
  };

  const submitFeedback = async () => {
    if (!feedback) return;
    try {
      await submitMessageFeedback(messageId, feedback, selectedReasons.length > 0 ? selectedReasons : undefined);
    } catch { /* silently fail */ }
    setShowReasons(false);
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] text-emerald-500 font-medium animate-fade-in">
        <Check className="w-3 h-3" /> {t('feedbackThanks')}
      </span>
    );
  }

  const reasons = feedback === 'down' ? NEGATIVE_REASONS : POSITIVE_REASONS;

  return (
    <span className="relative inline-flex items-center gap-0.5">
      <span className={`inline-flex items-center gap-0.5 ${showReasons ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'} transition-opacity`}>
        <button
          onClick={() => handleFeedback('up')}
          className={`p-0.5 rounded transition-colors ${feedback === 'up' ? 'text-emerald-500' : 'text-gray-400 hover:text-emerald-500'}`}
          title="Helpful"
        >
          <ThumbsUp className="w-3 h-3" />
        </button>
        <button
          onClick={() => handleFeedback('down')}
          className={`p-0.5 rounded transition-colors ${feedback === 'down' ? 'text-red-400' : 'text-gray-400 hover:text-red-400'}`}
          title="Not helpful"
        >
          <ThumbsDown className="w-3 h-3" />
        </button>
      </span>
      {showReasons && (
        <div className="absolute bottom-full left-0 mb-1 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 rounded-xl shadow-lg p-2.5 z-50 animate-message-in min-w-[200px]">
          <p className="text-[10px] font-semibold text-gray-500 dark:text-gray-400 mb-1.5 uppercase tracking-wider">
            {feedback === 'down' ? 'What went wrong?' : 'What was good?'}
          </p>
          <div className="flex flex-wrap gap-1 mb-2">
            {reasons.map((reason) => (
              <button
                key={reason}
                onClick={() => toggleReason(reason)}
                className={`px-2 py-1 text-[11px] rounded-lg border transition-colors ${
                  selectedReasons.includes(reason)
                    ? feedback === 'down'
                      ? 'bg-red-50 border-red-300 text-red-700 dark:bg-red-900/30 dark:border-red-700 dark:text-red-300'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-700 dark:bg-emerald-900/30 dark:border-emerald-700 dark:text-emerald-300'
                    : 'border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-slate-600 dark:text-gray-400 dark:hover:bg-slate-700'
                }`}
              >
                {t(`feedbackReasons.${reason}`)}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={submitFeedback}
              className="px-2.5 py-1 text-[11px] font-medium text-white bg-amber-500 hover:bg-amber-600 rounded-lg transition-colors"
            >
              Submit
            </button>
            <button
              onClick={() => { setShowReasons(false); setFeedback(null); }}
              className="px-2 py-1 text-[11px] text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </span>
  );
}

/* ── Read aloud button ── */
function ReadAloudButton({ text }: { text: string }) {
  const [speaking, setSpeaking] = useState(false);

  const toggle = useCallback(() => {
    if (speaking) {
      speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text.replace(/[*#_`]/g, ''));
    utterance.rate = 0.95;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    speechSynthesis.speak(utterance);
    setSpeaking(true);
  }, [text, speaking]);

  useEffect(() => {
    return () => { speechSynthesis.cancel(); };
  }, []);

  return (
    <button
      onClick={toggle}
      className={`inline-flex items-center gap-1 text-[11px] transition-colors opacity-0 group-hover:opacity-100 ${speaking ? 'text-amber-600' : 'text-gray-400 hover:text-amber-600'}`}
      title={speaking ? 'Stop reading' : 'Read aloud'}
    >
      {speaking ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
    </button>
  );
}

/* ── Copy button ── */
function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = useCallback(async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [text]);

  return (
    <button
      onClick={handleCopy}
      className="inline-flex items-center gap-1 text-[11px] text-gray-400 hover:text-amber-600 transition-colors opacity-0 group-hover:opacity-100"
      title="Copy"
    >
      {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

/* ── Timestamp ── */
function MessageTime({ date }: { date: string }) {
  if (!date) return null;
  try {
    const d = new Date(date);
    if (isNaN(d.getTime())) return null;
    return (
      <span className="text-[10px] text-gray-400">
        {d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </span>
    );
  } catch {
    return null;
  }
}

/* ── Extract answer from JSON content (legacy messages stored as JSON) ── */
function extractAnswer(content: string): string {
  if (!content.trimStart().startsWith('{')) return content;
  try {
    const parsed = JSON.parse(content);
    return typeof parsed.answer === 'string' ? parsed.answer : content;
  } catch {
    // JSON.parse failed — try regex extraction for malformed JSON
    const match = content.match(/"answer"\s*:\s*"((?:[^"\\]|\\.)*)"/s);
    if (match) {
      return match[1].replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    }
    return content;
  }
}

/* ── Extract disclaimer from answer text ── */
function splitDisclaimer(text: string): { body: string; disclaimer: string } {
  // Match ⚖️ disclaimer line
  const emojiMatch = text.match(/[⚖️]\s*.+$/m);
  if (emojiMatch) {
    return {
      body: text.replace(emojiMatch[0], '').trim(),
      disclaimer: emojiMatch[0].trim().replace(/^⚖️?\s*/, ''),
    };
  }
  // Match disclaimer sentence — only the last sentence containing the keyword
  // Split on sentence boundaries (। or .) and check the last few sentences
  const sentences = text.split(/(?<=[।.])\s*/);
  const disclaimerIdx = sentences.findIndex(s =>
    /(?:AI-generated|AI-जनित|कानूनी सलाह नहीं|not legal advice|legal advice)/i.test(s)
  );
  if (disclaimerIdx >= 0) {
    const disclaimer = sentences.slice(disclaimerIdx).join(' ').trim();
    const body = sentences.slice(0, disclaimerIdx).join(' ').trim();
    if (body.length > 0) {
      return { body, disclaimer };
    }
  }
  return { body: text, disclaimer: '' };
}

/* ── Message Bubble ── */
function MessageBubble({ msg, index, isLatestAssistant, onFollowUp, onRetry, onRegenerate, isBookmarked, onToggleBookmark }: {
  msg: ChatMsg; index: number; isLatestAssistant: boolean;
  onFollowUp?: (q: string) => void;
  onRetry?: () => void;
  onRegenerate?: () => void;
  isBookmarked?: boolean;
  onToggleBookmark?: (id: string) => void;
}) {
  const { t } = useTranslation(['chat', 'common']);
  const isUser = msg.role === 'user';
  const content = useMemo(() => isUser ? msg.content : extractAnswer(msg.content), [isUser, msg.content]);
  const { displayed, done } = useTypewriter(content, isLatestAssistant && !isUser && msg.id !== 'error');

  const { body, disclaimer } = useMemo(() => {
    if (isUser || msg.id === 'error') return { body: '', disclaimer: '' };
    return splitDisclaimer(done ? content : displayed);
  }, [isUser, msg.id, content, displayed, done]);

  // Structured data
  const hasStructured = !isUser && msg.id !== 'error';
  const bailVariant = msg.bail_status === 'Bailable' ? 'green' : msg.bail_status === 'Non-Bailable' ? 'red' : null;
  const cogVariant = msg.is_cognizable === true ? 'blue' : msg.is_cognizable === false ? 'gray' : null;

  return (
    <div
      className={`flex gap-2.5 animate-message-in ${isUser ? 'justify-end' : ''}`}
      style={{ animationDelay: `${Math.min(index * 0.04, 0.3)}s` }}
    >
      {/* Bot avatar */}
      {!isUser && (
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shrink-0 mt-1 shadow-sm">
          <Scale className="w-3.5 h-3.5 text-white" />
        </div>
      )}

      {/* Message */}
      <div className={`group max-w-[85%] sm:max-w-[75%]`}>
        <div
          className={`rounded-2xl transition-all ${
            isUser
              ? 'bg-gradient-to-br from-gray-800 to-gray-900 text-white shadow-md rounded-br-md px-3.5 py-2'
              : 'bg-white dark:bg-slate-800 border border-gray-200/80 dark:border-slate-600/60 shadow-sm rounded-bl-md px-3.5 py-2.5'
          }`}
        >
          {/* Bot header */}
          {!isUser && (
            <div className="flex items-center gap-1.5 mb-1.5">
              <Sparkles className="w-2.5 h-2.5 text-amber-500" />
              <span className="text-[9px] font-bold text-amber-600 uppercase tracking-widest">
                AI Legal Guru
              </span>
              {done && msg.confidence_score != null && (
                <ConfidenceBadge score={msg.confidence_score} />
              )}
            </div>
          )}

          {/* Error state */}
          {msg.id === 'error' ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm text-red-500">
                <X className="w-4 h-4 shrink-0" />
                <p>{t('errorMessage')}</p>
              </div>
              {onRetry && (
                <button
                  onClick={onRetry}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-red-600 bg-red-50 border border-red-200/60 rounded-lg hover:bg-red-100 transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  Try Again
                </button>
              )}
            </div>
          ) : isUser ? (
            <p className="text-sm leading-relaxed">{msg.content}</p>
          ) : (
            <>
              {/* Main content */}
              <div className="chat-markdown text-[13px] leading-[1.55] text-gray-700 dark:text-gray-200">
                <span dangerouslySetInnerHTML={{ __html: renderMarkdown(body) }} />
                {!done && (
                  <span className="inline-block w-0.5 h-4 bg-amber-500 ml-0.5 animate-pulse align-text-bottom" />
                )}
              </div>

              {/* Structured cards — only show after typewriter completes */}
              {done && hasStructured && (
                <>
                  {/* Legal badges row */}
                  {(msg.bail_status || msg.is_cognizable != null || msg.punishment_summary) && (
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      {bailVariant && <Badge label="Bail" value={msg.bail_status!} variant={bailVariant} />}
                      {cogVariant && <Badge label="Cognizable" value={msg.is_cognizable ? 'Yes' : 'No'} variant={cogVariant} />}
                      {msg.punishment_summary && <PunishmentBadge text={msg.punishment_summary} />}
                    </div>
                  )}

                  {/* Action steps */}
                  {msg.action_steps && msg.action_steps.length > 0 && (
                    <ActionStepsCard steps={msg.action_steps} />
                  )}

                  {/* Helplines */}
                  {msg.helplines && msg.helplines.length > 0 && (
                    <HelplineCard helplines={msg.helplines} />
                  )}

                  {/* Deadlines */}
                  {msg.deadlines && msg.deadlines.length > 0 && (
                    <DeadlineCard deadlines={msg.deadlines} />
                  )}

                  {/* BNS/IPC mapping */}
                  {msg.bns_ipc_mapping && msg.bns_ipc_mapping.length > 0 && (
                    <BnsIpcCard mappings={msg.bns_ipc_mapping} />
                  )}

                  {/* Document suggestion */}
                  {msg.document_suggestion && (
                    <DocumentButton suggestion={msg.document_suggestion} />
                  )}

                  {/* Useful links */}
                  {msg.useful_links && msg.useful_links.length > 0 && (
                    <UsefulLinksCard links={msg.useful_links} />
                  )}

                  {/* Document analysis */}
                  {msg.document_analysis && (
                    <DocumentAnalysisCard analysis={msg.document_analysis} />
                  )}
                  {msg.case_analysis && (
                    <CaseAnalysisCard analysis={msg.case_analysis} />
                  )}
                  {msg.fir_draft && <FIRDraftCard data={msg.fir_draft} />}
                  {msg.diagnosis_flow && <DiagnosisFlowCard data={msg.diagnosis_flow} />}
                  {msg.cost_estimate && <CostEstimateCard data={msg.cost_estimate} />}
                  {msg.limitation_period && <LimitationPeriodCard data={msg.limitation_period} />}
                  {msg.case_strength && <CaseStrengthCard data={msg.case_strength} />}

                  {/* Follow-up questions */}
                  {msg.follow_up_questions && msg.follow_up_questions.length > 0 && onFollowUp && (
                    <FollowUpPills questions={msg.follow_up_questions} onAsk={onFollowUp} />
                  )}

                  {/* Referenced sections */}
                  {msg.referenced_sections && (
                    <SectionChips sections={msg.referenced_sections} />
                  )}

                  {/* Explain Simply button */}
                  {content.length > 100 && onFollowUp && (
                    <ExplainSimplyButton content={content} onAsk={onFollowUp} />
                  )}

                  {/* Lawyer CTA — show for serious legal queries */}
                  {(msg.bail_status || msg.punishment_summary || msg.document_suggestion) && (
                    <LawyerCTACard />
                  )}

                  {/* Legal Aid info — show for serious matters */}
                  {(msg.bail_status || msg.punishment_summary || msg.is_cognizable) && onFollowUp && (
                    <LegalAidCard onAsk={onFollowUp} />
                  )}

                  {/* Disclaimer */}
                  {disclaimer && (
                    <p className="text-[10px] text-gray-400 mt-2 pt-1.5 border-t border-gray-100 leading-snug flex items-start gap-1">
                      <Scale className="w-2.5 h-2.5 shrink-0 mt-0.5 opacity-50" />
                      {disclaimer}
                    </p>
                  )}
                </>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className={`flex items-center gap-2 mt-0.5 px-1 ${isUser ? 'justify-end' : 'justify-start'}`}>
          <MessageTime date={msg.created_at} />
          {!isUser && msg.id !== 'error' && done && (
            <>
              <FeedbackButtons messageId={msg.id} />
              <ReadAloudButton text={content} />
              <CopyButton text={content} />
              {onToggleBookmark && <BookmarkButton messageId={msg.id} isBookmarked={!!isBookmarked} onToggle={onToggleBookmark} />}
              {onRegenerate && <RegenerateButton onRegenerate={onRegenerate} />}
            </>
          )}
        </div>
      </div>

      {/* User avatar */}
      {isUser && (
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-gray-600 to-gray-800 flex items-center justify-center shrink-0 mt-1 shadow-sm">
          <User className="w-3.5 h-3.5 text-white" />
        </div>
      )}
    </div>
  );
}

/* ── Typing indicator ── */
function TypingIndicator() {
  return (
    <div className="flex gap-2.5 animate-message-in">
      <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shrink-0 shadow-sm animate-glow">
        <Scale className="w-3.5 h-3.5 text-white" />
      </div>
      <div className="bg-white border border-gray-200/80 rounded-2xl rounded-bl-md px-5 py-3 shadow-sm">
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 bg-amber-500 rounded-full typing-dot" />
          <span className="w-1.5 h-1.5 bg-amber-400 rounded-full typing-dot" />
          <span className="w-1.5 h-1.5 bg-amber-300 rounded-full typing-dot" />
        </div>
      </div>
    </div>
  );
}

/* ── Chat UI ── */
function ChatUI({ fullscreen, onToggleFullscreen }: { fullscreen: boolean; onToggleFullscreen: () => void }) {
  const { t } = useTranslation(['chat', 'common']);
  const rightsScenarios = useRightsScenarios();
  const { messages, sending, handleSend, handleSendWithDocument, handleCaseAnalysis, handleRetry, handleRegenerate, currentSession, createSession, loadSession, deleteSession, bookmarkedIds, toggleBookmark } = useChat();
  const language = useLanguageStore((s) => s.language);
  const [input, setInput] = useState('');
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [showSidebar, setShowSidebar] = useState(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [showAutoComplete, setShowAutoComplete] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [pinnedIds, setPinnedIds] = useState<Set<string>>(() => {
    try { const s = localStorage.getItem('chat_pinned'); return s ? new Set(JSON.parse(s)) : new Set(); }
    catch { return new Set(); }
  });
  const [sessionTags, setSessionTags] = useState<Record<string, string[]>>(() => {
    try { const s = localStorage.getItem('chat_tags'); return s ? JSON.parse(s) : {}; }
    catch { return {}; }
  });
  const [tagEditId, setTagEditId] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const latestAssistantId = useRef<string | null>(null);
  const prevMsgCount = useRef(messages.length);

  // Persist pinned/tags to localStorage
  const savePinned = (ids: Set<string>) => {
    setPinnedIds(ids);
    localStorage.setItem('chat_pinned', JSON.stringify([...ids]));
  };
  const saveTags = (tags: Record<string, string[]>) => {
    setSessionTags(tags);
    localStorage.setItem('chat_tags', JSON.stringify(tags));
  };

  const togglePin = (id: string) => {
    const next = new Set(pinnedIds);
    if (next.has(id)) next.delete(id); else next.add(id);
    savePinned(next);
  };

  const addTag = (sessionId: string, tag: string) => {
    const trimmed = tag.trim();
    if (!trimmed) return;
    const current = sessionTags[sessionId] || [];
    if (current.includes(trimmed)) return;
    saveTags({ ...sessionTags, [sessionId]: [...current, trimmed] });
  };

  const removeTag = (sessionId: string, tag: string) => {
    const current = sessionTags[sessionId] || [];
    saveTags({ ...sessionTags, [sessionId]: current.filter(t => t !== tag) });
  };

  const handleDeleteSession = async (id: string) => {
    await deleteSession(id);
    setSessions(prev => prev.filter(s => s.id !== id));
    setConfirmDeleteId(null);
  };

  // Sort sessions: pinned first, then by date
  const sortedSessions = useMemo(() => {
    return [...sessions].sort((a, b) => {
      const aPin = pinnedIds.has(a.id) ? 1 : 0;
      const bPin = pinnedIds.has(b.id) ? 1 : 0;
      if (aPin !== bPin) return bPin - aPin;
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });
  }, [sessions, pinnedIds]);

  useEffect(() => {
    if (messages.length > prevMsgCount.current) {
      const last = messages[messages.length - 1];
      if (last?.role === 'assistant') latestAssistantId.current = last.id;
    }
    prevMsgCount.current = messages.length;
  }, [messages]);

  // Feature 2: Unsaved draft warning
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (input.trim()) {
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [input]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, sending]);
  useEffect(() => { getChatSessions().then(setSessions).catch(() => {}); }, [currentSession]);
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
      inputRef.current.style.height = Math.min(inputRef.current.scrollHeight, 120) + 'px';
    }
  }, [input]);

  const onScroll = () => {
    if (!scrollAreaRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollAreaRef.current;
    setShowScrollBtn(scrollHeight - scrollTop - clientHeight > 100);
  };

  const scrollToBottom = () => bottomRef.current?.scrollIntoView({ behavior: 'smooth' });

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const hasFile = !!selectedFile;
    if ((!input.trim() && !hasFile) || sending) return;
    const msg = input.trim() || (selectedFile ? 'Please analyze this document' : '');
    const file = selectedFile;
    setInput('');
    setSelectedFile(null);
    if (inputRef.current) inputRef.current.style.height = 'auto';
    if (file) {
      await handleSendWithDocument(file, msg);
    } else {
      await handleSend(msg);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onSubmit(e); }
  };

  const onSuggestionClick = async (q: string) => {
    if (sending) return;
    if (!currentSession) await createSession();
    setInput('');
    await handleSend(q);
  };

  const onNewChat = async () => {
    latestAssistantId.current = null;
    await createSession();
    setShowSidebar(false);
    inputRef.current?.focus();
  };

  const onLoadSession = async (id: string) => {
    latestAssistantId.current = null;
    await loadSession(id);
    setShowSidebar(false);
  };

  // Detect if any message has serious legal content → show SOS bar
  const showSOS = useMemo(() =>
    messages.some(m => m.bail_status || m.is_cognizable || m.punishment_summary),
    [messages]
  );

  // Find user message index preceding an assistant message
  const findUserMsgIndex = useCallback((assistantIdx: number) => {
    for (let i = assistantIdx - 1; i >= 0; i--) {
      if (messages[i].role === 'user') return i;
    }
    return -1;
  }, [messages]);

  // Export conversation
  const exportConversation = useCallback(async (mode: 'copy' | 'whatsapp' | 'pdf') => {
    const cleanMessages = messages.filter(m => m.id !== 'error');
    const text = cleanMessages
      .map(m => `${m.role === 'user' ? 'You' : 'AI Legal Guru'}: ${extractAnswer(m.content)}`)
      .join('\n\n');

    if (mode === 'copy') {
      await navigator.clipboard.writeText(text);
    } else if (mode === 'whatsapp') {
      const encoded = encodeURIComponent(text.slice(0, 2000));
      window.open(`https://wa.me/?text=${encoded}`, '_blank');
    } else if (mode === 'pdf') {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'mm', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 15;
      const maxWidth = pageWidth - margin * 2;
      let y = 20;

      // Title
      doc.setFontSize(18);
      doc.setFont('helvetica', 'bold');
      doc.text('AI Legal Guru - Chat Export', margin, y);
      y += 8;

      // Session info
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(120);
      doc.text(`Date: ${new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })}`, margin, y);
      if (currentSession?.title) {
        y += 5;
        doc.text(`Topic: ${currentSession.title}`, margin, y);
      }
      y += 8;

      // Separator
      doc.setDrawColor(220);
      doc.line(margin, y, pageWidth - margin, y);
      y += 8;

      // Messages
      doc.setTextColor(40);
      for (const m of cleanMessages) {
        const label = m.role === 'user' ? 'You' : 'AI Legal Guru';
        const content = extractAnswer(m.content);
        const time = new Date(m.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

        // Check page break
        if (y > 270) { doc.addPage(); y = 20; }

        // Role header
        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(m.role === 'user' ? 60 : 180, m.role === 'user' ? 60 : 120, m.role === 'user' ? 60 : 0);
        doc.text(`${label}  (${time})`, margin, y);
        y += 5;

        // Content — split into lines
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(50);
        const lines = doc.splitTextToSize(content.replace(/[*#_`]/g, ''), maxWidth);
        for (const line of lines) {
          if (y > 280) { doc.addPage(); y = 20; }
          doc.text(line, margin, y);
          y += 4.5;
        }

        // Referenced sections
        if (m.referenced_sections?.length) {
          doc.setFontSize(8);
          doc.setTextColor(150, 100, 0);
          const refs = m.referenced_sections.map(s => `${s.law_code} § ${s.section_number}`).join(', ');
          if (y > 280) { doc.addPage(); y = 20; }
          doc.text(`Sections: ${refs}`, margin, y);
          y += 4.5;
        }

        y += 4;
      }

      // Disclaimer footer
      y += 5;
      if (y > 270) { doc.addPage(); y = 20; }
      doc.setDrawColor(220);
      doc.line(margin, y, pageWidth - margin, y);
      y += 6;
      doc.setFontSize(7);
      doc.setTextColor(150);
      const disclaimer = 'DISCLAIMER: This is AI-generated legal information, not legal advice. Always consult a qualified lawyer for your specific situation.';
      const discLines = doc.splitTextToSize(disclaimer, maxWidth);
      for (const line of discLines) {
        doc.text(line, margin, y);
        y += 3.5;
      }

      doc.save(`legal-chat-${new Date().toISOString().slice(0, 10)}.pdf`);
    }
  }, [messages, currentSession]);

  // Filter messages by search
  const filteredMessages = useMemo(() => {
    if (!searchQuery.trim()) return messages;
    const q = searchQuery.toLowerCase();
    return messages.filter(m => m.content.toLowerCase().includes(q));
  }, [messages, searchQuery]);

  return (
    <div className={`flex flex-col ${fullscreen ? 'h-screen p-4 sm:p-6' : 'h-[calc(100vh-10rem)] sm:h-[calc(100vh-12rem)]'}`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-amber-400 via-orange-500 to-red-500 rounded-2xl flex items-center justify-center shadow-lg shadow-amber-300/30 animate-gradient">
            <Scale className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-serif font-bold text-gray-900 dark:text-white">{t('title')}</h1>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-600">
              <Sparkles className="w-3 h-3" /> {t('common:aiGenerated')}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Search toggle */}
          {messages.length > 0 && (
            <button onClick={() => { setShowSearch(!showSearch); if (showSearch) setSearchQuery(''); }} className={`flex items-center gap-1.5 px-2.5 py-2 text-sm font-medium glass border rounded-xl hover:bg-white/80 transition-all ${showSearch ? 'text-amber-600 border-amber-300 bg-amber-50/50' : 'text-gray-600 border-gray-200/60'}`} aria-label="Search messages">
              <Search className="w-4 h-4" />
            </button>
          )}
          {/* Export */}
          {messages.length > 0 && (
            <div className="relative group/export">
              <button className="flex items-center gap-1.5 px-2.5 py-2 text-sm font-medium text-gray-600 glass border border-gray-200/60 rounded-xl hover:bg-white/80 transition-all" aria-label="Export conversation">
                <Share2 className="w-4 h-4" />
              </button>
              <div className="absolute right-0 top-full mt-1 w-44 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 rounded-xl shadow-lg opacity-0 invisible group-hover/export:opacity-100 group-hover/export:visible transition-all z-50 py-1">
                <button onClick={() => exportConversation('copy')} className="w-full text-left px-3 py-2 text-[12px] text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 flex items-center gap-2">
                  <Copy className="w-3.5 h-3.5" /> Copy all text
                </button>
                <button onClick={() => exportConversation('whatsapp')} className="w-full text-left px-3 py-2 text-[12px] text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 flex items-center gap-2">
                  <Share2 className="w-3.5 h-3.5" /> Share via WhatsApp
                </button>
                <button onClick={() => exportConversation('pdf')} className="w-full text-left px-3 py-2 text-[12px] text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 flex items-center gap-2">
                  <Download className="w-3.5 h-3.5" /> {t('downloadPdf')}
                </button>
              </div>
            </div>
          )}
          <button onClick={onToggleFullscreen} className="flex items-center gap-1.5 px-2.5 py-2 text-sm font-medium text-gray-600 glass border border-gray-200/60 rounded-xl hover:bg-white/80 transition-all" aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}>
            {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button onClick={() => setShowSidebar(!showSidebar)} className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-600 glass border border-gray-200/60 rounded-xl hover:bg-white/80 transition-all">
            <Clock className="w-4 h-4" />
            <span className="hidden sm:inline">{t('history')}</span>
          </button>
          <button onClick={onNewChat} className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-gradient-to-r from-gray-800 to-gray-900 rounded-xl hover:from-gray-900 hover:to-black transition-all shadow-md">
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">{t('newChat')}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-1 gap-3 min-h-0">
        {/* Sidebar */}
        {showSidebar && (
          <div className="w-72 shrink-0 bg-white dark:bg-slate-800 rounded-2xl border border-gray-200/80 dark:border-slate-700 shadow-lg p-3 overflow-auto custom-scrollbar animate-slide-in hidden sm:flex flex-col">
            <div className="flex items-center justify-between px-2 mb-3">
              <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest">{t('conversations')}</h3>
              <button onClick={() => setShowSidebar(false)} className="text-gray-400 hover:text-gray-600 transition-colors"><X className="w-4 h-4" /></button>
            </div>
            {sessions.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
                <MessageSquare className="w-8 h-8 text-gray-300 mb-2" />
                <p className="text-sm text-gray-400">{t('noConversations')}</p>
              </div>
            ) : (
              <div className="space-y-1">
                {sortedSessions.map((s) => (
                  <div key={s.id} className="group/item relative">
                    <button onClick={() => onLoadSession(s.id)} className={`w-full text-start px-3 py-2 rounded-xl text-sm transition-all flex items-center gap-2 ${currentSession?.id === s.id ? 'bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300 font-medium border border-amber-200/60 dark:border-amber-700/40' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-700'}`}>
                      {pinnedIds.has(s.id) && <Pin className="w-3 h-3 shrink-0 text-amber-500" />}
                      <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-40" />
                      <span className="truncate flex-1 min-w-0">{s.title || t('newChat')}</span>
                    </button>
                    {/* Tags */}
                    {sessionTags[s.id]?.length > 0 && (
                      <div className="flex flex-wrap gap-1 px-3 pb-1">
                        {sessionTags[s.id].map((tag) => (
                          <span key={tag} className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[9px] font-medium bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-md border border-blue-200/50 dark:border-blue-700/40">
                            #{tag}
                            <button onClick={(e) => { e.stopPropagation(); removeTag(s.id, tag); }} className="hover:text-red-500 ml-0.5"><X className="w-2.5 h-2.5" /></button>
                          </span>
                        ))}
                      </div>
                    )}
                    {/* Tag editor */}
                    {tagEditId === s.id && (
                      <div className="px-3 pb-1.5 animate-message-in">
                        <div className="flex gap-1">
                          <input
                            value={tagInput}
                            onChange={(e) => setTagInput(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') { addTag(s.id, tagInput); setTagInput(''); } if (e.key === 'Escape') setTagEditId(null); }}
                            placeholder="Add tag..."
                            className="flex-1 px-2 py-1 text-[11px] bg-white dark:bg-slate-700 border border-gray-200 dark:border-slate-600 rounded-lg focus:ring-1 focus:ring-amber-400 outline-none min-w-0"
                            autoFocus
                          />
                          <button onClick={() => setTagEditId(null)} className="text-gray-400 hover:text-gray-600"><X className="w-3.5 h-3.5" /></button>
                        </div>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {Object.entries(t('tagSuggestions', { returnObjects: true }) as Record<string, string>).map(([, label]) => (
                            <button
                              key={label}
                              onClick={() => { addTag(s.id, label); setTagInput(''); }}
                              className="px-1.5 py-0.5 text-[9px] text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-slate-700 rounded hover:bg-gray-200 dark:hover:bg-slate-600 transition-colors"
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {/* Hover actions */}
                    <div className="absolute right-1 top-1 hidden group-hover/item:flex items-center gap-0.5 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 rounded-lg shadow-sm p-0.5">
                      <button onClick={(e) => { e.stopPropagation(); togglePin(s.id); }} title={pinnedIds.has(s.id) ? t('unpinChat') : t('pinChat')} className="p-1 text-gray-400 hover:text-amber-500 rounded transition-colors">
                        {pinnedIds.has(s.id) ? <PinOff className="w-3 h-3" /> : <Pin className="w-3 h-3" />}
                      </button>
                      <button onClick={(e) => { e.stopPropagation(); setTagEditId(tagEditId === s.id ? null : s.id); setTagInput(''); }} title={t('addTag')} className="p-1 text-gray-400 hover:text-blue-500 rounded transition-colors">
                        <Tag className="w-3 h-3" />
                      </button>
                      <button onClick={(e) => { e.stopPropagation(); setConfirmDeleteId(s.id); }} title={t('deleteChat')} className="p-1 text-gray-400 hover:text-red-500 rounded transition-colors">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    {/* Delete confirmation */}
                    {confirmDeleteId === s.id && (
                      <div className="absolute inset-0 bg-white/95 dark:bg-slate-800/95 rounded-xl flex items-center justify-center gap-2 z-10 backdrop-blur-sm animate-fade-in">
                        <span className="text-[11px] text-gray-600 dark:text-gray-400">{t('deleteConfirm')}</span>
                        <button onClick={() => handleDeleteSession(s.id)} className="px-2 py-1 text-[11px] font-medium text-white bg-red-500 hover:bg-red-600 rounded-lg transition-colors">{t('deleteChat')}</button>
                        <button onClick={() => setConfirmDeleteId(null)} className="px-2 py-1 text-[11px] text-gray-500 hover:text-gray-700 dark:text-gray-400">Cancel</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Chat area */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Search bar */}
          {showSearch && (
            <div className="mb-2 relative animate-message-in">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search in conversation..."
                className="w-full pl-9 pr-8 py-2 text-sm bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500/30 focus:border-amber-400 transition-all"
                autoFocus
              />
              {searchQuery && (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-gray-400">
                  {filteredMessages.length} found
                </span>
              )}
            </div>
          )}

          {/* Emergency SOS bar */}
          {showSOS && <div className="mb-2"><EmergencySOSBar /></div>}

          <div ref={scrollAreaRef} onScroll={onScroll} className="relative flex-1 overflow-y-auto rounded-2xl border border-gray-200/80 dark:border-slate-700 bg-gradient-to-b from-gray-50/50 to-white dark:from-slate-900 dark:to-slate-800 p-4 sm:p-5 custom-scrollbar">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4 animate-fade-in">
                <div className="relative mb-6">
                  <div className="w-20 h-20 bg-gradient-to-br from-amber-50 via-orange-50 to-red-50 rounded-3xl flex items-center justify-center animate-float border border-amber-200/40">
                    <Scale className="w-10 h-10 text-amber-500" />
                  </div>
                  <div className="absolute -top-1 -right-1 w-6 h-6 bg-gradient-to-br from-amber-400 to-orange-500 rounded-full flex items-center justify-center shadow-md">
                    <Sparkles className="w-3 h-3 text-white" />
                  </div>
                </div>
                <h2 className="text-2xl font-serif font-bold text-gray-900 dark:text-white mb-2">{t('askAboutLaw')}</h2>
                <p className="text-gray-500 dark:text-gray-400 text-sm mb-4 max-w-md leading-relaxed">{t('helpText')}</p>
                <div className="flex flex-wrap justify-center gap-2 mb-4">
                  {[
                    { icon: Shield, label: '8 Law Codes' },
                    { icon: Gavel, label: '1,239 Sections' },
                    { icon: Sparkles, label: '12 Languages' },
                  ].map(({ icon: Icon, label }) => (
                    <span key={label} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200/60 rounded-full">
                      <Icon className="w-3 h-3" /> {label}
                    </span>
                  ))}
                </div>

                {/* Know Your Rights — real-life scenario cards */}
                <div className="w-full max-w-3xl mb-4">
                  <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-2 text-left">{t('chat:knowYourRights')}</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                    {rightsScenarios.map((scenario, i) => (
                      <button
                        key={`rights-${i}`}
                        onClick={() => onSuggestionClick(scenario.question)}
                        className={`group text-start p-3 bg-gradient-to-br ${scenario.color} rounded-xl hover:shadow-md transition-all duration-200 animate-message-in`}
                        style={{ animationDelay: `${i * 0.04}s` }}
                      >
                        <span className="text-lg mb-1 block">{scenario.emoji}</span>
                        <span className={`font-semibold leading-snug text-[12px] ${scenario.textColor} group-hover:opacity-80 transition-opacity`}>
                          {scenario.title}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Free Legal Aid info */}
                <div className="w-full max-w-3xl mb-2">
                  <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200/60 rounded-xl">
                    <div className="w-10 h-10 bg-emerald-200/60 rounded-xl flex items-center justify-center shrink-0">
                      <MapPin className="w-5 h-5 text-emerald-700" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12px] font-bold text-emerald-800">Free Legal Aid for All Indians</p>
                      <p className="text-[10px] text-emerald-600">Every citizen has the right to free legal aid under Article 39A. Call NALSA helpline:</p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <a href="tel:15100" className="px-2.5 py-1.5 text-[11px] font-bold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors">
                        15100
                      </a>
                      <button
                        onClick={() => onSuggestionClick('How can I get free legal aid in India? What is NALSA? Am I eligible? What is the process?')}
                        className="px-2.5 py-1.5 text-[11px] font-medium text-emerald-700 bg-white border border-emerald-200 rounded-lg hover:bg-emerald-50 transition-colors"
                      >
                        Learn More
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4" role="log" aria-label="Chat messages" aria-live="polite">
                {(searchQuery ? filteredMessages : messages).map((m, i) => {
                  const realIndex = searchQuery ? messages.indexOf(m) : i;
                  return (
                    <MessageBubble
                      key={`${m.id}-${realIndex}`}
                      msg={m}
                      index={realIndex}
                      isLatestAssistant={m.id === latestAssistantId.current}
                      onFollowUp={(q) => onSuggestionClick(q)}
                      onRetry={m.id === 'error' ? handleRetry : undefined}
                      onRegenerate={m.role === 'assistant' && m.id !== 'error' ? () => {
                        const userIdx = findUserMsgIndex(realIndex);
                        if (userIdx >= 0) handleRegenerate(userIdx);
                      } : undefined}
                      isBookmarked={bookmarkedIds.has(m.id)}
                      onToggleBookmark={m.role === 'assistant' && m.id !== 'error' ? toggleBookmark : undefined}
                    />
                  );
                })}
                {sending && <TypingIndicator />}
                <div ref={bottomRef} className="h-1" />
              </div>
            )}
            {showScrollBtn && (
              <button onClick={scrollToBottom} className="sticky bottom-3 float-right w-8 h-8 bg-white border border-gray-200 rounded-full flex items-center justify-center shadow-lg hover:shadow-xl hover:bg-gray-50 transition-all animate-fade-in">
                <ArrowDown className="w-4 h-4 text-gray-600" />
              </button>
            )}
          </div>

          <p className="text-[11px] text-gray-400 text-center my-1.5 px-4">{t('common:disclaimer.aiDisclaimer')}</p>

          {/* Input */}
          <form onSubmit={onSubmit} className="relative">
            {/* File preview chip */}
            {selectedFile && (
              <div className="flex items-center gap-2 mb-1.5 px-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-purple-800 bg-purple-50 border border-purple-200 rounded-lg">
                  <FileText className="w-3.5 h-3.5" />
                  {selectedFile.name}
                  <button type="button" onClick={() => setSelectedFile(null)} className="ml-0.5 hover:text-purple-600">
                    <X className="w-3 h-3" />
                  </button>
                </span>
                <button
                  type="button"
                  disabled={sending}
                  onClick={async () => {
                    const file = selectedFile;
                    const msg = input.trim() || 'Analyze this case';
                    setInput('');
                    setSelectedFile(null);
                    await handleCaseAnalysis(file, msg);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition-colors disabled:opacity-30"
                >
                  <Gavel className="w-3.5 h-3.5" />
                  Analyze Case
                </button>
              </div>
            )}
            <div className="flex items-end gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setSelectedFile(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={sending}
                aria-label="Attach document"
                className="p-3 text-gray-400 hover:text-purple-600 hover:bg-purple-50 rounded-xl transition-colors disabled:opacity-30"
              >
                <Paperclip className="w-5 h-5" />
              </button>
              <div className="flex-1 relative">
                <AutoCompleteSuggestions
                  query={input}
                  visible={showAutoComplete}
                  onSelect={(q) => { setInput(q); setShowAutoComplete(false); inputRef.current?.focus(); }}
                />
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => { setInput(e.target.value); setShowAutoComplete(true); }}
                  onKeyDown={onKeyDown}
                  onFocus={() => setShowAutoComplete(true)}
                  onBlur={() => setTimeout(() => setShowAutoComplete(false), 150)}
                  placeholder={selectedFile ? 'Ask about this document...' : t('inputPlaceholder')}
                  disabled={sending}
                  rows={1}
                  aria-label="Type your legal question"
                  className="w-full px-4 py-3 bg-white dark:bg-slate-800 border border-gray-200/80 dark:border-slate-600 rounded-xl text-sm dark:text-gray-100 focus:ring-2 focus:ring-amber-500/30 focus:border-amber-400 transition-all disabled:opacity-50 placeholder:text-gray-400 dark:placeholder:text-gray-500 resize-none overflow-hidden shadow-sm"
                />
              </div>
              <VoiceInputButton onTranscript={(text) => { setInput(text); }} lang={language} />
              <VoiceBot />
              <button type="submit" disabled={(!input.trim() && !selectedFile) || sending} aria-label="Send message" className="bg-gradient-to-br from-amber-500 to-orange-600 text-white px-4 py-3 rounded-xl hover:from-amber-600 hover:to-orange-700 disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg active:scale-95">
                <Send className="w-5 h-5" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

/* ── Page export ── */
export default function ChatPage() {
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setFullscreen(false); };
    if (fullscreen) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen]);

  useEffect(() => {
    document.body.style.overflow = fullscreen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [fullscreen]);

  const toggle = () => setFullscreen((f) => !f);

  if (fullscreen) {
    return (
      <>
        <div className="h-[calc(100vh-12rem)]" />
        {createPortal(
          <div className="fixed inset-0 z-[9999] bg-[#f8f9fa] dark:bg-slate-900">
            <ChatUI fullscreen onToggleFullscreen={toggle} />
          </div>,
          document.body,
        )}
      </>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-3 py-3 sm:py-5 sm:px-6 lg:px-8">
      <ChatUI fullscreen={false} onToggleFullscreen={toggle} />
    </div>
  );
}
