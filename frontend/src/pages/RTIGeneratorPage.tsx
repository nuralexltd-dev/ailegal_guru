import { useState } from 'react';
import {
  FileText, Loader2, Copy, Check, Download, Globe, Send, Info,
} from 'lucide-react';
import { useLanguageStore } from '../store/languageStore';
import { createChatSession, sendChatMessage } from '../services/api';
import { SUPPORTED_LANGUAGES } from '../i18n/config';
import jsPDF from 'jspdf';

const FEE_METHODS = [
  'Indian Postal Order',
  'Demand Draft',
  'Court Fee Stamp',
  'Online Payment',
  'Cash',
] as const;

const AUTHORITY_EXAMPLES = [
  'District Collector, Mumbai',
  'Municipal Commissioner, Delhi',
  'Chief Information Commissioner, New Delhi',
  'Sub-Divisional Magistrate, Pune',
];

interface FormData {
  applicantName: string;
  applicantAddress: string;
  authorityName: string;
  authorityAddress: string;
  informationSought: string;
  period: string;
  feeMethod: string;
  language: string;
}

const initialForm: FormData = {
  applicantName: '',
  applicantAddress: '',
  authorityName: '',
  authorityAddress: '',
  informationSought: '',
  period: '',
  feeMethod: FEE_METHODS[0],
  language: '',
};

export default function RTIGeneratorPage() {
  const { language: appLanguage } = useLanguageStore();
  const [form, setForm] = useState<FormData>({ ...initialForm, language: appLanguage });
  const [loading, setLoading] = useState(false);
  const [generatedText, setGeneratedText] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const set = (field: keyof FormData) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => setForm(prev => ({ ...prev, [field]: e.target.value }));

  const isValid =
    form.applicantName.trim() &&
    form.applicantAddress.trim() &&
    form.authorityName.trim() &&
    form.authorityAddress.trim() &&
    form.informationSought.trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;

    setLoading(true);
    setError('');
    setGeneratedText('');

    try {
      const session = await createChatSession();

      const prompt = `Generate a formal RTI application under the Right to Information Act, 2005, Section 6(1). Format it as a proper application letter. Details: Applicant: ${form.applicantName}, Address: ${form.applicantAddress}, To: ${form.authorityName}, Authority Address: ${form.authorityAddress}, Information Sought: ${form.informationSought}, Period: ${form.period || 'Not specified'}, Fee: ${form.feeMethod}. Include: subject line, reference to RTI Act 2005, Section 6(1), all required fields, place for date and signature.`;

      const resp = await sendChatMessage(session.id, prompt, form.language);
      setGeneratedText(resp.message.content);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to generate RTI application. Please try again.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadPDF = () => {
    const doc = new jsPDF();
    const margin = 20;
    const pageWidth = doc.internal.pageSize.getWidth() - margin * 2;
    const lineHeight = 7;
    let y = margin;

    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('RTI Application', margin, y);
    y += lineHeight * 2;

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');

    const lines = doc.splitTextToSize(generatedText, pageWidth);
    for (const line of lines) {
      if (y > doc.internal.pageSize.getHeight() - margin) {
        doc.addPage();
        y = margin;
      }
      doc.text(line, margin, y);
      y += lineHeight;
    }

    doc.save('RTI_Application.pdf');
  };

  const handleReset = () => {
    setGeneratedText('');
    setError('');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-white to-orange-50 py-8 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-100 mb-4">
            <FileText className="w-8 h-8 text-amber-700" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900">RTI Application Generator</h1>
          <p className="mt-2 text-gray-600 max-w-lg mx-auto">
            Generate a formal Right to Information application under the RTI Act, 2005, Section 6(1).
            Fill in the details below and get a ready-to-submit application.
          </p>
        </div>

        {!generatedText ? (
          /* ── Form ── */
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6 md:p-8 space-y-6">
            {/* Applicant Info */}
            <fieldset className="space-y-4">
              <legend className="text-lg font-semibold text-gray-800 flex items-center gap-2 mb-1">
                <span className="w-6 h-6 rounded-full bg-amber-100 text-amber-700 text-xs font-bold flex items-center justify-center">1</span>
                Applicant Details
              </legend>

              <div>
                <label htmlFor="applicantName" className="block text-sm font-medium text-gray-700 mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="applicantName"
                  type="text"
                  value={form.applicantName}
                  onChange={set('applicantName')}
                  placeholder="e.g. Rajesh Kumar Sharma"
                  className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition-shadow"
                  required
                />
              </div>

              <div>
                <label htmlFor="applicantAddress" className="block text-sm font-medium text-gray-700 mb-1">
                  Address <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="applicantAddress"
                  value={form.applicantAddress}
                  onChange={set('applicantAddress')}
                  rows={3}
                  placeholder="Full postal address including pin code"
                  className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition-shadow resize-none"
                  required
                />
              </div>
            </fieldset>

            {/* Authority Info */}
            <fieldset className="space-y-4">
              <legend className="text-lg font-semibold text-gray-800 flex items-center gap-2 mb-1">
                <span className="w-6 h-6 rounded-full bg-amber-100 text-amber-700 text-xs font-bold flex items-center justify-center">2</span>
                Public Authority
              </legend>

              <div>
                <label htmlFor="authorityName" className="block text-sm font-medium text-gray-700 mb-1">
                  Authority / Officer Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="authorityName"
                  type="text"
                  value={form.authorityName}
                  onChange={set('authorityName')}
                  placeholder="e.g. District Collector, Mumbai"
                  className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition-shadow"
                  required
                />
                <div className="mt-1.5 flex items-start gap-1.5 text-xs text-gray-500">
                  <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <span>
                    Examples: {AUTHORITY_EXAMPLES.join(' | ')}
                  </span>
                </div>
              </div>

              <div>
                <label htmlFor="authorityAddress" className="block text-sm font-medium text-gray-700 mb-1">
                  Authority Address <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="authorityAddress"
                  value={form.authorityAddress}
                  onChange={set('authorityAddress')}
                  rows={3}
                  placeholder="Office address of the public authority"
                  className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition-shadow resize-none"
                  required
                />
              </div>
            </fieldset>

            {/* RTI Details */}
            <fieldset className="space-y-4">
              <legend className="text-lg font-semibold text-gray-800 flex items-center gap-2 mb-1">
                <span className="w-6 h-6 rounded-full bg-amber-100 text-amber-700 text-xs font-bold flex items-center justify-center">3</span>
                Information Request
              </legend>

              <div>
                <label htmlFor="informationSought" className="block text-sm font-medium text-gray-700 mb-1">
                  Information Sought <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="informationSought"
                  value={form.informationSought}
                  onChange={set('informationSought')}
                  rows={5}
                  placeholder="Describe in detail the information you wish to obtain under the RTI Act. Be as specific as possible."
                  className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition-shadow resize-none"
                  required
                />
              </div>

              <div>
                <label htmlFor="period" className="block text-sm font-medium text-gray-700 mb-1">
                  Period / Date Range <span className="text-gray-400 font-normal">(optional)</span>
                </label>
                <input
                  id="period"
                  type="text"
                  value={form.period}
                  onChange={set('period')}
                  placeholder="e.g. January 2024 to December 2025"
                  className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition-shadow"
                />
              </div>
            </fieldset>

            {/* Fee & Language */}
            <fieldset className="space-y-4">
              <legend className="text-lg font-semibold text-gray-800 flex items-center gap-2 mb-1">
                <span className="w-6 h-6 rounded-full bg-amber-100 text-amber-700 text-xs font-bold flex items-center justify-center">4</span>
                Preferences
              </legend>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="feeMethod" className="block text-sm font-medium text-gray-700 mb-1">
                    Fee Payment Method
                  </label>
                  <select
                    id="feeMethod"
                    value={form.feeMethod}
                    onChange={set('feeMethod')}
                    className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm bg-white focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition-shadow"
                  >
                    {FEE_METHODS.map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="language" className="block text-sm font-medium text-gray-700 mb-1">
                    <Globe className="w-3.5 h-3.5 inline mr-1" />
                    Application Language
                  </label>
                  <select
                    id="language"
                    value={form.language}
                    onChange={set('language')}
                    className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm bg-white focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition-shadow"
                  >
                    {SUPPORTED_LANGUAGES.map(l => (
                      <option key={l.code} value={l.code}>
                        {l.nativeName} ({l.name})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </fieldset>

            {/* Error */}
            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={!isValid || loading}
              className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-white font-semibold bg-amber-600 hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-md hover:shadow-lg"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Generating RTI Application...
                </>
              ) : (
                <>
                  <Send className="w-5 h-5" />
                  Generate RTI Application
                </>
              )}
            </button>
          </form>
        ) : (
          /* ── Result Preview ── */
          <div className="space-y-4">
            <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
              {/* Result Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-amber-50 to-orange-50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
                    <FileText className="w-5 h-5 text-amber-700" />
                  </div>
                  <div>
                    <h2 className="font-semibold text-gray-900">RTI Application</h2>
                    <p className="text-xs text-gray-500">Generated under RTI Act, 2005 - Section 6(1)</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-600 hover:text-gray-800 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    {copied ? (
                      <><Check className="w-3.5 h-3.5 text-emerald-500" /> Copied</>
                    ) : (
                      <><Copy className="w-3.5 h-3.5" /> Copy</>
                    )}
                  </button>
                  <button
                    onClick={handleDownloadPDF}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" /> Download PDF
                  </button>
                </div>
              </div>

              {/* Generated Text */}
              <div className="px-6 py-5">
                <pre className="whitespace-pre-wrap text-sm text-gray-800 font-sans leading-relaxed">
                  {generatedText}
                </pre>
              </div>
            </div>

            {/* Generate Another */}
            <button
              onClick={handleReset}
              className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-amber-700 font-semibold bg-amber-50 hover:bg-amber-100 border border-amber-200 transition-colors"
            >
              <FileText className="w-5 h-5" />
              Generate Another Application
            </button>
          </div>
        )}

        {/* Disclaimer */}
        <p className="mt-6 text-center text-xs text-gray-400 max-w-lg mx-auto">
          This RTI application is generated using AI and is intended for reference purposes.
          Please review and verify all details before submitting to the concerned public authority.
        </p>
      </div>
    </div>
  );
}
