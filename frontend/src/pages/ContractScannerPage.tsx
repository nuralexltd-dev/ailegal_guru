import { useState, useRef, useCallback, useEffect } from 'react';
import {
  Shield, Upload, FileText, X, Loader2, CheckCircle2, AlertTriangle, ArrowRight,
  Check, Copy, Download, AlertCircle, ShieldCheck, ShieldAlert, ShieldX,
  BookOpen, FileWarning, ClipboardList,
} from 'lucide-react';
import { useLanguageStore } from '../store/languageStore';
import { createChatSession, sendCaseAnalysis } from '../services/api';
import type { CaseAnalysis } from '../types';

const CONTRACT_PROMPT =
  'Analyze this contract/agreement for legal risks. For each clause, identify: risk level (Low/Medium/High), issue description, and recommendation. Also check for missing standard clauses and compliance issues under Indian law.';

/* ═══════════════════════════════════════════
   UTILITY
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
   PROGRESSIVE LOADING
   ═══════════════════════════════════════════ */

const LOADING_STEPS = [
  { icon: '📄', label: 'Reading contract...' },
  { icon: '🔍', label: 'Analyzing clauses...' },
  { icon: '⚖️', label: 'Checking compliance...' },
  { icon: '✍️', label: 'Generating recommendations...' },
];

function ProgressiveLoader() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => {
      setStep(s => s < LOADING_STEPS.length - 1 ? s + 1 : s);
    }, 5000);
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
   RISK BADGE
   ═══════════════════════════════════════════ */

function RiskBadge({ riskAssessment }: { riskAssessment?: string }) {
  const text = (riskAssessment || '').toLowerCase();
  let level: 'High' | 'Medium' | 'Low' = 'Medium';
  if (text.includes('high') || text.includes('significant') || text.includes('critical')) level = 'High';
  else if (text.includes('low') || text.includes('minimal') || text.includes('safe')) level = 'Low';

  const config = {
    High: { icon: ShieldX, bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700', badge: 'bg-red-100 text-red-800', label: 'High Risk' },
    Medium: { icon: ShieldAlert, bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700', badge: 'bg-amber-100 text-amber-800', label: 'Medium Risk' },
    Low: { icon: ShieldCheck, bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-700', badge: 'bg-emerald-100 text-emerald-800', label: 'Low Risk' },
  }[level];

  const Icon = config.icon;

  return (
    <div className={`${config.bg} ${config.border} border rounded-2xl p-5 flex items-center gap-4`}>
      <div className={`w-14 h-14 rounded-xl ${config.badge} flex items-center justify-center`}>
        <Icon className="w-7 h-7" />
      </div>
      <div>
        <span className={`inline-block px-2.5 py-1 text-xs font-bold uppercase tracking-wider ${config.badge} rounded-full mb-1`}>
          {config.label}
        </span>
        {riskAssessment && (
          <p className={`text-sm ${config.text} mt-1 leading-relaxed`}>{riskAssessment}</p>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   LIST SECTION (reusable)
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

/* ═══════════════════════════════════════════
   RESULTS
   ═══════════════════════════════════════════ */

function ContractResults({ analysis }: { analysis: CaseAnalysis }) {
  return (
    <div className="space-y-5 animate-message-in">
      {/* Top actions */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => window.location.reload()}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-gray-600 bg-gray-50 border border-gray-200 rounded-xl hover:bg-gray-100 transition-colors"
        >
          <Upload className="w-4 h-4" /> Scan Another Contract
        </button>
        <ExportButton analysis={analysis} />
      </div>

      {/* Overall Risk Score */}
      <RiskBadge riskAssessment={analysis.risk_assessment} />

      {/* Contract Summary */}
      {analysis.case_summary && (
        <div className="bg-gradient-to-br from-slate-50 to-indigo-50 border border-indigo-200 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
              <FileText className="w-4 h-4 text-indigo-600" /> Contract Summary
            </h3>
            <CopyBtn text={analysis.case_summary} />
          </div>
          <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">{analysis.case_summary}</p>
        </div>
      )}

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {[
          { label: 'Favorable', value: analysis.strong_points.length, color: 'text-emerald-600 bg-emerald-50' },
          { label: 'Risk Areas', value: analysis.weak_points.length, color: 'text-red-600 bg-red-50' },
          { label: 'Recommendations', value: analysis.improvement_suggestions.length, color: 'text-blue-600 bg-blue-50' },
          { label: 'Missing Clauses', value: analysis.evidence_checklist.length, color: 'text-amber-600 bg-amber-50' },
        ].map(s => (
          <div key={s.label} className={`rounded-xl p-3 text-center ${s.color}`}>
            <p className="text-2xl font-bold">{s.value}</p>
            <p className="text-[10px] font-medium uppercase tracking-wider">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Favorable Clauses & Risk Areas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ListSection
          title="Favorable Clauses"
          icon={<CheckCircle2 className="w-4 h-4 text-emerald-600" />}
          color="bg-emerald-50/70 border-emerald-200 text-emerald-900"
          items={analysis.strong_points}
        />
        <ListSection
          title="Risk Areas"
          icon={<AlertTriangle className="w-4 h-4 text-red-600" />}
          color="bg-red-50/70 border-red-200 text-red-900"
          items={analysis.weak_points}
        />
      </div>

      {/* Recommendations */}
      <ListSection
        title="Recommendations"
        icon={<ArrowRight className="w-4 h-4 text-blue-600" />}
        color="bg-blue-50/70 border-blue-200 text-blue-900"
        items={analysis.improvement_suggestions}
      />

      {/* Missing Clauses (from evidence_checklist) */}
      {analysis.evidence_checklist.length > 0 && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4">
          <h3 className="text-sm font-bold text-amber-900 mb-2.5 flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-amber-600" /> Missing Clauses
          </h3>
          <ul className="space-y-1.5">
            {analysis.evidence_checklist.map((e, i) => (
              <li key={i} className="flex items-start gap-2 text-sm leading-relaxed text-amber-900">
                <FileWarning className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                <span>{e.item}</span>
                {e.priority && (
                  <span className={`ml-auto px-2 py-0.5 text-[10px] font-bold rounded-full shrink-0 ${
                    e.priority === 'Critical' ? 'bg-red-100 text-red-700' :
                    e.priority === 'Important' ? 'bg-amber-100 text-amber-700' :
                    'bg-blue-100 text-blue-700'
                  }`}>
                    {e.priority}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Relevant Legal Sections */}
      {analysis.relevant_sections.length > 0 && (
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
          <h3 className="text-sm font-bold text-gray-800 mb-2 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-indigo-600" /> Applicable Legal Sections
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {analysis.relevant_sections.map((sec, i) => (
              <span key={i} className="px-2 py-1 text-xs font-medium bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-lg">
                {sec.law_code} {sec.section_number}{sec.title ? ` - ${sec.title}` : ''}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Next Steps */}
      {analysis.recommended_next_steps.length > 0 && (
        <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-4">
          <h3 className="text-sm font-bold text-indigo-900 mb-2.5 flex items-center gap-2">
            <ArrowRight className="w-4 h-4 text-indigo-600" /> Recommended Next Steps
          </h3>
          <ol className="space-y-1.5">
            {analysis.recommended_next_steps.map((step, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-indigo-900 leading-relaxed">
                <span className="font-semibold text-indigo-400 mt-0.5 shrink-0">{i + 1}.</span>
                {step}
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════
   EXPORT BUTTON
   ═══════════════════════════════════════════ */

function ExportButton({ analysis }: { analysis: CaseAnalysis }) {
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

    addText('AI LEGAL GURU — CONTRACT RISK SCAN REPORT', 16, true);
    y += 2;
    addText(`Generated: ${new Date().toLocaleDateString()}`, 9);
    y += 6;

    if (analysis.risk_assessment) addText(`Overall Risk: ${analysis.risk_assessment}`, 10, true);
    y += 4;

    if (analysis.case_summary) { addText('Contract Summary', 12, true); y += 2; addText(analysis.case_summary, 10); }
    addSection('Favorable Clauses', analysis.strong_points);
    addSection('Risk Areas', analysis.weak_points);
    addSection('Recommendations', analysis.improvement_suggestions);
    addSection('Missing Clauses', analysis.evidence_checklist.map(e => e.item));
    addSection('Recommended Next Steps', analysis.recommended_next_steps);

    doc.setFontSize(8); doc.setTextColor(150);
    doc.text('This is AI-generated legal analysis, not legal advice. Consult a qualified lawyer.', 20, 290);

    doc.save('contract_risk_scan_report.pdf');
  };

  return (
    <button onClick={exportPdf} className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl hover:opacity-90 transition-all shadow-lg shadow-indigo-500/20">
      <Download className="w-4 h-4" /> Export Report
    </button>
  );
}

/* ═══════════════════════════════════════════
   MAIN PAGE
   ═══════════════════════════════════════════ */

export default function ContractScannerPage() {
  const language = useLanguageStore((s) => s.language);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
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
      const response = await sendCaseAnalysis(session.id, file, CONTRACT_PROMPT, language);
      if (response.case_analysis) {
        setResult(response.case_analysis);
      } else {
        setError('Could not analyze the contract. The document may not contain enough legal content.');
      }
    } catch {
      setError('Failed to scan contract. Please try again.');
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
            <Shield className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Contract Risk Scanner</h1>
          <p className="text-gray-500 max-w-md mx-auto">
            Upload a contract or agreement and get AI-powered clause-by-clause risk analysis with Indian Contract Act compliance checks.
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
                <p className="font-semibold text-gray-700">Drop your contract PDF here</p>
                <p className="text-sm text-gray-400 mt-1">or click to browse (PDF, JPG, PNG up to 10MB)</p>
              </>
            )}
          </div>

          {error && (
            <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">
              <AlertCircle className="w-4 h-4 shrink-0" /> {error}
            </div>
          )}

          <button
            onClick={onSubmit} disabled={!file || loading}
            className="w-full flex items-center justify-center gap-2 px-6 py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-semibold rounded-xl hover:from-indigo-700 hover:to-purple-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-lg shadow-indigo-500/20 hover:shadow-xl active:scale-[0.98]"
          >
            <Shield className="w-5 h-5" /> Scan Contract
          </button>
        </div>
      )}

      {/* Loading */}
      {loading && <ProgressiveLoader />}

      {/* Results */}
      {result && <ContractResults analysis={result} />}

      {/* Disclaimer */}
      <p className="text-xs text-gray-400 text-center mt-8">
        This is AI-generated legal analysis, not legal advice. Please consult a qualified lawyer before signing any contract.
      </p>
    </div>
  );
}
