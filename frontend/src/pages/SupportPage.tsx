import { Mail, MessageSquare, HelpCircle, ChevronDown, ChevronUp, Phone, Globe } from 'lucide-react';
import { useState } from 'react';

const faqs = [
  {
    q: 'Is AI Legal Guru a substitute for a lawyer?',
    a: 'No. AI Legal Guru provides AI-generated legal information only, not legal advice. Always consult a qualified lawyer for your specific legal situation.',
  },
  {
    q: 'How accurate is the AI legal analysis?',
    a: 'Our AI uses OpenAI\'s GPT-4o-mini model combined with a database of 1,239+ Indian legal sections across 8 law codes. While it provides well-researched information with section references, AI-generated content may contain errors. Always verify with a legal professional.',
  },
  {
    q: 'What data is shared with AI?',
    a: 'Only your message text, uploaded document content, and language preference are sent to OpenAI for processing. Your name, email, account details, and device information are never shared. See our Privacy Policy for full details.',
  },
  {
    q: 'Which Indian laws does the platform cover?',
    a: 'We cover BNS (Bharatiya Nyaya Sanhita), IPC (Indian Penal Code), Constitution of India, MVA (Motor Vehicles Act), CrPC (Code of Criminal Procedure), BNSS, TPA (Transfer of Property Act), and RERA.',
  },
  {
    q: 'How many languages are supported?',
    a: 'We support 11 Indian languages: Hindi, Bengali, Telugu, Marathi, Tamil, Gujarati, Kannada, Malayalam, Punjabi, Odia, and Urdu — plus English.',
  },
  {
    q: 'How do I delete my account?',
    a: 'Go to Profile → Delete Account. This will permanently delete your account, chat history, bookmarks, and all associated data. This action cannot be undone.',
  },
  {
    q: 'Is the AI Case Analysis feature free?',
    a: 'Yes, all features including AI Case Analysis, chat, document verification, and legal search are currently free to use.',
  },
  {
    q: 'Can I use the app without creating an account?',
    a: 'Yes, you can use AI Chat, Legal Search, and Case Analysis without an account. An account is required for features like bookmarks, chat history sync, lawyer directory, and document templates.',
  },
];

function FAQItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-gray-50 transition-colors">
        <span className="text-sm font-semibold text-gray-800 pr-4">{q}</span>
        {open ? <ChevronUp className="w-4 h-4 text-gray-400 shrink-0" /> : <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />}
      </button>
      {open && (
        <div className="px-5 pb-4 border-t border-gray-100">
          <p className="text-sm text-gray-600 leading-relaxed mt-3">{a}</p>
        </div>
      )}
    </div>
  );
}

export default function SupportPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      {/* Header */}
      <div className="text-center mb-10">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 mb-4 shadow-lg shadow-amber-500/20">
          <HelpCircle className="w-7 h-7 text-white" />
        </div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Support</h1>
        <p className="text-gray-500 max-w-md mx-auto">
          Need help? Find answers below or reach out to our team.
        </p>
      </div>

      {/* Contact Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-12">
        <a href="mailto:support@xappy.io" className="flex flex-col items-center gap-3 p-6 bg-white border border-gray-200 rounded-2xl shadow-sm hover:shadow-md hover:border-amber-300 transition-all group">
          <div className="w-12 h-12 rounded-xl bg-amber-50 flex items-center justify-center group-hover:bg-amber-100 transition-colors">
            <Mail className="w-6 h-6 text-amber-600" />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-gray-800">Email Us</p>
            <p className="text-xs text-amber-600 mt-0.5">support@xappy.io</p>
          </div>
        </a>

        <a href="https://ailegalguru.xappy.io/chat" className="flex flex-col items-center gap-3 p-6 bg-white border border-gray-200 rounded-2xl shadow-sm hover:shadow-md hover:border-amber-300 transition-all group">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center group-hover:bg-emerald-100 transition-colors">
            <MessageSquare className="w-6 h-6 text-emerald-600" />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-gray-800">AI Chat</p>
            <p className="text-xs text-emerald-600 mt-0.5">Ask legal questions</p>
          </div>
        </a>

        <a href="https://ailegalguru.xappy.io" className="flex flex-col items-center gap-3 p-6 bg-white border border-gray-200 rounded-2xl shadow-sm hover:shadow-md hover:border-amber-300 transition-all group">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 flex items-center justify-center group-hover:bg-indigo-100 transition-colors">
            <Globe className="w-6 h-6 text-indigo-600" />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-gray-800">Website</p>
            <p className="text-xs text-indigo-600 mt-0.5">ailegalguru.xappy.io</p>
          </div>
        </a>
      </div>

      {/* FAQ */}
      <div className="mb-12">
        <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
          <HelpCircle className="w-5 h-5 text-amber-600" />
          Frequently Asked Questions
        </h2>
        <div className="space-y-3">
          {faqs.map((faq, i) => (
            <FAQItem key={i} q={faq.q} a={faq.a} />
          ))}
        </div>
      </div>

      {/* App Info */}
      <div className="bg-gray-50 border border-gray-200 rounded-2xl p-6">
        <h3 className="text-sm font-bold text-gray-800 mb-3">App Information</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-gray-600">
          <p><span className="font-medium text-gray-700">App Name:</span> AI Legal Guru</p>
          <p><span className="font-medium text-gray-700">Developer:</span> Xappy Technologies</p>
          <p><span className="font-medium text-gray-700">Legal Database:</span> 1,239 sections across 8 law codes</p>
          <p><span className="font-medium text-gray-700">Languages:</span> English + 11 Indian languages</p>
          <p><span className="font-medium text-gray-700">AI Model:</span> OpenAI GPT-4o-mini</p>
          <p>
            <span className="font-medium text-gray-700">Privacy Policy:</span>{' '}
            <a href="/privacy-policy" className="text-amber-600 hover:text-amber-700 underline">View</a>
          </p>
        </div>
      </div>

      <p className="text-xs text-gray-400 text-center mt-8">
        AI Legal Guru provides legal information only, not legal advice. Always consult a qualified lawyer.
      </p>
    </div>
  );
}
