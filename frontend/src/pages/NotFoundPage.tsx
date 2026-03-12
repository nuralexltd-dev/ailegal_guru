import { Link } from 'react-router-dom';
import { Home, ArrowLeft, Scale } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function NotFoundPage() {
  const { t } = useTranslation('common');

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <div className="text-center max-w-md animate-fade-in">
        <div className="w-20 h-20 rounded-3xl bg-brand-100 flex items-center justify-center mx-auto mb-6">
          <Scale className="w-10 h-10 text-brand-600" />
        </div>
        <h1 className="text-6xl font-bold text-gray-200 mb-2">{t('notFound.code')}</h1>
        <h2 className="text-xl font-semibold text-gray-800 mb-2">{t('notFound.title')}</h2>
        <p className="text-gray-500 mb-8">{t('notFound.description')}</p>
        <div className="flex flex-col sm:flex-row justify-center gap-3">
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 bg-brand-600 text-white px-6 py-3 rounded-xl font-medium hover:bg-brand-700 transition-colors"
          >
            <Home className="w-4 h-4" /> {t('notFound.goHome')}
          </Link>
          <button
            onClick={() => window.history.back()}
            className="inline-flex items-center justify-center gap-2 border border-gray-300 text-gray-700 px-6 py-3 rounded-xl font-medium hover:bg-gray-50 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> {t('notFound.goBack')}
          </button>
        </div>
      </div>
    </div>
  );
}
