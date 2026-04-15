import { useState, useMemo } from 'react';
import { Calculator, IndianRupee, AlertTriangle, ChevronDown, Info, Scale, Building2, FileText } from 'lucide-react';

/* ═══════════════════════════════════════════
   TYPES & DATA
   ═══════════════════════════════════════════ */

type State = 'delhi' | 'maharashtra' | 'uttar_pradesh' | 'karnataka' | 'tamil_nadu' | 'rajasthan';
type CourtType = 'district' | 'high_court' | 'supreme_court';
type CaseType = 'civil_suit' | 'execution_petition' | 'appeal' | 'writ_petition' | 'matrimonial' | 'consumer_complaint';

interface FeeBreakdown {
  courtFee: number;
  processFee: number;
  advocateStamp: number;
  vakalatnamaFee: number;
  total: number;
  slabDetails?: string[];
}

const STATES: { value: State; label: string }[] = [
  { value: 'delhi', label: 'Delhi' },
  { value: 'maharashtra', label: 'Maharashtra' },
  { value: 'uttar_pradesh', label: 'Uttar Pradesh' },
  { value: 'karnataka', label: 'Karnataka' },
  { value: 'tamil_nadu', label: 'Tamil Nadu' },
  { value: 'rajasthan', label: 'Rajasthan' },
];

const COURT_TYPES: { value: CourtType; label: string }[] = [
  { value: 'district', label: 'District Court' },
  { value: 'high_court', label: 'High Court' },
  { value: 'supreme_court', label: 'Supreme Court' },
];

const CASE_TYPES: { value: CaseType; label: string }[] = [
  { value: 'civil_suit', label: 'Civil Suit' },
  { value: 'execution_petition', label: 'Execution Petition' },
  { value: 'appeal', label: 'Appeal' },
  { value: 'writ_petition', label: 'Writ Petition' },
  { value: 'matrimonial', label: 'Matrimonial' },
  { value: 'consumer_complaint', label: 'Consumer Complaint' },
];

/* ═══════════════════════════════════════════
   FEE CALCULATION ENGINE
   ═══════════════════════════════════════════ */

function calculateDelhiFee(value: number): { fee: number; slabs: string[] } {
  const slabs: string[] = [];
  let fee = 0;

  if (value <= 0) return { fee: 0, slabs: [] };

  // Slab 1: Up to Rs 1,00,000 — 1%
  const slab1 = Math.min(value, 100000);
  const slab1Fee = slab1 * 0.01;
  fee += slab1Fee;
  if (slab1 > 0) slabs.push(`Up to Rs 1,00,000: Rs ${formatNum(slab1)} x 1% = Rs ${formatNum(slab1Fee)}`);

  // Slab 2: Rs 1,00,001 to Rs 5,00,000 — 0.75%
  if (value > 100000) {
    const slab2 = Math.min(value - 100000, 400000);
    const slab2Fee = slab2 * 0.0075;
    fee += slab2Fee;
    slabs.push(`Rs 1,00,001 to Rs 5,00,000: Rs ${formatNum(slab2)} x 0.75% = Rs ${formatNum(slab2Fee)}`);
  }

  // Slab 3: Rs 5,00,001 to Rs 10,00,000 — 0.5%
  if (value > 500000) {
    const slab3 = Math.min(value - 500000, 500000);
    const slab3Fee = slab3 * 0.005;
    fee += slab3Fee;
    slabs.push(`Rs 5,00,001 to Rs 10,00,000: Rs ${formatNum(slab3)} x 0.5% = Rs ${formatNum(slab3Fee)}`);
  }

  // Slab 4: Rs 10,00,001 to Rs 25,00,000 — 0.4%
  if (value > 1000000) {
    const slab4 = Math.min(value - 1000000, 1500000);
    const slab4Fee = slab4 * 0.004;
    fee += slab4Fee;
    slabs.push(`Rs 10,00,001 to Rs 25,00,000: Rs ${formatNum(slab4)} x 0.4% = Rs ${formatNum(slab4Fee)}`);
  }

  // Slab 5: Above Rs 25,00,000 — 0.3%
  if (value > 2500000) {
    const slab5 = value - 2500000;
    const slab5Fee = slab5 * 0.003;
    fee += slab5Fee;
    slabs.push(`Above Rs 25,00,000: Rs ${formatNum(slab5)} x 0.3% = Rs ${formatNum(slab5Fee)}`);
  }

  return { fee: Math.ceil(fee), slabs };
}

function calculateMaharashtraFee(value: number): { fee: number; slabs: string[] } {
  const slabs: string[] = [];
  let fee = 0;

  if (value <= 0) return { fee: 0, slabs: [] };

  // Slab 1: Up to Rs 50,000 — 1.5%
  const slab1 = Math.min(value, 50000);
  const slab1Fee = slab1 * 0.015;
  fee += slab1Fee;
  if (slab1 > 0) slabs.push(`Up to Rs 50,000: Rs ${formatNum(slab1)} x 1.5% = Rs ${formatNum(slab1Fee)}`);

  // Slab 2: Rs 50,001 to Rs 1,00,000 — 1.25%
  if (value > 50000) {
    const slab2 = Math.min(value - 50000, 50000);
    const slab2Fee = slab2 * 0.0125;
    fee += slab2Fee;
    slabs.push(`Rs 50,001 to Rs 1,00,000: Rs ${formatNum(slab2)} x 1.25% = Rs ${formatNum(slab2Fee)}`);
  }

  // Slab 3: Rs 1,00,001 to Rs 5,00,000 — 0.75%
  if (value > 100000) {
    const slab3 = Math.min(value - 100000, 400000);
    const slab3Fee = slab3 * 0.0075;
    fee += slab3Fee;
    slabs.push(`Rs 1,00,001 to Rs 5,00,000: Rs ${formatNum(slab3)} x 0.75% = Rs ${formatNum(slab3Fee)}`);
  }

  // Slab 4: Rs 5,00,001 to Rs 25,00,000 — 0.5%
  if (value > 500000) {
    const slab4 = Math.min(value - 500000, 2000000);
    const slab4Fee = slab4 * 0.005;
    fee += slab4Fee;
    slabs.push(`Rs 5,00,001 to Rs 25,00,000: Rs ${formatNum(slab4)} x 0.5% = Rs ${formatNum(slab4Fee)}`);
  }

  // Slab 5: Above Rs 25,00,000 — 0.35%
  if (value > 2500000) {
    const slab5 = value - 2500000;
    const slab5Fee = slab5 * 0.0035;
    fee += slab5Fee;
    slabs.push(`Above Rs 25,00,000: Rs ${formatNum(slab5)} x 0.35% = Rs ${formatNum(slab5Fee)}`);
  }

  return { fee: Math.ceil(fee), slabs };
}

function calculateGenericFee(value: number, state: State): { fee: number; slabs: string[] } {
  const rates: Record<string, { rate: number; label: string }> = {
    uttar_pradesh: { rate: 0.0125, label: '1.25%' },
    karnataka: { rate: 0.01, label: '1%' },
    tamil_nadu: { rate: 0.0075, label: '0.75%' },
    rajasthan: { rate: 0.015, label: '1.5%' },
  };

  const { rate, label } = rates[state] || { rate: 0.01, label: '1%' };
  const fee = Math.ceil(value * rate);
  const slabs = value > 0
    ? [`Suit value Rs ${formatNum(value)} x ${label} = Rs ${formatNum(fee)}`]
    : [];

  return { fee, slabs };
}

function getFixedFee(caseType: CaseType, state: State, court: CourtType): { fee: number; slabs: string[] } | null {
  if (caseType === 'writ_petition') {
    const fees: Record<CourtType, number> = {
      district: 500,
      high_court: 2000,
      supreme_court: 5000,
    };
    return { fee: fees[court], slabs: [`Writ Petition fixed fee (${COURT_TYPES.find(c => c.value === court)?.label}): Rs ${formatNum(fees[court])}`] };
  }

  if (caseType === 'consumer_complaint') {
    return null; // Calculated based on value below
  }

  if (caseType === 'matrimonial') {
    const fees: Record<State, number> = {
      delhi: 500,
      maharashtra: 750,
      uttar_pradesh: 400,
      karnataka: 600,
      tamil_nadu: 500,
      rajasthan: 350,
    };
    return { fee: fees[state], slabs: [`Matrimonial petition fixed fee (${STATES.find(s => s.value === state)?.label}): Rs ${formatNum(fees[state])}`] };
  }

  return null;
}

function calculateConsumerFee(value: number): { fee: number; slabs: string[] } {
  let fee: number;
  let label: string;

  if (value <= 100000) {
    fee = 100;
    label = 'Up to Rs 1,00,000';
  } else if (value <= 500000) {
    fee = 500;
    label = 'Rs 1,00,001 to Rs 5,00,000';
  } else if (value <= 1000000) {
    fee = 1000;
    label = 'Rs 5,00,001 to Rs 10,00,000';
  } else if (value <= 2000000) {
    fee = 2000;
    label = 'Rs 10,00,001 to Rs 20,00,000';
  } else if (value <= 5000000) {
    fee = 3000;
    label = 'Rs 20,00,001 to Rs 50,00,000';
  } else {
    fee = 5000;
    label = 'Above Rs 50,00,000';
  }

  return { fee, slabs: [`Consumer Complaint (${label}): Rs ${formatNum(fee)}`] };
}

function getAdditionalCosts(state: State, court: CourtType): { processFee: number; advocateStamp: number; vakalatnamaFee: number } {
  const processFees: Record<CourtType, number> = {
    district: 50,
    high_court: 100,
    supreme_court: 200,
  };

  const stampFees: Record<State, number> = {
    delhi: 10,
    maharashtra: 20,
    uttar_pradesh: 10,
    karnataka: 20,
    tamil_nadu: 10,
    rajasthan: 10,
  };

  const vakalatnamaFees: Record<CourtType, number> = {
    district: 50,
    high_court: 100,
    supreme_court: 150,
  };

  return {
    processFee: processFees[court],
    advocateStamp: stampFees[state],
    vakalatnamaFee: vakalatnamaFees[court],
  };
}

function calculateFee(state: State, court: CourtType, caseType: CaseType, suitValue: number): FeeBreakdown {
  let courtFee = 0;
  let slabDetails: string[] = [];

  // Fixed fee case types
  const fixedResult = getFixedFee(caseType, state, court);
  if (fixedResult) {
    courtFee = fixedResult.fee;
    slabDetails = fixedResult.slabs;
  } else if (caseType === 'consumer_complaint') {
    const result = calculateConsumerFee(suitValue);
    courtFee = result.fee;
    slabDetails = result.slabs;
  } else {
    // Ad valorem calculation
    let result: { fee: number; slabs: string[] };

    if (state === 'delhi') {
      result = calculateDelhiFee(suitValue);
    } else if (state === 'maharashtra') {
      result = calculateMaharashtraFee(suitValue);
    } else {
      result = calculateGenericFee(suitValue, state);
    }

    courtFee = result.fee;
    slabDetails = result.slabs;

    // Multipliers for case types
    if (caseType === 'appeal') {
      courtFee = Math.ceil(courtFee * 1.5);
      slabDetails.push(`Appeal surcharge: base fee x 1.5 = Rs ${formatNum(courtFee)}`);
    } else if (caseType === 'execution_petition') {
      courtFee = Math.ceil(courtFee * 0.5);
      slabDetails.push(`Execution Petition: 50% of base fee = Rs ${formatNum(courtFee)}`);
    }

    // High Court / Supreme Court multiplier
    if (court === 'high_court' && caseType !== 'writ_petition') {
      courtFee = Math.ceil(courtFee * 1.25);
      slabDetails.push(`High Court surcharge (+25%): Rs ${formatNum(courtFee)}`);
    } else if (court === 'supreme_court' && caseType !== 'writ_petition') {
      courtFee = Math.ceil(courtFee * 1.5);
      slabDetails.push(`Supreme Court surcharge (+50%): Rs ${formatNum(courtFee)}`);
    }
  }

  // Minimum court fee
  if (courtFee < 50 && suitValue > 0) {
    courtFee = 50;
    slabDetails.push('Minimum court fee applied: Rs 50');
  }

  const additional = getAdditionalCosts(state, court);

  return {
    courtFee,
    processFee: additional.processFee,
    advocateStamp: additional.advocateStamp,
    vakalatnamaFee: additional.vakalatnamaFee,
    total: courtFee + additional.processFee + additional.advocateStamp + additional.vakalatnamaFee,
    slabDetails,
  };
}

/* ═══════════════════════════════════════════
   UTILITY
   ═══════════════════════════════════════════ */

function formatNum(n: number): string {
  return n.toLocaleString('en-IN');
}

function formatCurrency(n: number): string {
  return `Rs ${n.toLocaleString('en-IN')}`;
}

/* ═══════════════════════════════════════════
   DROPDOWN COMPONENT
   ═══════════════════════════════════════════ */

function SelectField<T extends string>({
  label,
  icon: Icon,
  value,
  onChange,
  options,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div>
      <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-2">
        <Icon className="w-4 h-4 text-brand-600" />
        {label}
      </label>
      <div className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value as T)}
          className="w-full appearance-none rounded-xl border border-gray-200 bg-white px-4 py-3 pr-10 text-sm text-gray-800 shadow-sm transition-all focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 focus:outline-none hover:border-gray-300"
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   MAIN PAGE COMPONENT
   ═══════════════════════════════════════════ */

export default function CourtFeeCalculatorPage() {
  const [state, setState] = useState<State>('delhi');
  const [courtType, setCourtType] = useState<CourtType>('district');
  const [caseType, setCaseType] = useState<CaseType>('civil_suit');
  const [suitValueStr, setSuitValueStr] = useState('');

  const suitValue = Number(suitValueStr.replace(/,/g, '')) || 0;

  const needsValue = caseType !== 'writ_petition' && caseType !== 'matrimonial';

  const result: FeeBreakdown | null = useMemo(() => {
    if (needsValue && suitValue <= 0) return null;
    return calculateFee(state, courtType, caseType, suitValue);
  }, [state, courtType, caseType, suitValue, needsValue]);

  // For fixed-fee types, auto-calculate even with no suit value
  const fixedResult: FeeBreakdown | null = useMemo(() => {
    if (!needsValue) {
      return calculateFee(state, courtType, caseType, 0);
    }
    return null;
  }, [state, courtType, caseType, needsValue]);

  const displayResult = result || fixedResult;

  function handleValueChange(raw: string) {
    // Allow only digits and commas
    const cleaned = raw.replace(/[^0-9]/g, '');
    if (cleaned === '') {
      setSuitValueStr('');
      return;
    }
    const num = parseInt(cleaned, 10);
    setSuitValueStr(num.toLocaleString('en-IN'));
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="text-center mb-10">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-lg shadow-brand-500/25 mb-5">
          <Calculator className="w-8 h-8 text-white" />
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">
          Court Fee Calculator
        </h1>
        <p className="mt-3 text-base text-gray-500 max-w-xl mx-auto">
          Get an approximate estimate of court fees across major Indian states. Select your state, court, and case type to begin.
        </p>
      </div>

      {/* Form Card */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 sm:p-8 mb-6">
        <div className="grid sm:grid-cols-2 gap-5">
          <SelectField<State>
            label="State"
            icon={Building2}
            value={state}
            onChange={setState}
            options={STATES}
          />
          <SelectField<CourtType>
            label="Court Type"
            icon={Scale}
            value={courtType}
            onChange={setCourtType}
            options={COURT_TYPES}
          />
          <SelectField<CaseType>
            label="Case Type"
            icon={FileText}
            value={caseType}
            onChange={setCaseType}
            options={CASE_TYPES}
          />

          {/* Suit Value Input */}
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-2">
              <IndianRupee className="w-4 h-4 text-brand-600" />
              Suit / Claim Value
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-medium text-gray-400">Rs</span>
              <input
                type="text"
                inputMode="numeric"
                placeholder={needsValue ? 'Enter amount' : 'Not required'}
                disabled={!needsValue}
                value={suitValueStr}
                onChange={(e) => handleValueChange(e.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-white pl-10 pr-4 py-3 text-sm text-gray-800 shadow-sm transition-all focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 focus:outline-none hover:border-gray-300 disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed"
              />
            </div>
            {needsValue && suitValue > 0 && (
              <p className="mt-1 text-xs text-gray-400">
                {suitValue >= 10000000
                  ? `Rs ${(suitValue / 10000000).toFixed(2)} Crore`
                  : suitValue >= 100000
                    ? `Rs ${(suitValue / 100000).toFixed(2)} Lakh`
                    : ''}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Results */}
      {displayResult && (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          {/* Total Fee Header */}
          <div className="bg-gradient-to-r from-brand-600 to-brand-700 px-6 sm:px-8 py-6">
            <p className="text-brand-200 text-sm font-medium mb-1">Estimated Total Court Fee</p>
            <p className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
              {formatCurrency(displayResult.total)}
            </p>
          </div>

          <div className="px-6 sm:px-8 py-6 space-y-6">
            {/* Fee Breakdown */}
            <div>
              <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <IndianRupee className="w-4 h-4 text-gray-400" />
                Fee Breakdown
              </h3>
              <div className="space-y-2">
                <FeeRow label="Court Fee" amount={displayResult.courtFee} primary />
                <FeeRow label="Process Fee" amount={displayResult.processFee} />
                <FeeRow label="Advocate Stamp" amount={displayResult.advocateStamp} />
                <FeeRow label="Vakalatnama Fee" amount={displayResult.vakalatnamaFee} />
                <div className="border-t border-gray-200 pt-2 mt-3">
                  <FeeRow label="Total" amount={displayResult.total} bold />
                </div>
              </div>
            </div>

            {/* Slab Details */}
            {displayResult.slabDetails && displayResult.slabDetails.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <Info className="w-4 h-4 text-gray-400" />
                  Calculation Details
                </h3>
                <div className="bg-gray-50 rounded-xl p-4 space-y-1.5">
                  {displayResult.slabDetails.map((detail, i) => (
                    <p key={i} className="text-sm text-gray-600 font-mono">
                      {detail}
                    </p>
                  ))}
                </div>
              </div>
            )}

            {/* Disclaimer */}
            <div className="flex gap-3 rounded-xl bg-amber-50 border border-amber-200 p-4">
              <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div className="text-sm text-amber-800">
                <p className="font-semibold mb-1">This is an approximate calculation</p>
                <p className="text-amber-700 leading-relaxed">
                  Court fees vary based on specific provisions of each state's Court Fees Act and amendments.
                  Actual fees may differ. Please consult the relevant court or a legal professional for exact amounts.
                  Additional fees (e.g., filing fee, certified copy charges) may also apply.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Empty state when no result */}
      {!displayResult && (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-10 text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-gray-100 mb-4">
            <Calculator className="w-6 h-6 text-gray-400" />
          </div>
          <p className="text-gray-500 text-sm">
            {needsValue
              ? 'Enter the suit / claim value to calculate the estimated court fee.'
              : 'Select your options above to calculate the estimated court fee.'}
          </p>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════
   FEE ROW SUB-COMPONENT
   ═══════════════════════════════════════════ */

function FeeRow({ label, amount, primary, bold }: { label: string; amount: number; primary?: boolean; bold?: boolean }) {
  return (
    <div className={`flex items-center justify-between py-1.5 ${bold ? 'font-semibold text-gray-900' : 'text-gray-600'}`}>
      <span className={`text-sm ${primary ? 'font-medium text-gray-800' : ''}`}>{label}</span>
      <span className={`text-sm tabular-nums ${primary ? 'font-semibold text-brand-700' : ''} ${bold ? 'text-base' : ''}`}>
        {formatCurrency(amount)}
      </span>
    </div>
  );
}
