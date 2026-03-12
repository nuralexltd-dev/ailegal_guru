import { useState, useRef, useEffect } from 'react';
import { Globe, Check } from 'lucide-react';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '../../i18n/config';
import { useLanguageStore } from '../../store/languageStore';

export default function LanguageSelector() {
  const { language, setLanguage } = useLanguageStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handle = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, []);

  const current = SUPPORTED_LANGUAGES.find(l => l.code === language);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-600 hover:text-brand-700 hover:bg-brand-50/60 rounded-xl transition-all"
        aria-label="Select language"
      >
        <Globe className="w-4 h-4" />
        <span className="hidden sm:inline">{current?.nativeName}</span>
      </button>

      {open && (
        <div className="absolute end-0 top-full mt-2 w-56 bg-white border border-gray-200 rounded-xl shadow-xl max-h-80 overflow-auto animate-fade-in z-50">
          {SUPPORTED_LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              onClick={() => { setLanguage(lang.code as LanguageCode); setOpen(false); }}
              className={`w-full text-start px-4 py-2.5 text-sm flex items-center justify-between hover:bg-brand-50 transition-colors ${language === lang.code ? 'bg-brand-50 text-brand-700 font-medium' : 'text-gray-700'}`}
            >
              <span>
                <span className="font-medium">{lang.nativeName}</span>
                <span className="text-gray-400 ms-2 text-xs">{lang.name}</span>
              </span>
              {language === lang.code && <Check className="w-4 h-4 text-brand-600" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
