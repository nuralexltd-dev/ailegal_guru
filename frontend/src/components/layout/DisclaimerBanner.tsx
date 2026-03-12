import { AlertTriangle, X } from 'lucide-react';
import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

export default function DisclaimerBanner() {
  const { t } = useTranslation('common');
  const [visible, setVisible] = useState(() => !sessionStorage.getItem('disclaimerDismissed'));
  if (!visible) return null;

  const dismiss = () => {
    setVisible(false);
    sessionStorage.setItem('disclaimerDismissed', '1');
  };

  return (
    <div className="bg-gradient-to-r from-brand-50 to-amber-50 border-b border-brand-200/60">
      <div className="max-w-7xl mx-auto px-4 py-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-brand-800 text-xs sm:text-sm min-w-0">
          <AlertTriangle className="w-4 h-4 shrink-0 text-brand-600" />
          <span className="truncate sm:whitespace-normal">
            <Trans i18nKey="disclaimer.banner" ns="common">
              This platform provides <strong>legal information only</strong>, not legal advice. Always consult a qualified lawyer.
            </Trans>
          </span>
        </div>
        <button
          onClick={dismiss}
          className="shrink-0 p-1 text-brand-500 hover:text-brand-700 hover:bg-brand-100 rounded-lg transition-colors"
          aria-label={t('disclaimer.dismiss')}
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
