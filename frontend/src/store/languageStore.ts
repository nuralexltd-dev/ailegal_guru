import { create } from 'zustand';
import i18n from '../i18n/config';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '../i18n/config';
import { logCustomEvent, setAnalyticsUserProperties } from '../services/firebase';

interface LanguageState {
  language: LanguageCode;
  direction: 'ltr' | 'rtl';
  setLanguage: (code: LanguageCode) => void;
}

function getInitialLanguage(): LanguageCode {
  const stored = localStorage.getItem('app-language');
  if (stored && SUPPORTED_LANGUAGES.some(l => l.code === stored)) {
    return stored as LanguageCode;
  }
  return 'en';
}

function getDirection(code: LanguageCode): 'ltr' | 'rtl' {
  return SUPPORTED_LANGUAGES.find(l => l.code === code)?.dir ?? 'ltr';
}

const initialLang = getInitialLanguage();

export const useLanguageStore = create<LanguageState>((set) => ({
  language: initialLang,
  direction: getDirection(initialLang),
  setLanguage: (code) => {
    const dir = getDirection(code);
    localStorage.setItem('app-language', code);
    i18n.changeLanguage(code);
    document.documentElement.lang = code;
    document.documentElement.dir = dir;
    // GA4: Track language change and set user property for segmentation
    logCustomEvent('language_changed', { language: code });
    setAnalyticsUserProperties({ app_language: code });
    set({ language: code, direction: dir });
  },
}));

// Sync initial language on load
if (initialLang !== 'en') {
  i18n.changeLanguage(initialLang);
}
document.documentElement.lang = initialLang;
document.documentElement.dir = getDirection(initialLang);
