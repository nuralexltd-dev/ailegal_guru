import { useState, useEffect } from 'react';
import {
  Scale, Loader2, Check, Copy, Download, AlertTriangle, X,
  ChevronDown, FileText, Users, Target, Gavel,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLanguageStore } from '../store/languageStore';
import { createChatSession, sendChatMessage } from '../services/api';

/* ═══════════════════════════════════════════
   CONSTANTS
   ═══════════════════════════════════════════ */

const CASE_TYPES = [
  'Criminal', 'Civil', 'Consumer', 'Family', 'Property', 'Labour', 'Constitutional',
] as const;

const HEARING_STAGES = [
  'First Hearing', 'Admission', 'Evidence', 'Arguments', 'Cross-Examination',
  'Final Arguments', 'Bail Hearing', 'Interim Application',
] as const;

const POSITIONS = [
  'Petitioner', 'Respondent', 'Prosecution', 'Defence',
] as const;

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

function PdfDownloadBtn({ title, content }: { title: string; content: string }) {
  return (
    <button
      onClick={() => {
        import('jspdf').then(({ jsPDF }) => {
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
          addText('AI LEGAL GURU — COURTROOM SCRIPT', 16, true);
          y += 2;
          addText(`Generated: ${new Date().toLocaleDateString()}`, 9);
          y += 6;
          addText(content, 10);
          doc.setFontSize(8); doc.setTextColor(150);
          doc.text('This is AI-generated content, not legal advice. Consult a qualified lawyer.', 20, 290);
          doc.save('courtroom_script.pdf');
        });
      }}
      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-purple-600 rounded-lg hover:opacity-90 transition-all"
    >
      <Download className="w-3 h-3" /> Download PDF
    </button>
  );
}

/* ═══════════════════════════════════════════
   SELECT COMPONENT
   ═══════════════════════════════════════════ */

function SelectField({ label, icon, value, onChange, options, placeholder }: {
  label: string;
  icon: React.ReactNode;
  value: string;
  onChange: (v: string) => void;
  options: readonly string[];
  placeholder: string;
}) {
  return (
    <div>
      <label className="text-xs font-semibold text-gray-600 mb-1.5 flex items-center gap-1.5 uppercase tracking-wider">
        {icon} {label}
      </label>
      <div className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full appearance-none px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 transition-all pr-10"
        >
          <option value="">{placeholder}</option>
          {options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
        </select>
        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   PROGRESSIVE LOADING
   ═══════════════════════════════════════════ */

const LOADING_STEPS = [
  { icon: '📋', label: 'Understanding case context...' },
  { icon: '⚖️', label: 'Identifying applicable legal provisions...' },
  { icon: '🏛️', label: 'Structuring courtroom arguments...' },
  { icon: '🗣️', label: 'Drafting opening statement...' },
  { icon: '🛡️', label: 'Preparing objection responses...' },
  { icon: '📜', label: 'Finalizing courtroom script...' },
];

function ProgressiveLoader() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => {
      setStep(s => s < LOADING_STEPS.length - 1 ? s + 1 : s);
    }, 3500);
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
   SCRIPT RESULT DISPLAY
   ═══════════════════════════════════════════ */

function ScriptResult({ script, formData, onReset }: {
  script: string;
  formData: { caseType: string; hearingStage: string; position: string };
  onReset: () => void;
}) {
  return (
    <div className="space-y-5 animate-message-in">
      {/* Top actions */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={onReset}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-gray-600 bg-gray-50 border border-gray-200 rounded-xl hover:bg-gray-100 transition-colors"
        >
          <FileText className="w-4 h-4" /> New Script
        </button>
        <PdfDownloadBtn title="Courtroom Script" content={script} />
        <CopyBtn text={script} />
      </div>

      {/* Meta tags */}
      <div className="flex flex-wrap gap-2">
        {formData.caseType && (
          <span className="px-2.5 py-1 text-xs font-bold uppercase tracking-wider bg-indigo-100 text-indigo-700 rounded-full">
            {formData.caseType}
          </span>
        )}
        {formData.hearingStage && (
          <span className="px-2.5 py-1 text-xs font-bold uppercase tracking-wider bg-purple-100 text-purple-700 rounded-full">
            {formData.hearingStage}
          </span>
        )}
        {formData.position && (
          <span className="px-2.5 py-1 text-xs font-bold uppercase tracking-wider bg-emerald-100 text-emerald-700 rounded-full">
            {formData.position}
          </span>
        )}
      </div>

      {/* Script content */}
      <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100 bg-gradient-to-r from-indigo-50/50 to-purple-50/50">
          <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
            <Scale className="w-4 h-4 text-indigo-600" /> Courtroom Script
          </h3>
          <div className="flex gap-2">
            <CopyBtn text={script} />
            <PdfDownloadBtn title="Courtroom Script" content={script} />
          </div>
        </div>
        <div className="p-6 max-h-[70vh] overflow-y-auto">
          <div className="prose prose-sm max-w-none text-gray-700 leading-relaxed whitespace-pre-wrap font-[Georgia,serif]">
            {script}
          </div>
        </div>
      </div>

      {/* Disclaimer inside result */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
        <p className="text-xs text-amber-700 flex items-start gap-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          This script is AI-generated and for reference only. Review and customize it with a qualified advocate before using in court. Legal proceedings require professional judgment based on specific case circumstances.
        </p>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   MAIN PAGE
   ═══════════════════════════════════════════ */

export default function CourtroomScriptPage() {
  const { t } = useTranslation('common');
  const language = useLanguageStore((s) => s.language);

  const [caseType, setCaseType] = useState('');
  const [hearingStage, setHearingStage] = useState('');
  const [caseFacts, setCaseFacts] = useState('');
  const [position, setPosition] = useState('');
  const [reliefSought, setReliefSought] = useState('');

  const [loading, setLoading] = useState(false);
  const [script, setScript] = useState('');
  const [error, setError] = useState('');

  const canSubmit = caseType && hearingStage && caseFacts.trim() && position;

  const onSubmit = async () => {
    if (!canSubmit || loading) return;
    setLoading(true); setError(''); setScript('');
    try {
      const session = await createChatSession();
      const prompt = [
        `Case Type: ${caseType}`,
        `Hearing Stage: ${hearingStage}`,
        `My Position: ${position}`,
        reliefSought ? `Key Relief Sought: ${reliefSought}` : '',
        '',
        `Case Facts:`,
        caseFacts,
        '',
        'Generate a courtroom script for this hearing. Include: opening statement, key arguments with section references, anticipated objections and responses, closing remarks. Format it as a ready-to-use script that a lawyer can follow in court.',
      ].filter(Boolean).join('\n');

      const response = await sendChatMessage(session.id, prompt, language);
      const content = response.message?.content;
      if (content) {
        setScript(content);
      } else {
        setError('Could not generate the courtroom script. Please try again with more details.');
      }
    } catch {
      setError('Failed to generate script. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const onReset = () => {
    setScript('');
    setError('');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      {/* Header */}
      {!script && !loading && (
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 mb-4 shadow-lg shadow-indigo-500/20">
            <Scale className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Courtroom Script Generator</h1>
          <p className="text-gray-500 max-w-lg mx-auto">
            Generate a ready-to-use courtroom script with opening statements, arguments, objection responses, and closing remarks tailored to your hearing.
          </p>
        </div>
      )}

      {/* Form */}
      {!script && !loading && (
        <div className="max-w-2xl mx-auto space-y-5">
          {/* Row: Case Type + Hearing Stage */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="Case Type"
              icon={<Gavel className="w-3.5 h-3.5" />}
              value={caseType}
              onChange={setCaseType}
              options={CASE_TYPES}
              placeholder="Select case type..."
            />
            <SelectField
              label="Hearing Stage"
              icon={<Scale className="w-3.5 h-3.5" />}
              value={hearingStage}
              onChange={setHearingStage}
              options={HEARING_STAGES}
              placeholder="Select hearing stage..."
            />
          </div>

          {/* Position */}
          <SelectField
            label="Your Position"
            icon={<Users className="w-3.5 h-3.5" />}
            value={position}
            onChange={setPosition}
            options={POSITIONS}
            placeholder="Select your position..."
          />

          {/* Case Facts */}
          <div>
            <label className="text-xs font-semibold text-gray-600 mb-1.5 flex items-center gap-1.5 uppercase tracking-wider">
              <FileText className="w-3.5 h-3.5" /> Case Facts
            </label>
            <textarea
              value={caseFacts}
              onChange={(e) => setCaseFacts(e.target.value)}
              placeholder="Describe the case facts, background, and key events relevant to this hearing..."
              rows={5}
              className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 transition-all placeholder:text-gray-400 resize-none leading-relaxed"
            />
            <p className="text-xs text-gray-400 mt-1 text-right">{caseFacts.length} characters</p>
          </div>

          {/* Relief Sought */}
          <div>
            <label className="text-xs font-semibold text-gray-600 mb-1.5 flex items-center gap-1.5 uppercase tracking-wider">
              <Target className="w-3.5 h-3.5" /> Key Relief Sought <span className="font-normal text-gray-400">(optional)</span>
            </label>
            <input
              type="text"
              value={reliefSought}
              onChange={(e) => setReliefSought(e.target.value)}
              placeholder="e.g., Regular bail, Injunction, Compensation of Rs 5 lakhs..."
              className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 transition-all placeholder:text-gray-400"
            />
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
            </div>
          )}

          {/* Submit */}
          <button
            onClick={onSubmit}
            disabled={!canSubmit || loading}
            className="w-full flex items-center justify-center gap-2 px-6 py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-semibold rounded-xl hover:from-indigo-700 hover:to-purple-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-lg shadow-indigo-500/20 hover:shadow-xl active:scale-[0.98]"
          >
            <Scale className="w-5 h-5" /> Generate Courtroom Script
          </button>

          {/* Hint */}
          <div className="bg-indigo-50/50 border border-indigo-100 rounded-xl p-4">
            <p className="text-xs text-indigo-600 leading-relaxed">
              <strong>Tip:</strong> The more detailed your case facts, the better the script. Include dates, party names, specific incidents, and any prior court orders for the most effective courtroom preparation.
            </p>
          </div>
        </div>
      )}

      {/* Loading */}
      {loading && <ProgressiveLoader />}

      {/* Results */}
      {script && (
        <ScriptResult
          script={script}
          formData={{ caseType, hearingStage, position }}
          onReset={onReset}
        />
      )}

      {/* Disclaimer */}
      <p className="text-xs text-gray-400 text-center mt-8">
        This is AI-generated content, not legal advice. Please consult a qualified advocate before using any script in court proceedings.
      </p>
    </div>
  );
}
