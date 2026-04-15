import { Link } from 'react-router-dom';
import { Scale } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function Footer() {
  const { t } = useTranslation('common');

  return (
    <footer className="bg-gray-900 text-gray-400 mt-auto">
      <div className="max-w-7xl mx-auto px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-8 h-8 bg-gradient-to-br from-brand-500 to-brand-700 rounded-lg flex items-center justify-center">
                <Scale className="w-4 h-4 text-white" />
              </div>
              <span className="font-serif font-bold text-lg text-white">{t('appName')}</span>
            </div>
            <p className="text-sm leading-relaxed max-w-sm">{t('disclaimer.platformDisclaimer')}</p>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-white font-semibold text-sm mb-3">{t('footer.quickLinks')}</h4>
            <ul className="space-y-2">
              {[
                { to: '/legal', label: t('footer.legalKnowledgeBase') },
                { to: '/chat', label: t('footer.aiLegalChat') },
                { to: '/lawyers', label: t('footer.findLawyer') },
                { to: '/documents', label: t('footer.documentTemplates') },
              ].map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="text-sm text-gray-400 hover:text-brand-400 transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h4 className="text-white font-semibold text-sm mb-3">{t('footer.legalCodes')}</h4>
            <ul className="space-y-2">
              {[
                { to: '/legal?law_code=BNS', label: t('footer.bns2023') },
                { to: '/legal?law_code=IPC', label: t('footer.ipc1860') },
                { to: '/legal?law_code=CONSTITUTION', label: t('footer.constitution') },
              ].map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="text-sm text-gray-400 hover:text-brand-400 transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t border-gray-800 mt-8 pt-6 flex flex-col sm:flex-row justify-between items-center gap-3">
          <p className="text-xs">{t('footer.copyright', { year: new Date().getFullYear() })}</p>
          <div className="flex items-center gap-4">
            <Link to="/privacy-policy" className="text-xs text-gray-500 hover:text-brand-400 transition-colors">
              Privacy Policy
            </Link>
            <p className="text-xs text-gray-500">{t('footer.itRules')}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
