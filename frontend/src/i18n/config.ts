import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import HttpBackend from 'i18next-http-backend';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', name: 'English', nativeName: 'English', dir: 'ltr' as const },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', dir: 'ltr' as const },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', dir: 'ltr' as const },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', dir: 'ltr' as const },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', dir: 'ltr' as const },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', dir: 'ltr' as const },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', dir: 'ltr' as const },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', dir: 'ltr' as const },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', dir: 'ltr' as const },
  { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', dir: 'ltr' as const },
  { code: 'or', name: 'Odia', nativeName: 'ଓଡ଼ିଆ', dir: 'ltr' as const },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', dir: 'rtl' as const },
] as const;

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code'];

export const NS = ['common', 'home', 'legal', 'chat', 'lawyers', 'documents', 'auth'] as const;

i18n
  .use(HttpBackend)
  .use(initReactI18next)
  .init({
    fallbackLng: 'en',
    defaultNS: 'common',
    ns: [...NS],
    interpolation: { escapeValue: false },
    backend: {
      loadPath: '/locales/{{lng}}/{{ns}}.json',
    },
    react: {
      useSuspense: true,
    },
  });

export default i18n;
