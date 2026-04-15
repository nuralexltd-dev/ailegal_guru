import { useState, useMemo } from 'react';
import {
  Clock, Calendar, AlertTriangle, CheckCircle2, Info,
  Scale, ChevronDown, Timer, BookOpen, ArrowLeft,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

/* ═══════════════════════════════════════════
   LIMITATION PERIOD DATA
   ═══════════════════════════════════════════ */

interface LimitationEntry {
  label: string;
  days: number;
  act: string;
  section: string;
  category: 'civil' | 'criminal' | 'consumer' | 'appeal' | 'property';
}

const LIMITATION_DATA: LimitationEntry[] = [
  { label: 'Civil Suit (General)', days: 1095, act: 'Limitation Act, 1963', section: 'Article 113', category: 'civil' },
  { label: 'Recovery of Money / Debt', days: 1095, act: 'Limitation Act, 1963', section: 'Article 22', category: 'civil' },
  { label: 'Specific Performance', days: 1095, act: 'Limitation Act, 1963', section: 'Article 54', category: 'civil' },
  { label: 'Cheque Bounce (NI Act 138)', days: 365, act: 'Negotiable Instruments Act, 1881', section: 'Section 142(b)', category: 'criminal' },
  { label: 'Consumer Complaint', days: 730, act: 'Consumer Protection Act, 2019', section: 'Section 69(1)', category: 'consumer' },
  { label: 'RERA Complaint', days: 365, act: 'RERA, 2016', section: 'Section 31(1)', category: 'consumer' },
  { label: 'Motor Accident Claim', days: 180, act: 'Motor Vehicles Act, 1988', section: 'Section 166(3)', category: 'civil' },
  { label: 'Criminal Complaint', days: 1095, act: 'Bharatiya Nagarik Suraksha Sanhita, 2023', section: 'Section 468', category: 'criminal' },
  { label: 'Appeal to High Court', days: 90, act: 'Limitation Act, 1963', section: 'Article 116', category: 'appeal' },
  { label: 'Appeal to District Court', days: 30, act: 'Limitation Act, 1963', section: 'Article 116', category: 'appeal' },
  { label: 'Revision Petition', days: 90, act: 'Limitation Act, 1963', section: 'Article 131', category: 'appeal' },
  { label: 'Review Application', days: 30, act: 'Limitation Act, 1963', section: 'Article 114', category: 'appeal' },
  { label: 'Suit for Possession of Immovable Property', days: 4380, act: 'Limitation Act, 1963', section: 'Article 65', category: 'property' },
  { label: 'Suit for Partition', days: 4380, act: 'Limitation Act, 1963', section: 'Article 110', category: 'property' },
];

const CATEGORY_LABELS: Record<string, string> = {
  civil: 'Civil',
  criminal: 'Criminal',
  consumer: 'Consumer / Regulatory',
  appeal: 'Appeals & Revisions',
  property: 'Property',
};

/* ═══════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════ */

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function diffDays(a: Date, b: Date): number {
  return Math.ceil((a.getTime() - b.getTime()) / (1000 * 60 * 60 * 24));
}

function formatDate(d: Date): string {
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDays(days: number): string {
  if (days >= 365) {
    const years = Math.floor(days / 365);
    const rem = days % 365;
    const months = Math.floor(rem / 30);
    return years + (years === 1 ? ' year' : ' years') + (months > 0 ? `, ${months} month${months > 1 ? 's' : ''}` : '');
  }
  if (days >= 30) {
    const months = Math.floor(days / 30);
    const rem = days % 30;
    return months + (months === 1 ? ' month' : ' months') + (rem > 0 ? `, ${rem} day${rem > 1 ? 's' : ''}` : '');
  }
  return days + (days === 1 ? ' day' : ' days');
}

/* ═══════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════ */

export default function LimitationCalculatorPage() {
  const navigate = useNavigate();
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);
  const [causeDate, setCauseDate] = useState<string>('');
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const selected = selectedIndex >= 0 ? LIMITATION_DATA[selectedIndex] : null;

  const result = useMemo(() => {
    if (!selected || !causeDate) return null;
    const cause = new Date(causeDate + 'T00:00:00');
    if (isNaN(cause.getTime())) return null;
    const endDate = addDays(cause, selected.days);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const daysRemaining = diffDays(endDate, today);
    const totalDays = selected.days;
    const elapsed = totalDays - daysRemaining;
    const progress = Math.min(100, Math.max(0, (elapsed / totalDays) * 100));
    return { endDate, daysRemaining, progress, totalDays };
  }, [selected, causeDate]);

  const urgency: 'expired' | 'red' | 'amber' | 'green' =
    result === null ? 'green'
      : result.daysRemaining <= 0 ? 'expired'
      : result.daysRemaining <= 7 ? 'red'
      : result.daysRemaining <= 30 ? 'amber'
      : 'green';

  const urgencyConfig = {
    expired: { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700', bar: 'bg-red-500', badge: 'bg-red-100 text-red-800', label: 'Expired' },
    red: { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700', bar: 'bg-red-500', badge: 'bg-red-100 text-red-800', label: 'Urgent' },
    amber: { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700', bar: 'bg-amber-500', badge: 'bg-amber-100 text-amber-800', label: 'Approaching' },
    green: { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-700', bar: 'bg-emerald-500', badge: 'bg-emerald-100 text-emerald-800', label: 'Within Time' },
  };

  const uc = urgencyConfig[urgency];

  /* group dropdown items by category */
  const grouped = LIMITATION_DATA.reduce<Record<string, { entry: LimitationEntry; idx: number }[]>>((acc, entry, idx) => {
    (acc[entry.category] ??= []).push({ entry, idx });
    return acc;
  }, {});

  return (
    <div className="min-h-screen bg-gray-50">
      {/* ── Header ── */}
      <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-700 text-white">
        <div className="max-w-3xl mx-auto px-4 py-8 sm:py-10">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-1.5 text-white/80 hover:text-white text-sm mb-4 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2.5 bg-white/15 rounded-xl backdrop-blur-sm">
              <Timer className="w-6 h-6" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Limitation Period Calculator</h1>
          </div>
          <p className="text-white/75 text-sm sm:text-base max-w-xl">
            Calculate the deadline for filing your case under Indian law. Select the case type and enter the date of cause of action.
          </p>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 -mt-4 pb-12">
        {/* ── Form Card ── */}
        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-5 sm:p-7 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-5 flex items-center gap-2">
            <Scale className="w-5 h-5 text-indigo-600" />
            Case Details
          </h2>

          <div className="grid sm:grid-cols-2 gap-5">
            {/* Case type dropdown */}
            <div className="relative">
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Case Type</label>
              <button
                type="button"
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="w-full flex items-center justify-between gap-2 bg-white border border-gray-300 rounded-xl px-4 py-3 text-left text-sm hover:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition-colors"
              >
                <span className={selected ? 'text-gray-900' : 'text-gray-400'}>
                  {selected ? selected.label : 'Select case type...'}
                </span>
                <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {dropdownOpen && (
                <div className="absolute z-20 mt-1.5 w-full bg-white border border-gray-200 rounded-xl shadow-xl max-h-72 overflow-y-auto">
                  {Object.entries(grouped).map(([cat, items]) => (
                    <div key={cat}>
                      <div className="px-3 py-1.5 text-[11px] font-semibold text-gray-400 uppercase tracking-wider bg-gray-50 sticky top-0">
                        {CATEGORY_LABELS[cat] ?? cat}
                      </div>
                      {items.map(({ entry, idx }) => (
                        <button
                          key={idx}
                          onClick={() => { setSelectedIndex(idx); setDropdownOpen(false); }}
                          className={`w-full text-left px-4 py-2.5 text-sm hover:bg-indigo-50 transition-colors ${idx === selectedIndex ? 'bg-indigo-50 text-indigo-700 font-medium' : 'text-gray-700'}`}
                        >
                          <span>{entry.label}</span>
                          <span className="ml-2 text-xs text-gray-400">({formatDays(entry.days)})</span>
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Date picker */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Date of Cause of Action</label>
              <div className="relative">
                <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                <input
                  type="date"
                  value={causeDate}
                  onChange={(e) => setCauseDate(e.target.value)}
                  className="w-full border border-gray-300 rounded-xl pl-10 pr-4 py-3 text-sm text-gray-900 hover:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition-colors"
                />
              </div>
            </div>
          </div>

          {/* Selected case info pill */}
          {selected && (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-lg font-medium">
                <BookOpen className="w-3 h-3" />
                {selected.act}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-gray-100 text-gray-600 rounded-lg font-medium">
                {selected.section}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-gray-100 text-gray-600 rounded-lg font-medium">
                <Clock className="w-3 h-3" />
                {formatDays(selected.days)}
              </span>
            </div>
          )}
        </div>

        {/* ── Result Card ── */}
        {result && selected && (
          <div className={`rounded-2xl shadow-lg border ${uc.border} overflow-hidden mb-6`}>
            {/* Urgency banner */}
            <div className={`${uc.bg} px-5 sm:px-7 py-4 flex items-center justify-between`}>
              <div className="flex items-center gap-2">
                {urgency === 'expired' || urgency === 'red' ? (
                  <AlertTriangle className={`w-5 h-5 ${uc.text}`} />
                ) : (
                  <CheckCircle2 className={`w-5 h-5 ${uc.text}`} />
                )}
                <span className={`text-sm font-semibold ${uc.text}`}>
                  {urgency === 'expired' ? 'Limitation Period Has Expired' : `Status: ${uc.label}`}
                </span>
              </div>
              <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${uc.badge}`}>
                {urgency === 'expired' ? 'Expired' : `${result.daysRemaining} day${result.daysRemaining !== 1 ? 's' : ''} left`}
              </span>
            </div>

            <div className="bg-white px-5 sm:px-7 py-6">
              {/* Countdown */}
              <div className="text-center mb-6">
                {urgency === 'expired' ? (
                  <>
                    <div className="text-5xl sm:text-6xl font-extrabold text-red-600 tabular-nums">
                      {Math.abs(result.daysRemaining)}
                    </div>
                    <p className="text-sm text-red-500 mt-1 font-medium">days past the deadline</p>
                  </>
                ) : (
                  <>
                    <div className={`text-5xl sm:text-6xl font-extrabold tabular-nums ${uc.text}`}>
                      {result.daysRemaining}
                    </div>
                    <p className="text-sm text-gray-500 mt-1 font-medium">days remaining to file</p>
                  </>
                )}
              </div>

              {/* Progress bar */}
              <div className="mb-6">
                <div className="flex justify-between text-xs text-gray-500 mb-1.5">
                  <span>Cause of Action</span>
                  <span>Deadline</span>
                </div>
                <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ease-out ${uc.bar}`}
                    style={{ width: `${Math.min(result.progress, 100)}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-gray-400 mt-1.5">
                  <span>{formatDate(new Date(causeDate + 'T00:00:00'))}</span>
                  <span>{formatDate(result.endDate)}</span>
                </div>
              </div>

              {/* Details grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <DetailCard label="Limitation Period" value={formatDays(selected.days)} />
                <DetailCard label="Filing Deadline" value={formatDate(result.endDate)} />
                <DetailCard label="Applicable Act" value={selected.act} small />
                <DetailCard label="Section / Article" value={selected.section} />
              </div>
            </div>
          </div>
        )}

        {/* ── Empty state ── */}
        {!result && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
            <div className="mx-auto w-14 h-14 bg-indigo-50 rounded-2xl flex items-center justify-center mb-4">
              <Timer className="w-7 h-7 text-indigo-400" />
            </div>
            <h3 className="text-gray-800 font-semibold mb-1">Select a case type and date</h3>
            <p className="text-sm text-gray-500 max-w-sm mx-auto">
              Choose the type of case and enter the date of cause of action to calculate the limitation period deadline.
            </p>
          </div>
        )}

        {/* ── Condonation of Delay Note ── */}
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 sm:p-6 mt-6">
          <div className="flex gap-3">
            <Info className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-amber-800 mb-1.5">
                Condonation of Delay — Section 5, Limitation Act 1963
              </h3>
              <p className="text-sm text-amber-700 leading-relaxed">
                If the limitation period has expired, the court may still admit the case if the applicant can show
                <strong> sufficient cause</strong> for the delay. Under Section 5 of the Limitation Act, 1963, any appeal
                or application (other than an application under any of the provisions of Order XXI of the Code of Civil
                Procedure, 1908) may be admitted after the prescribed period if the appellant or applicant satisfies the
                court that there was sufficient cause for not preferring the appeal or making the application within such period.
              </p>
              <p className="text-xs text-amber-600 mt-2">
                Note: Section 5 does not apply to suits, only to appeals and applications. Consult a qualified lawyer for specific advice.
              </p>
            </div>
          </div>
        </div>

        {/* ── Disclaimer ── */}
        <p className="text-center text-xs text-gray-400 mt-6 px-4">
          This calculator provides general guidance based on the Limitation Act, 1963 and related statutes. Actual limitation periods
          may vary based on specific facts, applicable state amendments, and judicial interpretations. Always consult a qualified legal professional.
        </p>
      </div>

      {/* Click-away for dropdown */}
      {dropdownOpen && (
        <div className="fixed inset-0 z-10" onClick={() => setDropdownOpen(false)} />
      )}
    </div>
  );
}

/* ── Small detail card ── */
function DetailCard({ label, value, small }: { label: string; value: string; small?: boolean }) {
  return (
    <div className="bg-gray-50 rounded-xl p-3">
      <p className="text-[11px] text-gray-400 uppercase tracking-wide mb-0.5">{label}</p>
      <p className={`font-semibold text-gray-800 ${small ? 'text-xs' : 'text-sm'}`}>{value}</p>
    </div>
  );
}
